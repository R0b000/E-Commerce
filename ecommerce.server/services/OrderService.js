const { Order } = require('../models/database/Order');
const { Product } = require('../models/database/Product');
const { LogisticsTask } = require('../models/database/LogisticsTask');
const { DeliveryBatch } = require('../models/database/DeliveryBatch');
const { SystemSetting } = require('../models/database/SystemSetting');
const { User } = require('../../auth.server/models/database/User');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { emitNotification } = require('../socket/SocketServer');

function haversineKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

class OrderService {
  /**
   * Fetches orders with role-based filtering:
   * - 'customer': sees ONLY orders placed by themselves (matching user ID or email)
   * - 'seller': sees ONLY orders containing products sold by this seller
   * - 'admin': sees all orders across the entire platform
   */
  async getOrders(queryParams = {}, user = null) {
    try {
      const {
        page = 1,
        limit = 50,
        status,
        paymentStatus,
        search,
        sortBy = 'createdAt',
        sortOrder = 'desc',
      } = queryParams;

      const filter = {};

      // Role-Based Filtering
      const role = (user?.role || '').toLowerCase();
      const userId = user?.id || user?._id;
      if (role === 'customer' && userId) {
        filter.$or = [
          { user: userId },
          { 'customer.email': user.email },
        ];
      } else if (role === 'seller' && userId) {
        filter['items.seller'] = userId;
      }

      if (status && status !== 'all') {
        filter.orderStatus = status;
      }

      if (paymentStatus && paymentStatus !== 'all') {
        filter.paymentStatus = paymentStatus;
      }

      if (search) {
        const searchRegex = { $regex: search, $options: 'i' };
        if (filter.$or) {
          filter.$and = [
            { $or: filter.$or },
            {
              $or: [
                { orderNumber: searchRegex },
                { 'customer.name': searchRegex },
                { 'customer.email': searchRegex },
              ],
            },
          ];
          delete filter.$or;
        } else {
          filter.$or = [
            { orderNumber: searchRegex },
            { 'customer.name': searchRegex },
            { 'customer.email': searchRegex },
          ];
        }
      }

      const sort = {};
      sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

      const pageNumber = Math.max(1, parseInt(page, 10));
      const pageSize = Math.max(1, parseInt(limit, 10));
      const skip = (pageNumber - 1) * pageSize;

      const [orders, totalCount] = await Promise.all([
        Order.find(filter)
          .sort(sort)
          .skip(skip)
          .limit(pageSize)
          .populate('items.product', 'name sku price images')
          .populate('items.seller', 'firstName lastName email vendorProfile')
          .populate('items.pickupTask', 'taskNumber status assignedRiderName area estimatedPickupWindow pickedUpAt deliveredToHubAt')
          .populate('deliveryBatch', 'batchNumber status assignedRiderName dispatchedAt completedAt')
          .lean(),
        Order.countDocuments(filter),
      ]);

      // If seller, scope items and earnings strictly to this seller's own products
      const processedOrders = orders.map((o) => {
        let sellerEarnings = o.totalAmount;
        let scopedItems = o.items;
        if (role === 'seller' && userId) {
          scopedItems = (o.items || []).filter(
            (item) =>
              item.seller &&
              (item.seller._id?.toString() === String(userId) ||
                item.seller.toString() === String(userId))
          );
          sellerEarnings = scopedItems.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
          );
        }
        return {
          ...o,
          items: scopedItems,
          id: o._id,
          sellerEarnings: Math.round(sellerEarnings * 100) / 100,
        };
      });

      return ApiResponse.success({
        orders: processedOrders,
        pagination: {
          page: pageNumber,
          limit: pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
          totalCount,
        },
      });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Get order by ID with ownership check
   */
  async getOrderById(id, user = null) {
    try {
      const order = await Order.findById(id)
        .populate('items.product')
        .populate('items.seller', 'firstName lastName email vendorProfile')
        .populate('items.pickupTask', 'taskNumber status assignedRiderName area estimatedPickupWindow pickedUpAt deliveredToHubAt')
        .populate('deliveryBatch', 'batchNumber status assignedRiderName dispatchedAt completedAt')
        .lean();

      if (!order) {
        return ApiResponse.fail('Order not found', [], 404);
      }

      // Customer check: must be their own order
      if (user && user.role === 'customer') {
        const isOwner = (order.user && order.user.toString() === user.id) || order.customer?.email === user.email;
        if (!isOwner) {
          return ApiResponse.fail('Access denied: You can only view your own orders', [], 403);
        }
      }

      // Seller check: order must contain at least one item from this seller, and scope items to seller
      if (user && user.role?.toLowerCase() === 'seller') {
        const sellerId = String(user.id || user._id);
        const sellerItems = (order.items || []).filter(
          (item) =>
            item.seller &&
            (item.seller._id?.toString() === sellerId || item.seller.toString() === sellerId)
        );
        if (sellerItems.length === 0) {
          return ApiResponse.fail('Access denied: This order does not contain products from your store', [], 403);
        }
        order.items = sellerItems;
      }

      return ApiResponse.success({ ...order, id: order._id });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Places a new order, populating product sellers on each order item
   */
  async createOrder(data, user = null) {
    try {
      const orderNumber = 'ORD-' + Date.now().toString().slice(-6) + '-' + Math.floor(100 + Math.random() * 900);

      // Verify stock and populate item seller
      const enrichedItems = [];
      for (const item of data.items) {
        const prod = await Product.findById(item.product);
        if (!prod) {
          return ApiResponse.fail(`Product not found: ${item.product}`, [], 400);
        }
        if (prod.stock < item.quantity) {
          return ApiResponse.fail(`Insufficient stock for product: ${prod.name}`, [], 400);
        }
        enrichedItems.push({
          product: prod._id,
          name: prod.name,
          price: prod.salePrice || prod.price,
          quantity: item.quantity,
          image: prod.images?.[0] || '',
          seller: prod.seller || null,
        });
      }

      // Assign logged in user if available
      let assignedUser = data.user;
      if (user) {
        assignedUser = user.id;
      }

      const settings = await SystemSetting.findOne({ key: 'default' }).lean();
      const activeMode = settings?.fulfillmentMode || 'hub_consolidation';
      const { BillingService } = require('./BillingService');
      const billingService = new BillingService();

      // Mode 1: Seller Sub-Orders (Split multi-seller cart into independent seller shipments)
      if (activeMode === 'seller_sub_orders') {
        const sellerGroups = new Map();
        for (const item of enrichedItems) {
          const key = item.seller ? String(item.seller) : 'platform';
          if (!sellerGroups.has(key)) sellerGroups.set(key, []);
          sellerGroups.get(key).push(item);
        }

        if (sellerGroups.size > 1) {
          const totalSubtotal = enrichedItems.reduce((sum, i) => sum + i.price * i.quantity, 0) || 1;
          const totalTax = Number(data.taxAmount) || 0;
          const totalShipping = Number(data.shippingAmount) || 0;
          const createdOrders = [];

          let idx = 0;
          for (const [, groupItems] of sellerGroups.entries()) {
            idx += 1;
            const groupSubtotal = Math.round(groupItems.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;
            const ratio = groupSubtotal / totalSubtotal;
            const groupTax = Math.round(totalTax * ratio * 100) / 100;
            const groupShipping = Math.round(totalShipping * ratio * 100) / 100;
            const groupTotal = Math.round((groupSubtotal + groupTax + groupShipping) * 100) / 100;

            const subOrder = new Order({
              ...data,
              user: assignedUser,
              orderNumber: `${orderNumber}-S${idx}`,
              parentOrderNumber: orderNumber,
              fulfillmentMode: 'seller_sub_orders',
              items: groupItems,
              subtotal: groupSubtotal,
              taxAmount: groupTax,
              shippingAmount: groupShipping,
              totalAmount: groupTotal,
            });
            await subOrder.save();
            await billingService.syncInvoiceForOrder(subOrder);
            createdOrders.push(subOrder);
          }

          for (const item of data.items) {
            await Product.findByIdAndUpdate(item.product, {
              $inc: { stock: -item.quantity },
            });
          }

          emitNotification({
            title: 'New Multi-Seller Order (Split)',
            message: `Parent Order #${orderNumber} split into ${createdOrders.length} seller sub-orders ($${Number(data.totalAmount || 0).toFixed(2)})`,
            type: 'order',
          });

          const primary = createdOrders[0].toObject();
          primary.subOrders = createdOrders.map((o) => ({
            _id: o._id,
            orderNumber: o.orderNumber,
            totalAmount: o.totalAmount,
          }));
          return ApiResponse.success(primary, [
            `Order split into ${createdOrders.length} seller sub-orders under #${orderNumber}`,
          ]);
        }
      }

      // Mode 2 (or single-seller fallback): Hub & Nearest-Seller Consolidation
      let consolidationPlan = undefined;
      if (activeMode === 'hub_consolidation') {
        const hubLat = typeof settings?.latitude === 'number' ? settings.latitude : 27.7172;
        const hubLng = typeof settings?.longitude === 'number' ? settings.longitude : 85.324;
        const buyerLat = data.shippingAddress?.lat ?? null;
        const buyerLng = data.shippingAddress?.lng ?? null;

        const sellerIds = [
          ...new Set(enrichedItems.map((i) => (i.seller ? String(i.seller) : null)).filter(Boolean)),
        ];
        const sellerDocs = sellerIds.length
          ? await User.find({ _id: { $in: sellerIds } })
              .select('firstName lastName vendorProfile')
              .lean()
          : [];

        const routes = sellerDocs.map((s) => {
          const vp = s.vendorProfile || {};
          const sLat = vp.latitude;
          const sLng = vp.longitude;
          return {
            sellerId: s._id,
            storeName: vp.vendorName || `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Seller',
            distanceToBuyerKm: haversineKm(sLat, sLng, buyerLat, buyerLng),
            distanceToHubKm: haversineKm(sLat, sLng, hubLat, hubLng),
            pickupSequence: 1,
          };
        });

        routes.sort((a, b) => (b.distanceToBuyerKm ?? 0) - (a.distanceToBuyerKm ?? 0));
        routes.forEach((r, i) => {
          r.pickupSequence = i + 1;
        });

        const nearestToBuyer = [...routes]
          .filter((r) => r.distanceToBuyerKm !== null)
          .sort((a, b) => a.distanceToBuyerKm - b.distanceToBuyerKm)[0];

        consolidationPlan = {
          hubName: settings?.companyName || 'Platform Hub',
          hubLat,
          hubLng,
          nearestSellerId: nearestToBuyer?.sellerId || null,
          nearestSellerName: nearestToBuyer?.storeName || '',
          buyerDistanceKm: haversineKm(hubLat, hubLng, buyerLat, buyerLng),
          sellerRoutes: routes,
        };
      }

      const order = new Order({
        ...data,
        user: assignedUser,
        orderNumber,
        fulfillmentMode: activeMode,
        consolidationPlan,
        items: enrichedItems,
      });

      await order.save();

      // Deduct stock
      for (const item of data.items) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: -item.quantity },
        });
      }

      await billingService.syncInvoiceForOrder(order);

      emitNotification({
        targetRole: 'admin',
        title: 'New Customer Order',
        message: `Order #${order.orderNumber} placed for $${order.totalAmount?.toFixed(2)} by ${order.customer?.name}`,
        type: 'order',
        link: '/portal/main-store',
      });

      // Notify each seller individually with only their own product list
      const sellerMap = new Map();
      for (const item of enrichedItems) {
        if (!item.seller) continue;
        const sid = String(item.seller);
        if (!sellerMap.has(sid)) sellerMap.set(sid, []);
        sellerMap.get(sid).push(`${item.quantity}x ${item.name}`);
      }
      for (const [sellerId, itemLines] of sellerMap.entries()) {
        emitNotification({
          recipient: sellerId,
          targetRole: 'seller',
          title: `New Order #${order.orderNumber} — Action Required`,
          message: `Items to confirm & pack: ${itemLines.join(', ')}. Confirm this order to start fulfillment.`,
          type: 'order',
          link: '/portal/seller-orders',
        });
      }

      return ApiResponse.success(order, ['Order placed successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Updates order status with role verification
   */
  async updateOrderStatus(id, updates, user = null) {
    try {
      const existingOrder = await Order.findById(id);
      if (!existingOrder) {
        return ApiResponse.fail('Order not found', [], 404);
      }

      if (user && user.role === 'seller') {
        const hasSellerItem = existingOrder.items.some(
          (item) => item.seller && item.seller.toString() === user.id
        );
        if (!hasSellerItem) {
          return ApiResponse.fail('Access denied: You can only update orders for your own products', [], 403);
        }
      }

      const order = await Order.findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true, runValidators: true }
      );

      const { BillingService } = require('./BillingService');
      await new BillingService().syncInvoiceForOrder(order);

      return ApiResponse.success(order, ['Order updated successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Customer: Cancel own order (only when unpaid and status is pending or processing)
   */
  async cancelMyOrder(id, user = null, remarks = '') {
    try {
      const order = await Order.findById(id);
      if (!order) {
        return ApiResponse.fail('Order not found', [], 404);
      }

      const isOwner =
        user?.role === 'admin' ||
        (order.user && user?.id && order.user.toString() === user.id) ||
        (order.customer?.email &&
          user?.email &&
          order.customer.email.toLowerCase() === user.email.toLowerCase());

      if (!isOwner) {
        return ApiResponse.fail('Access denied: You can only cancel your own orders', [], 403);
      }

      if (order.paymentStatus === 'paid') {
        return ApiResponse.fail('Paid orders cannot be cancelled', [], 400);
      }

      if (!['pending', 'processing'].includes(order.orderStatus)) {
        return ApiResponse.fail(
          'Order can only be cancelled while pending or processing',
          [],
          400
        );
      }

      const trimmedRemarks = String(remarks || '').trim();
      if (!trimmedRemarks) {
        return ApiResponse.fail('Please provide cancellation remarks', [], 400);
      }

      order.orderStatus = 'cancelled';
      order.cancellationRemarks = trimmedRemarks;
      order.cancelledAt = new Date();
      await order.save();

      // Restore stock for cancelled items
      for (const item of order.items || []) {
        if (item.product && item.quantity > 0) {
          await Product.findByIdAndUpdate(item.product, {
            $inc: { stock: item.quantity },
          }).catch(() => {});
        }
      }

      return ApiResponse.success(order, ['Order cancelled successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Customer: Edit own unpaid order (only when paymentStatus !== 'paid' and orderStatus is pending/processing)
   */
  async updateMyOrder(id, payload = {}, user = null) {
    try {
      const order = await Order.findById(id);
      if (!order) {
        return ApiResponse.fail('Order not found', [], 404);
      }

      const isOwner =
        user?.role === 'admin' ||
        (order.user && user?.id && order.user.toString() === user.id) ||
        (order.customer?.email &&
          user?.email &&
          order.customer.email.toLowerCase() === user.email.toLowerCase());

      if (!isOwner) {
        return ApiResponse.fail('Access denied: You can only edit your own orders', [], 403);
      }

      if (order.paymentStatus === 'paid') {
        return ApiResponse.fail('Paid orders cannot be edited', [], 400);
      }

      if (order.paymentStatus === 'paid') {
        return ApiResponse.fail('Paid orders cannot be cancelled', [], 400);
      }

      if (!['pending', 'processing'].includes(order.orderStatus)) {
        return ApiResponse.fail(
          'Order can only be edited while pending or processing',
          [],
          400
        );
      }

      if (payload.customer) {
        if (payload.customer.name) order.customer.name = String(payload.customer.name).trim();
        if (payload.customer.phone !== undefined) {
          order.customer.phone = String(payload.customer.phone).trim();
        }
      }

      if (payload.shippingAddress) {
        if (payload.shippingAddress.street) {
          order.shippingAddress.street = String(payload.shippingAddress.street).trim();
        }
        if (payload.shippingAddress.city) {
          order.shippingAddress.city = String(payload.shippingAddress.city).trim();
        }
        if (payload.shippingAddress.state !== undefined) {
          order.shippingAddress.state = String(payload.shippingAddress.state).trim();
        }
      }

      if (Array.isArray(payload.items) && payload.items.length > 0) {
        const qtyMap = new Map(
          payload.items.map((i) => [String(i.product), Math.max(1, parseInt(i.quantity, 10) || 1)])
        );
        order.items = order.items.map((item) => {
          const nextQty = qtyMap.get(String(item.product));
          if (nextQty !== undefined) {
            item.quantity = nextQty;
          }
          return item;
        });

        const subtotal = order.items.reduce(
          (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
          0
        );
        const taxRate = order.subtotal > 0 ? Number(order.taxAmount || 0) / order.subtotal : 0.08;
        const taxAmount = Number((subtotal * taxRate).toFixed(2));
        const shippingCost = Number(order.shippingCost || 0);
        order.subtotal = Number(subtotal.toFixed(2));
        order.taxAmount = taxAmount;
        order.totalAmount = Number((subtotal + taxAmount + shippingCost).toFixed(2));
      }

      await order.save();
      return ApiResponse.success(order, ['Order updated successfully']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Multi-Seller Hub Fulfillment: update hubStatus on a specific item in an order
   * - Seller: can update own item(s) to 'confirmed_by_seller', 'packed_by_seller', or 'sent_to_hub'
   *   - On 'confirmed_by_seller': marks sellerConfirmed=true and sends confirmation notification
   *   - On 'packed_by_seller': creates area-based Pickup Task, assigns pickup_rider, and notifies seller & rider
   * - Admin / Manager: can mark any item 'received_at_hub' or 'final_packed' and syncs Main Store readiness
   */
  async updateItemHubStatus(id, { productId, sellerId, hubStatus }, user = null) {
    try {
      const allowed = [
        'pending',
        'confirmed_by_seller',
        'packed_by_seller',
        'sent_to_hub',
        'received_at_hub',
        'final_packed',
      ];
      if (!allowed.includes(hubStatus)) {
        return ApiResponse.fail('Invalid hub status', [], 400);
      }

      const order = await Order.findById(id);
      if (!order) {
        return ApiResponse.fail('Order not found', [], 404);
      }

      const role = (user?.role || '').toLowerCase();
      if (
        role === 'seller' &&
        !['confirmed_by_seller', 'packed_by_seller', 'sent_to_hub'].includes(hubStatus)
      ) {
        return ApiResponse.fail(
          'Sellers can only confirm, pack, or mark items sent to main store',
          [],
          403
        );
      }

      const affectedSellers = new Set();
      let updatedAny = false;
      order.items = order.items.map((item) => {
        const matchesProduct = !productId || String(item.product) === String(productId);
        const matchesSeller =
          role === 'seller'
            ? item.seller && String(item.seller) === String(user.id)
            : !sellerId || (item.seller && String(item.seller) === String(sellerId));

        if (matchesProduct && matchesSeller) {
          item.hubStatus = hubStatus;
          if (hubStatus === 'confirmed_by_seller') {
            item.sellerConfirmed = true;
            item.sellerConfirmedAt = item.sellerConfirmedAt || new Date();
          } else if (hubStatus === 'packed_by_seller') {
            item.sellerConfirmed = true;
            item.sellerConfirmedAt = item.sellerConfirmedAt || new Date();
            item.packedAt = item.packedAt || new Date();
          }
          if (item.seller) {
            affectedSellers.add(String(item.seller));
          }
          updatedAny = true;
        }
        return item;
      });

      if (!updatedAny) {
        return ApiResponse.fail('No matching item found for update', [], 404);
      }

      // Auto-advance orderStatus to processing when seller confirms/packs
      if (order.orderStatus === 'pending' && hubStatus !== 'pending') {
        order.orderStatus = 'processing';
      }

      const { LogisticsService } = require('./LogisticsService');
      const logisticsService = new LogisticsService();

      if (hubStatus === 'confirmed_by_seller') {
        emitNotification({
          targetRole: 'admin',
          title: `Seller Confirmed Order #${order.orderNumber}`,
          message: `Seller confirmed items for Order #${order.orderNumber} and is preparing packaging.`,
          type: 'order',
          link: '/portal/main-store',
        });
        if (order.user) {
          emitNotification({
            recipient: order.user,
            targetRole: 'customer',
            title: `Order #${order.orderNumber} Confirmed by Seller`,
            message: `Your order #${order.orderNumber} has been confirmed and is being packed.`,
            type: 'order',
            link: '/portal/my-orders',
          });
        }
      }

      if (hubStatus === 'packed_by_seller') {
        for (const sellerId of affectedSellers) {
          await logisticsService.createPickupTaskForSeller(order, sellerId);
        }
      }

      await logisticsService.syncOrderHubReadiness(order);
      await order.save();

      const populated = await Order.findById(id)
        .populate('items.product', 'name sku price images')
        .populate('items.seller', 'firstName lastName email vendorProfile')
        .lean();

      return ApiResponse.success(populated, ['Item fulfillment stage updated']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }
}

module.exports = { OrderService };
