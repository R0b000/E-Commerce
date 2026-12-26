const { Order } = require('../models/database/Order');
const { LogisticsTask } = require('../models/database/LogisticsTask');
const { DeliveryBatch } = require('../models/database/DeliveryBatch');
const { User } = require('../../auth.server/models/database/User');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { emitNotification } = require('../socket/SocketServer');

class LogisticsService {
  /**
   * Find the best active rider for a role & area (falls back to any active rider of that role).
   */
  async findBestRiderForArea(roleName, area = '') {
    const riders = await User.find({
      isActive: true,
      $or: [{ role: roleName }, { roles: roleName }],
    })
      .select('firstName lastName email phone serviceArea serviceAreas address')
      .lean();

    if (!riders.length) return null;

    const cleanArea = String(area || '').trim().toLowerCase();
    if (cleanArea) {
      const exact = riders.find((r) => {
        const areas = [
          r.serviceArea || '',
          ...(Array.isArray(r.serviceAreas) ? r.serviceAreas : []),
          r.address || '',
        ]
          .join(' ')
          .toLowerCase();
        return areas.includes(cleanArea);
      });
      if (exact) return exact;
    }

    return riders[0];
  }

  /**
   * Recalculate overall order hubStage based on item-level hubStatus counts.
   */
  async syncOrderHubReadiness(order) {
    const items = order.items || [];
    if (!items.length) return order;

    const atHubCount = items.filter((i) =>
      ['received_at_hub', 'final_packed'].includes(i.hubStatus)
    ).length;
    const collectingCount = items.filter((i) =>
      ['confirmed_by_seller', 'packed_by_seller', 'sent_to_hub'].includes(i.hubStatus)
    ).length;

    const prevStage = order.hubStage;
    if (order.orderStatus === 'delivered') {
      order.hubStage = 'delivered';
    } else if (order.orderStatus === 'shipped' || order.deliveryBatch) {
      order.hubStage = 'dispatched';
    } else if (atHubCount === items.length) {
      order.hubStage = 'ready_at_hub';
      if (!order.hubConfirmedAt) {
        order.hubConfirmedAt = new Date();
      }
      if (prevStage !== 'ready_at_hub') {
        emitNotification({
          targetRole: 'admin',
          title: `Order #${order.orderNumber} Ready at Main Store`,
          message: `All ${items.length} item(s) arrived at the Main Store and are ready for dispatch.`,
          type: 'order',
          link: '/portal/main-store',
        });
        emitNotification({
          targetRole: 'manager',
          title: `Order #${order.orderNumber} Ready at Main Store`,
          message: `All ${items.length} item(s) arrived at the Main Store and are ready for dispatch.`,
          type: 'order',
          link: '/portal/main-store',
        });
      }
    } else if (atHubCount > 0 || collectingCount > 0) {
      order.hubStage = 'collecting';
    } else {
      order.hubStage = 'awaiting_sellers';
    }

    return order;
  }

  /**
   * Create an area-based pickup task when a seller finishes packing their items.
   * Notifies both the seller (with pickup time & assigned rider) and the pickup rider.
   */
  async createPickupTaskForSeller(order, sellerId) {
    const existing = await LogisticsTask.findOne({
      order: order._id,
      seller: sellerId,
      status: { $ne: 'cancelled' },
    });
    if (existing) return existing;

    const sellerItems = (order.items || []).filter(
      (i) => i.seller && String(i.seller._id || i.seller) === String(sellerId)
    );
    if (!sellerItems.length) return null;

    const sellerDoc = await User.findById(sellerId)
      .select('firstName lastName address serviceArea vendorProfile')
      .lean();

    const sellerName =
      sellerDoc?.vendorProfile?.vendorName ||
      `${sellerDoc?.firstName || ''} ${sellerDoc?.lastName || ''}`.trim() ||
      'Seller';
    const sellerAddress =
      sellerDoc?.vendorProfile?.businessLocation || sellerDoc?.address || order.shippingAddress?.city || 'Local Area';
    const area =
      sellerDoc?.serviceArea ||
      sellerDoc?.vendorProfile?.businessLocation ||
      order.shippingAddress?.city ||
      'General';

    const rider = await this.findBestRiderForArea('pickup_rider', area);
    const riderName = rider
      ? `${rider.firstName || ''} ${rider.lastName || ''}`.trim() || rider.email
      : 'Unassigned (Pending Pickup Rider)';

    const scheduledAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const estimatedWindow = `Today by ${scheduledAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (within 2 hrs)`;
    const taskNumber = `PKP-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const task = await LogisticsTask.create({
      taskNumber,
      order: order._id,
      orderNumber: order.orderNumber,
      seller: sellerId,
      sellerName,
      sellerAddress,
      area,
      items: sellerItems.map((i) => ({
        product: i.product?._id || i.product,
        name: i.name,
        quantity: i.quantity,
        image: i.image || '',
      })),
      assignedRider: rider?._id || null,
      assignedRiderName: riderName,
      estimatedPickupWindow: estimatedWindow,
      scheduledPickupAt: scheduledAt,
      status: rider ? 'assigned' : 'pending_pickup',
    });

    // Link pickupTask onto matching order items
    order.items = order.items.map((item) => {
      if (item.seller && String(item.seller._id || item.seller) === String(sellerId)) {
        item.pickupTask = task._id;
      }
      return item;
    });

    // Notify seller with rider name & pickup window
    emitNotification({
      recipient: sellerId,
      targetRole: 'seller',
      title: `Pickup Scheduled for Order #${order.orderNumber}`,
      message: `Rider ${riderName} is assigned for area "${area}". Estimated pickup: ${estimatedWindow}.`,
      type: 'order',
      link: '/portal/seller-orders',
    });

    // Notify pickup rider (or all pickup_riders if unassigned)
    const itemsSummary = sellerItems.map((i) => `${i.quantity}x ${i.name}`).join(', ');
    emitNotification({
      recipient: rider?._id || null,
      targetRole: 'pickup_rider',
      title: `New Pickup Task #${taskNumber} (${area})`,
      message: `Collect ${itemsSummary} from ${sellerName} (${sellerAddress}) for Order #${order.orderNumber} and drop at Main Store.`,
      type: 'order',
      link: '/portal/pickup-tasks',
    });

    return task;
  }

  /**
   * Seller-Wise Order Status: groups order items by (order, seller) so sellers can manage
   * their own items and admin/manager can inspect every seller's fulfillment progress.
   */
  async getSellerWiseOrders(queryParams = {}, user = null) {
    try {
      const role = (user?.role || '').toLowerCase();
      const userId = user?.id || user?._id;
      const targetSellerId =
        role === 'seller' && userId
          ? String(userId)
          : queryParams.sellerId && queryParams.sellerId !== 'all'
            ? String(queryParams.sellerId)
            : '';

      const filter = { orderStatus: { $ne: 'cancelled' } };
      if (targetSellerId) {
        filter['items.seller'] = targetSellerId;
      }

      if (queryParams.search) {
        const searchRegex = { $regex: String(queryParams.search).trim(), $options: 'i' };
        filter.$or = [
          { orderNumber: searchRegex },
          { 'customer.name': searchRegex },
          { 'customer.email': searchRegex },
        ];
      }

      const orders = await Order.find(filter)
        .sort({ createdAt: -1 })
        .limit(200)
        .populate('items.product', 'name sku price images')
        .populate('items.seller', 'firstName lastName email phone serviceArea vendorProfile')
        .populate('items.pickupTask', 'taskNumber status assignedRiderName estimatedPickupWindow area')
        .populate('deliveryBatch', 'batchNumber status assignedRiderName')
        .lean();

      const sellerDirectoryMap = new Map();
      const sellerGroups = [];

      for (const order of orders) {
        const groupMap = new Map();

        for (const item of order.items || []) {
          const sellerObj = item.seller && typeof item.seller === 'object' ? item.seller : null;
          const sid = sellerObj?._id
            ? String(sellerObj._id)
            : item.seller
              ? String(item.seller)
              : 'platform';

          if (targetSellerId && sid !== targetSellerId) {
            continue;
          }

          const sellerName =
            sellerObj?.vendorProfile?.vendorName ||
            (sellerObj?.firstName
              ? `${sellerObj.firstName} ${sellerObj.lastName || ''}`.trim()
              : 'Main Store / Platform');
          const sellerLocation =
            sellerObj?.vendorProfile?.businessLocation ||
            sellerObj?.serviceArea ||
            '';

          if (sid !== 'platform' && !sellerDirectoryMap.has(sid)) {
            sellerDirectoryMap.set(sid, {
              id: sid,
              name: sellerName,
              location: sellerLocation,
            });
          }

          if (!groupMap.has(sid)) {
            groupMap.set(sid, {
              groupKey: `${order._id}_${sid}`,
              orderId: String(order._id),
              orderNumber: order.orderNumber,
              createdAt: order.createdAt,
              customer: order.customer,
              shippingAddress: order.shippingAddress,
              paymentStatus: order.paymentStatus,
              paymentMethod: order.paymentMethod,
              orderStatus: order.orderStatus,
              hubStage: order.hubStage || 'awaiting_sellers',
              deliveryBatch: order.deliveryBatch || null,
              sellerId: sid,
              sellerName,
              sellerLocation,
              items: [],
              sellerSubtotal: 0,
              pickupTask: null,
            });
          }

          const grp = groupMap.get(sid);
          grp.items.push(item);
          grp.sellerSubtotal += Number(item.price || 0) * Number(item.quantity || 1);
          if (!grp.pickupTask && item.pickupTask && typeof item.pickupTask === 'object') {
            grp.pickupTask = item.pickupTask;
          }
        }

        for (const grp of groupMap.values()) {
          const statuses = grp.items.map((i) => i.hubStatus || 'pending');
          let sellerStage = 'pending';
          if (statuses.every((s) => s === 'final_packed')) {
            sellerStage = 'final_packed';
          } else if (statuses.every((s) => ['received_at_hub', 'final_packed'].includes(s))) {
            sellerStage = 'received_at_hub';
          } else if (statuses.some((s) => s === 'sent_to_hub')) {
            sellerStage = 'sent_to_hub';
          } else if (
            statuses.every((s) =>
              ['packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'].includes(s)
            )
          ) {
            sellerStage = 'packed_by_seller';
          } else if (
            statuses.some((s) =>
              ['confirmed_by_seller', 'packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'].includes(s)
            )
          ) {
            sellerStage = 'confirmed_by_seller';
          }

          grp.sellerStage = sellerStage;
          grp.sellerSubtotal = Math.round(grp.sellerSubtotal * 100) / 100;
          sellerGroups.push(grp);
        }
      }

      const summary = {
        total: sellerGroups.length,
        pending: sellerGroups.filter((g) => g.sellerStage === 'pending').length,
        confirmed: sellerGroups.filter((g) => g.sellerStage === 'confirmed_by_seller').length,
        readyForPickup: sellerGroups.filter((g) => g.sellerStage === 'packed_by_seller').length,
        inTransit: sellerGroups.filter((g) => g.sellerStage === 'sent_to_hub').length,
        atHub: sellerGroups.filter((g) => g.sellerStage === 'received_at_hub').length,
        dispatched: sellerGroups.filter((g) => g.sellerStage === 'final_packed').length,
      };

      const filteredGroups =
        queryParams.status && queryParams.status !== 'all'
          ? sellerGroups.filter((g) => g.sellerStage === queryParams.status)
          : sellerGroups;

      return ApiResponse.success({
        groups: filteredGroups,
        summary,
        sellers: Array.from(sellerDirectoryMap.values()),
      });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * List pickup tasks (scoped for pickup_rider, full for admin/manager)
   */
  async getPickupTasks(queryParams = {}, user = null) {
    try {
      const role = (user?.role || '').toLowerCase();
      const filter = {};
      if (queryParams.status && queryParams.status !== 'all') {
        if (queryParams.status === 'available') {
          filter.status = { $in: ['pending_pickup', 'assigned'] };
        } else {
          filter.status = queryParams.status;
        }
      }
      if (queryParams.area) {
        filter.area = { $regex: queryParams.area, $options: 'i' };
      }
      if (role === 'pickup_rider' && user?.id) {
        filter.$or = [
          { assignedRider: user.id },
          { assignedRider: null },
          { status: { $in: ['pending_pickup', 'assigned'] } },
        ];
      }

      const tasks = await LogisticsTask.find(filter)
        .sort({ createdAt: -1 })
        .populate('assignedRider', 'firstName lastName email phone serviceArea')
        .populate('seller', 'firstName lastName email phone vendorProfile serviceArea')
        .populate('order', 'orderNumber customer shippingAddress orderStatus hubStage')
        .lean();

      return ApiResponse.success({ tasks });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Update pickup task status (picked_up / delivered_to_hub / assign rider)
   */
  async updatePickupTaskStatus(taskId, payload = {}, user = null) {
    try {
      const task = await LogisticsTask.findById(taskId);
      if (!task) {
        return ApiResponse.fail('Pickup task not found', [], 404);
      }

      if (payload.assignedRiderId) {
        const rider = await User.findById(payload.assignedRiderId).select('firstName lastName email').lean();
        if (rider) {
          task.assignedRider = rider._id;
          task.assignedRiderName = `${rider.firstName || ''} ${rider.lastName || ''}`.trim() || rider.email;
          if (task.status === 'pending_pickup') task.status = 'assigned';
        }
      }

      if (payload.estimatedPickupWindow) {
        task.estimatedPickupWindow = String(payload.estimatedPickupWindow).trim();
      }

      const nextStatus = payload.status;
      if (nextStatus) {
        const allowed = ['pending_pickup', 'assigned', 'picked_up', 'delivered_to_hub', 'cancelled'];
        if (!allowed.includes(nextStatus)) {
          return ApiResponse.fail('Invalid pickup task status', [], 400);
        }
        task.status = nextStatus;

        // If a pickup rider claims/picks up or drops a task, bind them as the active rider
        if (
          user?.id &&
          (user?.role || '').toLowerCase() === 'pickup_rider' &&
          ['picked_up', 'delivered_to_hub'].includes(nextStatus)
        ) {
          const actingRider = await User.findById(user.id).select('firstName lastName email').lean();
          if (actingRider) {
            task.assignedRider = actingRider._id;
            task.assignedRiderName =
              `${actingRider.firstName || ''} ${actingRider.lastName || ''}`.trim() || actingRider.email;
          }
        }

        const order = await Order.findById(task.order);
        if (order) {
          if (nextStatus === 'picked_up') {
            task.pickedUpAt = new Date();
            order.items = order.items.map((item) => {
              if (item.seller && String(item.seller) === String(task.seller)) {
                item.hubStatus = 'sent_to_hub';
              }
              return item;
            });
            if (order.orderStatus === 'pending') order.orderStatus = 'processing';
          } else if (nextStatus === 'delivered_to_hub') {
            task.deliveredToHubAt = new Date();
            order.items = order.items.map((item) => {
              if (item.seller && String(item.seller) === String(task.seller)) {
                item.hubStatus = 'received_at_hub';
              }
              return item;
            });
          }
          await this.syncOrderHubReadiness(order);
          await order.save();
        }
      }

      await task.save();
      return ApiResponse.success(task, ['Pickup task updated']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Main Store Hub Overview: orders, item-level arrival counts, riders, and pickup tasks
   */
  async getMainStoreOverview(queryParams = {}) {
    try {
      const baseFilter = { orderStatus: { $ne: 'cancelled' } };
      if (queryParams.search) {
        const searchRegex = { $regex: String(queryParams.search).trim(), $options: 'i' };
        baseFilter.$or = [
          { orderNumber: searchRegex },
          { 'customer.name': searchRegex },
          { 'customer.email': searchRegex },
        ];
      }

      const [allOrders, pickupTasks, pickupRiders, deliveryRiders, batches] = await Promise.all([
        Order.find(baseFilter)
          .sort({ createdAt: -1 })
          .limit(200)
          .populate('items.product', 'name sku images')
          .populate('items.seller', 'firstName lastName email serviceArea vendorProfile')
          .populate('assignedDeliveryRider', 'firstName lastName email phone serviceArea')
          .populate('deliveryBatch', 'batchNumber status assignedRiderName')
          .lean(),
        LogisticsTask.find().sort({ createdAt: -1 }).limit(100).lean(),
        User.find({ isActive: true, $or: [{ role: 'pickup_rider' }, { roles: 'pickup_rider' }] })
          .select('firstName lastName email phone serviceArea serviceAreas')
          .lean(),
        User.find({ isActive: true, $or: [{ role: 'delivery_rider' }, { roles: 'delivery_rider' }] })
          .select('firstName lastName email phone serviceArea serviceAreas')
          .lean(),
        DeliveryBatch.find()
          .sort({ createdAt: -1 })
          .limit(50)
          .populate('assignedRider', 'firstName lastName email phone serviceArea')
          .populate('orders', 'orderNumber customer shippingAddress totalAmount orderStatus')
          .lean(),
      ]);

      const enrichedAll = allOrders.map((o) => {
        const items = o.items || [];
        const totalItemsCount = items.length;
        const confirmedCount = items.filter((i) => i.sellerConfirmed || i.hubStatus !== 'pending').length;
        const packedCount = items.filter((i) =>
          ['packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'].includes(i.hubStatus)
        ).length;
        const atHubCount = items.filter((i) =>
          ['received_at_hub', 'final_packed'].includes(i.hubStatus)
        ).length;
        const allItemsReady = totalItemsCount > 0 && atHubCount === totalItemsCount;

        return {
          ...o,
          id: o._id,
          counts: {
            totalItemsCount,
            confirmedCount,
            packedCount,
            atHubCount,
            allItemsReady,
          },
        };
      });

      const summary = {
        totalActive: enrichedAll.length,
        awaitingSellers: enrichedAll.filter((o) => (o.hubStage || 'awaiting_sellers') === 'awaiting_sellers').length,
        collecting: enrichedAll.filter((o) => o.hubStage === 'collecting').length,
        readyAtHub: enrichedAll.filter((o) => o.hubStage === 'ready_at_hub').length,
        dispatched: enrichedAll.filter((o) => o.hubStage === 'dispatched').length,
        delivered: enrichedAll.filter((o) => o.hubStage === 'delivered').length,
      };

      const filteredOrders =
        queryParams.hubStage && queryParams.hubStage !== 'all'
          ? enrichedAll.filter((o) => (o.hubStage || 'awaiting_sellers') === queryParams.hubStage)
          : enrichedAll;

      return ApiResponse.success({
        orders: filteredOrders,
        summary,
        pickupTasks,
        batches,
        pickupRiders,
        deliveryRiders,
      });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Main Store: Confirm & Dispatch one or multiple ready orders in a Bulk Delivery Batch
   */
  async dispatchBulkOrders({ orderIds = [], deliveryRiderId = null, area = '', notes = '' }, user = null) {
    try {
      if (!Array.isArray(orderIds) || orderIds.length === 0) {
        return ApiResponse.fail('Select at least one order to dispatch', [], 400);
      }

      const orders = await Order.find({ _id: { $in: orderIds } });
      if (orders.length === 0) {
        return ApiResponse.fail('No matching orders found', [], 404);
      }

      // Verify all items are at hub (received_at_hub or final_packed)
      for (const order of orders) {
        const notAtHub = (order.items || []).filter(
          (i) => !['received_at_hub', 'final_packed'].includes(i.hubStatus)
        );
        if (notAtHub.length > 0) {
          return ApiResponse.fail(
            `Order #${order.orderNumber} still has ${notAtHub.length} item(s) not yet received at Main Store`,
            [],
            400
          );
        }
      }

      const batchArea = area || orders[0]?.shippingAddress?.city || 'General';
      let rider = null;
      if (deliveryRiderId) {
        rider = await User.findById(deliveryRiderId).select('firstName lastName email').lean();
      } else {
        rider = await this.findBestRiderForArea('delivery_rider', batchArea);
      }

      const riderName = rider
        ? `${rider.firstName || ''} ${rider.lastName || ''}`.trim() || rider.email
        : 'Unassigned (Pending Delivery Rider)';

      const batchNumber = `BATCH-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
      const batch = await DeliveryBatch.create({
        batchNumber,
        area: batchArea,
        orders: orders.map((o) => o._id),
        assignedRider: rider?._id || null,
        assignedRiderName: riderName,
        dispatchedBy: user?.id || null,
        status: 'dispatched',
        dispatchedAt: new Date(),
        notes: String(notes || '').trim(),
      });

      for (const order of orders) {
        order.items = order.items.map((item) => {
          item.hubStatus = 'final_packed';
          return item;
        });
        order.orderStatus = 'shipped';
        order.hubStage = 'dispatched';
        order.hubConfirmedAt = order.hubConfirmedAt || new Date();
        order.dispatchedAt = new Date();
        order.deliveryBatch = batch._id;
        order.assignedDeliveryRider = rider?._id || null;
        await order.save();

        if (order.user) {
          emitNotification({
            recipient: order.user,
            targetRole: 'customer',
            title: `Order #${order.orderNumber} Dispatched!`,
            message: `Your order has been dispatched from the Main Store in batch #${batchNumber}.`,
            type: 'order',
            link: '/portal/my-orders',
          });
        }
      }

      emitNotification({
        recipient: rider?._id || null,
        targetRole: 'delivery_rider',
        title: `New Bulk Delivery Batch #${batchNumber} (${orders.length} orders)`,
        message: `Assigned ${orders.length} order(s) for area "${batchArea}". Pick up from Main Store for delivery.`,
        type: 'order',
        link: '/portal/bulk-deliveries',
      });

      return ApiResponse.success(batch, [
        `Dispatched ${orders.length} order(s) in bulk batch #${batchNumber}`,
      ]);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * List bulk delivery batches for delivery_rider / admin / manager
   */
  async getDeliveryBatches(queryParams = {}, user = null) {
    try {
      const role = (user?.role || '').toLowerCase();
      const filter = {};
      if (queryParams.status && queryParams.status !== 'all') {
        filter.status = queryParams.status;
      }
      if (role === 'delivery_rider' && user?.id) {
        filter.$or = [{ assignedRider: user.id }, { assignedRider: null }];
      }

      const batches = await DeliveryBatch.find(filter)
        .sort({ createdAt: -1 })
        .populate('assignedRider', 'firstName lastName email phone serviceArea')
        .populate({
          path: 'orders',
          select: 'orderNumber customer shippingAddress items totalAmount paymentMethod paymentStatus orderStatus hubStage',
        })
        .lean();

      return ApiResponse.success({ batches });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Update bulk delivery batch status or mark individual/all orders in batch delivered
   */
  async updateDeliveryBatchStatus(batchId, { status, orderId = null }) {
    try {
      const batch = await DeliveryBatch.findById(batchId);
      if (!batch) {
        return ApiResponse.fail('Delivery batch not found', [], 404);
      }

      if (orderId && status === 'deliver_order') {
        const order = await Order.findById(orderId);
        if (!order) return ApiResponse.fail('Order not found', [], 404);
        order.orderStatus = 'delivered';
        order.hubStage = 'delivered';
        await order.save();

        const allOrders = await Order.find({ _id: { $in: batch.orders } }).select('orderStatus').lean();
        if (allOrders.every((o) => o.orderStatus === 'delivered')) {
          batch.status = 'completed';
          batch.completedAt = new Date();
          await batch.save();
        }
        return ApiResponse.success(batch, [`Order #${order.orderNumber} marked delivered`]);
      }

      if (status) {
        const allowed = ['dispatched', 'out_for_delivery', 'completed', 'cancelled'];
        if (!allowed.includes(status)) {
          return ApiResponse.fail('Invalid batch status', [], 400);
        }
        batch.status = status;
        if (status === 'completed') {
          batch.completedAt = new Date();
          await Order.updateMany(
            { _id: { $in: batch.orders } },
            { $set: { orderStatus: 'delivered', hubStage: 'delivered' } }
          );
        }
        await batch.save();
      }

      return ApiResponse.success(batch, ['Delivery batch updated']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }
}

module.exports = { LogisticsService };
