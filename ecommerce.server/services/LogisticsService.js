const { Order } = require('../models/database/Order');
const { Product } = require('../models/database/Product');
const { LogisticsTask } = require('../models/database/LogisticsTask');
const { DeliveryBatch } = require('../models/database/DeliveryBatch');
const { SystemSetting } = require('../models/database/SystemSetting');
const { MainStoreHub } = require('../models/database/MainStoreHub');
const { TerritoryService } = require('./TerritoryService');
const { User } = require('../../auth.server/models/database/User');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { emitNotification } = require('../socket/SocketServer');

const territoryService = new TerritoryService();

const FALLBACK_SELLER_COORDS = [
  { lat: 27.7154, lng: 85.3123 }, // Thamel
  { lat: 27.671, lng: 85.4298 }, // Bhaktapur
  { lat: 27.6644, lng: 85.3188 }, // Lalitpur / Patan
  { lat: 27.734, lng: 85.335 }, // Maharajgunj
  { lat: 27.6915, lng: 85.342 }, // Baneshwor
  { lat: 27.7052, lng: 85.291 }, // Kalanki
];

function haversineKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return 0;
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

function getSellerCoords(sellerObj, fallbackSeed = '') {
  const vp = sellerObj?.vendorProfile || {};
  if (typeof vp.latitude === 'number' && typeof vp.longitude === 'number') {
    return { lat: vp.latitude, lng: vp.longitude, hasExactCoords: true };
  }
  let hash = 0;
  const s = String(sellerObj?._id || sellerObj || fallbackSeed || '0');
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) % 997;
  }
  const fb = FALLBACK_SELLER_COORDS[hash % FALLBACK_SELLER_COORDS.length];
  // Slight deterministic spread so two nearby sellers don't stack identically
  const jitterLat = ((hash % 11) - 5) * 0.0018;
  const jitterLng = (((hash >> 3) % 11) - 5) * 0.0018;
  return {
    lat: Math.round((fb.lat + jitterLat) * 10000) / 10000,
    lng: Math.round((fb.lng + jitterLng) * 10000) / 10000,
    hasExactCoords: false,
  };
}

function generate4DigitPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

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

    const { area: resolvedArea, hub: resolvedHub } = await territoryService.resolveAreaAndHubForSeller(sellerDoc);

    const sellerName =
      sellerDoc?.vendorProfile?.vendorName ||
      `${sellerDoc?.firstName || ''} ${sellerDoc?.lastName || ''}`.trim() ||
      'Seller';
    const sellerAddress =
      sellerDoc?.vendorProfile?.businessLocation || sellerDoc?.address || order.shippingAddress?.city || 'Local Area';
    const area =
      resolvedArea?.name ||
      sellerDoc?.vendorProfile?.areaName ||
      sellerDoc?.serviceArea ||
      order.shippingAddress?.city ||
      'General';

    let rider = null;
    if (resolvedArea?.assignedPickupRider) {
      rider = await User.findById(resolvedArea.assignedPickupRider)
        .select('firstName lastName email phone serviceArea')
        .lean();
    }
    if (!rider) {
      rider = await this.findBestRiderForArea('pickup_rider', area);
    }
    const riderName = rider
      ? `${rider.firstName || ''} ${rider.lastName || ''}`.trim() || rider.email
      : 'Unassigned (Pending Pickup Rider)';

    const scheduledAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const estimatedWindow = `Today by ${scheduledAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (within 2 hrs)`;
    const taskNumber = `PKP-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const pickupPin = generate4DigitPin();
    const coords = getSellerCoords(sellerDoc, String(sellerId));

    const task = await LogisticsTask.create({
      taskNumber,
      order: order._id,
      orderNumber: order.orderNumber,
      seller: sellerId,
      sellerName,
      sellerAddress,
      area,
      areaId: resolvedArea?._id || null,
      mainStoreId: resolvedHub?._id || null,
      mainStoreName: resolvedHub?.name || 'Main Store Hub',
      mainStoreLat: resolvedHub?.latitude ?? 27.7172,
      mainStoreLng: resolvedHub?.longitude ?? 85.324,
      pickupPin,
      sellerLat: coords.lat,
      sellerLng: coords.lng,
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

    // Notify seller with rider name, pickup window & 4-digit confirmation PIN
    emitNotification({
      recipient: sellerId,
      targetRole: 'seller',
      title: `Pickup Scheduled · PIN ${pickupPin} (#${order.orderNumber})`,
      message: `Rider ${riderName} is assigned for "${area}". Confirm handoff with 4-digit Pickup PIN: ${pickupPin}.`,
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
        .populate('items.pickupTask', 'taskNumber status assignedRiderName estimatedPickupWindow area pickupPin')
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
   * List pickup tasks with nearest-neighbor GPS routing from rider's current position to Main Store Hub.
   * Ensures every active task has a 4-digit pickupPin and resolved seller coordinates.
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

      await territoryService.ensureDefaultHierarchySeeded();
      const [settings, areaHubs, rawTasks] = await Promise.all([
        SystemSetting.findOne().lean(),
        MainStoreHub.find({ isActive: true }).lean(),
        LogisticsTask.find(filter)
          .sort({ createdAt: -1 })
          .populate('assignedRider', 'firstName lastName email phone serviceArea')
          .populate('seller', 'firstName lastName email phone vendorProfile serviceArea')
          .populate('order', 'orderNumber customer shippingAddress orderStatus hubStage totalAmount')
          .lean(),
      ]);

      const defaultHubLat = typeof settings?.latitude === 'number' ? settings.latitude : 27.7172;
      const defaultHubLng = typeof settings?.longitude === 'number' ? settings.longitude : 85.324;
      const primaryHub = areaHubs[0];
      const fallbackHub = {
        id: primaryHub ? String(primaryHub._id) : 'default',
        name: primaryHub?.name || settings?.storeName || 'Main Store Hub',
        address: primaryHub?.address || settings?.address || 'Kathmandu Main Store Hub',
        areaName: primaryHub?.areaName || 'Central',
        lat: primaryHub?.latitude ?? defaultHubLat,
        lng: primaryHub?.longitude ?? defaultHubLng,
      };

      const parsedLat = Number(queryParams.lat);
      const parsedLng = Number(queryParams.lng);
      const riderOrigin = {
        lat:
          Number.isFinite(parsedLat) && queryParams.lat !== undefined && queryParams.lat !== ''
            ? parsedLat
            : fallbackHub.lat,
        lng:
          Number.isFinite(parsedLng) && queryParams.lng !== undefined && queryParams.lng !== ''
            ? parsedLng
            : fallbackHub.lng,
      };

      // Lazy-backfill 4-digit pickupPin, seller coordinates & Area Main Store Hub for each task
      const enriched = [];
      for (const t of rawTasks) {
        let pin = t.pickupPin;
        const resolved = getSellerCoords(t.seller, String(t.seller?._id || t.seller || t._id));
        const sLat = typeof t.sellerLat === 'number' ? t.sellerLat : resolved.lat;
        const sLng = typeof t.sellerLng === 'number' ? t.sellerLng : resolved.lng;

        let targetHub =
          areaHubs.find((h) => String(h._id) === String(t.mainStoreId || '')) || null;
        let areaName = t.area;
        if (!targetHub) {
          const { area: areaDoc, hub: hubDoc } = await territoryService.resolveAreaAndHubForSeller(t.seller);
          targetHub = hubDoc;
          if (areaDoc?.name) areaName = areaDoc.name;
        }

        const hubLat = targetHub?.latitude ?? t.mainStoreLat ?? fallbackHub.lat;
        const hubLng = targetHub?.longitude ?? t.mainStoreLng ?? fallbackHub.lng;
        const hubName = targetHub?.name || t.mainStoreName || fallbackHub.name;

        if (!pin || pin.length !== 4 || typeof t.sellerLat !== 'number' || typeof t.sellerLng !== 'number' || !t.mainStoreId) {
          pin = pin && pin.length === 4 ? pin : generate4DigitPin();
          await LogisticsTask.updateOne(
            { _id: t._id },
            {
              $set: {
                pickupPin: pin,
                sellerLat: sLat,
                sellerLng: sLng,
                area: areaName || t.area,
                mainStoreId: targetHub?._id || null,
                mainStoreName: hubName,
                mainStoreLat: hubLat,
                mainStoreLng: hubLng,
              },
            }
          );
        }

        if (queryParams.mainStoreId && queryParams.mainStoreId !== 'all' && String(targetHub?._id || '') !== String(queryParams.mainStoreId)) {
          continue;
        }

        enriched.push({
          ...t,
          area: areaName || t.area,
          mainStoreId: targetHub?._id ? String(targetHub._id) : t.mainStoreId,
          mainStoreName: hubName,
          mainStoreLat: hubLat,
          mainStoreLng: hubLng,
          sellerLat: sLat,
          sellerLng: sLng,
          hasPickupPin: true,
          // Never expose raw 4-digit PIN to pickup_rider; visible to Seller / Admin / Manager
          pickupPin: role === 'pickup_rider' ? undefined : pin,
          distanceFromRiderKm: haversineKm(riderOrigin.lat, riderOrigin.lng, sLat, sLng),
        });
      }

      // Compute nearest-neighbor collection route starting from rider's current position
      const readyToCollect = enriched.filter((t) => ['pending_pickup', 'assigned'].includes(t.status));
      const collectedOrDone = enriched.filter((t) => !['pending_pickup', 'assigned'].includes(t.status));

      const remaining = [...readyToCollect];
      const orderedStops = [];
      let curLat = riderOrigin.lat;
      let curLng = riderOrigin.lng;
      let cumulativeKm = 0;

      while (remaining.length > 0) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < remaining.length; i += 1) {
          const d = haversineKm(curLat, curLng, remaining[i].sellerLat, remaining[i].sellerLng);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        const chosen = remaining.splice(bestIdx, 1)[0];
        cumulativeKm = Math.round((cumulativeKm + bestDist) * 100) / 100;
        orderedStops.push({
          ...chosen,
          routeSequence: orderedStops.length + 1,
          distanceFromPrevKm: bestDist,
          cumulativeKm,
          etaMinutes: Math.max(3, Math.round(cumulativeKm * 4)),
        });
        curLat = chosen.sellerLat;
        curLng = chosen.sellerLng;
      }

      // Pick the active dedicated Area Main Store Hub for the final destination
      const activeTargetTask = orderedStops[orderedStops.length - 1] || collectedOrDone[0];
      const activeHub = activeTargetTask
        ? {
            id: String(activeTargetTask.mainStoreId || fallbackHub.id),
            name: activeTargetTask.mainStoreName || fallbackHub.name,
            address: activeTargetTask.area || fallbackHub.address,
            areaName: activeTargetTask.area || fallbackHub.areaName,
            lat: activeTargetTask.mainStoreLat ?? fallbackHub.lat,
            lng: activeTargetTask.mainStoreLng ?? fallbackHub.lng,
          }
        : fallbackHub;

      const finalLegToHubKm = haversineKm(curLat, curLng, activeHub.lat, activeHub.lng);

      const routedTasks = [
        ...orderedStops,
        ...collectedOrDone.map((t) => ({
          ...t,
          routeSequence: null,
          distanceFromPrevKm: 0,
          cumulativeKm: 0,
          etaMinutes: 0,
        })),
      ];

      return ApiResponse.success({
        tasks: routedTasks,
        hubLocation: activeHub,
        areaHubs: areaHubs.map((h) => ({
          id: String(h._id),
          code: h.code,
          name: h.name,
          areaName: h.areaName,
          districtName: h.districtName,
          address: h.address,
          lat: h.latitude,
          lng: h.longitude,
        })),
        riderOrigin,
        routeSummary: {
          stopsCount: orderedStops.length,
          totalRouteKm: Math.round((cumulativeKm + (orderedStops.length > 0 ? finalLegToHubKm : 0)) * 100) / 100,
          lastLegToHubKm: finalLegToHubKm,
        },
      });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Update pickup task status (enforces 4-digit Seller Pickup PIN on picked_up)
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

        // Verify 4-digit confirmation PIN when rider collects from seller
        if (nextStatus === 'picked_up') {
          const enteredPin = String(payload.pickupPin || '').trim();
          if (!/^\d{4}$/.test(enteredPin)) {
            return ApiResponse.fail(
              'Enter the 4-digit Pickup Confirmation PIN from the seller.',
              [],
              400
            );
          }
          if (!task.pickupPin) {
            task.pickupPin = enteredPin;
          }
          if (enteredPin !== String(task.pickupPin).trim()) {
            return ApiResponse.fail(
              'Incorrect 4-digit PIN. Please confirm the code with the seller.',
              [],
              400
            );
          }
          task.pinVerifiedAt = new Date();
        }

        task.status = nextStatus;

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

            emitNotification({
              recipient: task.seller,
              targetRole: 'seller',
              title: `Order #${task.orderNumber} Picked Up`,
              message: `Rider ${task.assignedRiderName || 'Pickup Rider'} verified PIN and collected the package.`,
              type: 'order',
              link: '/portal/seller-orders',
            });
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
   * Batch submit all collected (picked_up) tasks from rider to Main Store Hub
   */
  async submitCollectedToMainStore(payload = {}, user = null) {
    try {
      const taskIds = Array.isArray(payload.taskIds) ? payload.taskIds.filter(Boolean) : [];
      const filter = { status: 'picked_up' };
      if (taskIds.length > 0) {
        filter._id = { $in: taskIds };
      } else if ((user?.role || '').toLowerCase() === 'pickup_rider' && user?.id) {
        filter.$or = [{ assignedRider: user.id }, { assignedRider: null }];
      }

      const tasks = await LogisticsTask.find(filter);
      if (!tasks.length) {
        return ApiResponse.fail('No collected items ready to submit to Main Store.', [], 400);
      }

      const touchedOrdersMap = new Map();
      const now = new Date();

      for (const task of tasks) {
        task.status = 'delivered_to_hub';
        task.deliveredToHubAt = now;
        await task.save();

        const orderId = String(task.order);
        let order = touchedOrdersMap.get(orderId);
        if (!order) {
          order = await Order.findById(orderId);
          if (order) touchedOrdersMap.set(orderId, order);
        }
        if (order) {
          order.items = order.items.map((item) => {
            if (item.seller && String(item.seller) === String(task.seller)) {
              item.hubStatus = 'received_at_hub';
            }
            return item;
          });
        }
      }

      for (const order of touchedOrdersMap.values()) {
        await this.syncOrderHubReadiness(order);
        await order.save();
      }

      return ApiResponse.success(
        { count: tasks.length, updatedTaskIds: tasks.map((t) => String(t._id)) },
        [`Submitted ${tasks.length} collected seller handoff(s) to Main Store.`]
      );
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  /**
   * Main Store Hub Overview: shows ONLY seller-approved orders, item-level rider/hub progress, and dispatch batches
   */
  async getMainStoreOverview(queryParams = {}) {
    try {
      const baseFilter = {
        orderStatus: { $ne: 'cancelled' },
        'items.hubStatus': {
          $in: [
            'confirmed_by_seller',
            'packed_by_seller',
            'sent_to_hub',
            'received_at_hub',
            'final_packed',
          ],
        },
      };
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
        const confirmedCount = items.filter(
          (i) => i.hubStatus && i.hubStatus !== 'pending'
        ).length;
        const packedCount = items.filter((i) =>
          ['packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'].includes(i.hubStatus)
        ).length;
        const inTransitCount = items.filter((i) => i.hubStatus === 'sent_to_hub').length;
        const atHubCount = items.filter((i) =>
          ['received_at_hub', 'final_packed'].includes(i.hubStatus)
        ).length;
        const allItemsReady = totalItemsCount > 0 && atHubCount === totalItemsCount;

        // Ensure hubStage reflects collecting when any seller has approved
        const effectiveStage =
          o.hubStage && o.hubStage !== 'awaiting_sellers'
            ? o.hubStage
            : allItemsReady
              ? 'ready_at_hub'
              : 'collecting';

        return {
          ...o,
          id: o._id,
          hubStage: effectiveStage,
          counts: {
            totalItemsCount,
            confirmedCount,
            packedCount,
            inTransitCount,
            atHubCount,
            allItemsReady,
          },
        };
      });

      const summary = {
        totalActive: enrichedAll.length,
        collecting: enrichedAll.filter((o) => o.hubStage === 'collecting').length,
        readyAtHub: enrichedAll.filter((o) => o.hubStage === 'ready_at_hub').length,
        dispatched: enrichedAll.filter((o) => o.hubStage === 'dispatched').length,
        delivered: enrichedAll.filter((o) => o.hubStage === 'delivered').length,
      };

      const filteredOrders =
        queryParams.hubStage && queryParams.hubStage !== 'all'
          ? enrichedAll.filter((o) => o.hubStage === queryParams.hubStage)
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

  /**
   * Unified Task Board: aggregates Seller Approval, Orders Pickup, Main Store Dispatch,
   * and Final Delivery tasks with assigned user & SLA status (new, pending, completed, overdue).
   */
  async getAllTasks(queryParams = {}, user = null) {
    try {
      const role = (user?.role || '').toLowerCase();
      const userId = user?.id || user?._id ? String(user.id || user._id) : '';
      const now = Date.now();
      const TWO_HRS = 2 * 60 * 60 * 1000;
      const FOUR_HRS = 4 * 60 * 60 * 1000;
      const EIGHT_HRS = 8 * 60 * 60 * 1000;

      const orderFilter = { orderStatus: { $ne: 'cancelled' } };
      if (role === 'seller' && userId) {
        orderFilter['items.seller'] = userId;
      }

      const taskFilter = { status: { $ne: 'cancelled' } };
      if (role === 'pickup_rider' && userId) {
        taskFilter.$or = [
          { assignedRider: userId },
          { assignedRider: null },
          { status: { $in: ['pending_pickup', 'assigned'] } },
        ];
      }

      const batchFilter = { status: { $ne: 'cancelled' } };
      if (role === 'delivery_rider' && userId) {
        batchFilter.$or = [{ assignedRider: userId }, { assignedRider: null }];
      }

      const [orders, pickupTasks, deliveryBatches] = await Promise.all([
        Order.find(orderFilter)
          .sort({ createdAt: -1 })
          .limit(150)
          .populate('items.seller', 'firstName lastName email vendorProfile')
          .populate('assignedDeliveryRider', 'firstName lastName email')
          .lean(),
        ['admin', 'manager', 'support', 'pickup_rider'].includes(role)
          ? LogisticsTask.find(taskFilter)
              .sort({ createdAt: -1 })
              .limit(150)
              .populate('assignedRider', 'firstName lastName email')
              .lean()
          : [],
        ['admin', 'manager', 'support', 'delivery_rider'].includes(role)
          ? DeliveryBatch.find(batchFilter)
              .sort({ createdAt: -1 })
              .limit(100)
              .populate('assignedRider', 'firstName lastName email')
              .populate('orders', 'orderNumber')
              .lean()
          : [],
      ]);

      const tasks = [];

      // 1. Seller Approval & Packing Tasks
      if (['admin', 'manager', 'support', 'seller'].includes(role)) {
        for (const order of orders) {
          const sellerMap = new Map();
          for (const item of order.items || []) {
            const sObj = item.seller && typeof item.seller === 'object' ? item.seller : null;
            const sid = sObj?._id ? String(sObj._id) : item.seller ? String(item.seller) : 'platform';
            if (role === 'seller' && userId && sid !== userId) continue;
            if (!sellerMap.has(sid)) {
              const sName =
                sObj?.vendorProfile?.vendorName ||
                (sObj?.firstName ? `${sObj.firstName} ${sObj.lastName || ''}`.trim() : 'Platform Store');
              sellerMap.set(sid, { sellerId: sid, sellerName: sName, sellerEmail: sObj?.email || '', items: [] });
            }
            sellerMap.get(sid).items.push(item);
          }

          for (const grp of sellerMap.values()) {
            const statuses = grp.items.map((i) => i.hubStatus || 'pending');
            const createdMs = new Date(order.createdAt).getTime();
            const ageMs = now - createdMs;
            let status = 'new';
            if (statuses.every((s) => ['packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'].includes(s))) {
              status = 'completed';
            } else if (statuses.some((s) => s === 'confirmed_by_seller')) {
              status = ageMs > FOUR_HRS ? 'overdue' : 'pending';
            } else {
              status = ageMs > TWO_HRS ? 'overdue' : 'new';
            }

            tasks.push({
              id: `SLR-${order._id}-${grp.sellerId}`,
              taskCode: `SLR-${order.orderNumber}`,
              taskType: 'seller_approval',
              taskTypeLabel: 'Seller Approval & Pack',
              title: `Approve & pack ${grp.items.length} item(s)`,
              orderId: String(order._id),
              orderNumber: order.orderNumber,
              assigneeId: grp.sellerId,
              assigneeName: grp.sellerName,
              assigneeEmail: grp.sellerEmail,
              assigneeRole: 'seller',
              status,
              createdAt: order.createdAt,
              dueAt: new Date(createdMs + TWO_HRS).toISOString(),
              completedAt: status === 'completed' ? grp.items[0]?.packedAt || order.updatedAt : null,
              actionPath: '/portal/seller-orders',
              meta: grp.items.map((i) => `${i.quantity}x ${i.name}`).join(', '),
            });
          }
        }
      }

      // 2. Pickup Rider Tasks (Orders Pickup)
      for (const pt of pickupTasks) {
        const scheduledMs = pt.scheduledPickupAt ? new Date(pt.scheduledPickupAt).getTime() : new Date(pt.createdAt).getTime() + TWO_HRS;
        let status = 'new';
        if (pt.status === 'delivered_to_hub') {
          status = 'completed';
        } else if (now > scheduledMs) {
          status = 'overdue';
        } else if (pt.status === 'assigned' || pt.status === 'picked_up') {
          status = 'pending';
        } else {
          status = 'new';
        }

        tasks.push({
          id: String(pt._id),
          taskCode: pt.taskNumber,
          taskType: 'orders_pickup',
          taskTypeLabel: 'Orders Pickup (To Hub)',
          title: `Collect from ${pt.sellerName} (${pt.area})`,
          orderId: String(pt.order),
          orderNumber: pt.orderNumber,
          assigneeId: pt.assignedRider?._id ? String(pt.assignedRider._id) : pt.assignedRider ? String(pt.assignedRider) : '',
          assigneeName: pt.assignedRiderName || 'Unassigned Pickup Rider',
          assigneeEmail: pt.assignedRider?.email || '',
          assigneeRole: 'pickup_rider',
          status,
          createdAt: pt.createdAt,
          dueAt: new Date(scheduledMs).toISOString(),
          completedAt: pt.deliveredToHubAt || null,
          actionPath: '/portal/pickup-tasks',
          meta: (pt.items || []).map((i) => `${i.quantity}x ${i.name}`).join(', '),
        });
      }

      // 3. Main Store Dispatch Tasks (for Admin & Manager)
      if (['admin', 'manager', 'support'].includes(role)) {
        for (const order of orders) {
          const allAtHub =
            (order.items || []).length > 0 &&
            (order.items || []).every((i) => ['received_at_hub', 'final_packed'].includes(i.hubStatus));
          if (!allAtHub && !['ready_at_hub', 'dispatched', 'delivered'].includes(order.hubStage)) continue;

          const readyAtMs = order.hubConfirmedAt ? new Date(order.hubConfirmedAt).getTime() : new Date(order.updatedAt).getTime();
          let status = 'new';
          if (order.hubStage === 'dispatched' || order.hubStage === 'delivered' || order.deliveryBatch) {
            status = 'completed';
          } else if (now - readyAtMs > TWO_HRS) {
            status = 'overdue';
          } else {
            status = 'new';
          }

          tasks.push({
            id: `HUB-${order._id}`,
            taskCode: `HUB-${order.orderNumber}`,
            taskType: 'main_store_dispatch',
            taskTypeLabel: 'Main Store Dispatch',
            title: `Dispatch consolidated order (${(order.items || []).length} items)`,
            orderId: String(order._id),
            orderNumber: order.orderNumber,
            assigneeId: 'main-store',
            assigneeName: 'Main Store Hub',
            assigneeEmail: 'Admin / Store Manager',
            assigneeRole: 'manager',
            status,
            createdAt: order.hubConfirmedAt || order.createdAt,
            dueAt: new Date(readyAtMs + TWO_HRS).toISOString(),
            completedAt: order.dispatchedAt || null,
            actionPath: '/portal/main-store',
            meta: `${order.customer?.name || 'Customer'} · ${order.shippingAddress?.city || ''}`,
          });
        }
      }

      // 4. MainStore Final Pick / Delivery Tasks
      for (const batch of deliveryBatches) {
        const dispatchedMs = new Date(batch.dispatchedAt || batch.createdAt).getTime();
        let status = 'new';
        if (batch.status === 'completed') {
          status = 'completed';
        } else if (batch.status === 'out_for_delivery') {
          status = now - dispatchedMs > EIGHT_HRS ? 'overdue' : 'pending';
        } else {
          status = now - dispatchedMs > FOUR_HRS ? 'overdue' : 'new';
        }

        const orderNums = (batch.orders || []).map((o) => `#${o.orderNumber}`).join(', ');
        tasks.push({
          id: String(batch._id),
          taskCode: batch.batchNumber,
          taskType: 'final_delivery',
          taskTypeLabel: 'MainStore Final Pick',
          title: `Deliver ${(batch.orders || []).length} order(s) (${batch.area})`,
          orderId: batch.orders?.[0]?._id ? String(batch.orders[0]._id) : '',
          orderNumber: orderNums.replace(/^#/, ''),
          assigneeId: batch.assignedRider?._id ? String(batch.assignedRider._id) : batch.assignedRider ? String(batch.assignedRider) : '',
          assigneeName: batch.assignedRiderName || 'Unassigned Delivery Rider',
          assigneeEmail: batch.assignedRider?.email || '',
          assigneeRole: 'delivery_rider',
          status,
          createdAt: batch.dispatchedAt || batch.createdAt,
          dueAt: new Date(dispatchedMs + FOUR_HRS).toISOString(),
          completedAt: batch.completedAt || null,
          actionPath: '/portal/bulk-deliveries',
          meta: orderNums || batch.area,
        });
      }

      // Sort newest / overdue first
      const statusWeight = { overdue: 0, new: 1, pending: 2, completed: 3 };
      tasks.sort((a, b) => {
        const sw = (statusWeight[a.status] ?? 9) - (statusWeight[b.status] ?? 9);
        if (sw !== 0) return sw;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      const summary = {
        total: tasks.length,
        new: tasks.filter((t) => t.status === 'new').length,
        pending: tasks.filter((t) => t.status === 'pending').length,
        completed: tasks.filter((t) => t.status === 'completed').length,
        overdue: tasks.filter((t) => t.status === 'overdue').length,
      };

      let filtered = tasks;
      if (queryParams.status && queryParams.status !== 'all') {
        filtered = filtered.filter((t) => t.status === queryParams.status);
      }
      if (queryParams.taskType && queryParams.taskType !== 'all') {
        filtered = filtered.filter((t) => t.taskType === queryParams.taskType);
      }
      if (queryParams.search) {
        const q = String(queryParams.search).trim().toLowerCase();
        filtered = filtered.filter(
          (t) =>
            (t.taskCode || '').toLowerCase().includes(q) ||
            (t.orderNumber || '').toLowerCase().includes(q) ||
            (t.assigneeName || '').toLowerCase().includes(q) ||
            (t.title || '').toLowerCase().includes(q)
        );
      }

      return ApiResponse.success({ tasks: filtered, summary });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  /**
   * Required 5-Stage Order Workflow Overview:
   * 1. Placed -> 2. Seller Approved -> 3. Rider Pickup -> 4. Main Store Dispatched -> 5. Delivered
   */
  async getOrderWorkflow(queryParams = {}, user = null) {
    try {
      const role = (user?.role || '').toLowerCase();
      const userId = user?.id || user?._id ? String(user.id || user._id) : '';
      const filter = { orderStatus: { $ne: 'cancelled' } };

      if (role === 'seller' && userId) {
        filter['items.seller'] = userId;
      } else if (role === 'customer' && userId) {
        filter.$or = [{ user: userId }, { 'customer.email': user.email }];
      }

      const orders = await Order.find(filter)
        .sort({ createdAt: -1 })
        .limit(200)
        .populate('items.product', 'name sku images')
        .populate('items.seller', 'firstName lastName email vendorProfile')
        .populate('items.pickupTask', 'taskNumber status assignedRiderName area estimatedPickupWindow pickedUpAt deliveredToHubAt')
        .populate('deliveryBatch', 'batchNumber status assignedRiderName dispatchedAt completedAt')
        .lean();

      const workflowOrders = orders.map((o) => {
        const items = o.items || [];
        const totalItems = items.length;
        const approvedCount = items.filter((i) => i.hubStatus && i.hubStatus !== 'pending').length;
        const pickedCount = items.filter((i) => ['sent_to_hub', 'received_at_hub', 'final_packed'].includes(i.hubStatus)).length;
        const atHubCount = items.filter((i) => ['received_at_hub', 'final_packed'].includes(i.hubStatus)).length;

        let currentStep = 1;
        let currentStageKey = 'placed';
        let currentOwner = 'Seller (Pending Approval)';

        if (o.orderStatus === 'delivered' || o.hubStage === 'delivered') {
          currentStep = 5;
          currentStageKey = 'delivered';
          currentOwner = `Delivered (${o.customer?.name || 'Customer'})`;
        } else if (o.orderStatus === 'shipped' || o.hubStage === 'dispatched' || o.deliveryBatch) {
          currentStep = 4;
          currentStageKey = 'dispatched';
          currentOwner = `Delivery Rider: ${o.deliveryBatch?.assignedRiderName || 'Assigned'}`;
        } else if (atHubCount > 0 && atHubCount === totalItems) {
          currentStep = 3;
          currentStageKey = 'rider_pickup';
          currentOwner = 'Main Store (Ready to Dispatch)';
        } else if (pickedCount > 0 || items.some((i) => i.hubStatus === 'packed_by_seller')) {
          currentStep = 3;
          currentStageKey = 'rider_pickup';
          const riderNames = [
            ...new Set(items.map((i) => i.pickupTask?.assignedRiderName).filter(Boolean)),
          ];
          currentOwner = riderNames.length ? `Pickup Rider: ${riderNames.join(', ')}` : 'Pickup Rider Queue';
        } else if (approvedCount > 0) {
          currentStep = 2;
          currentStageKey = 'seller_approved';
          const sellerNames = [
            ...new Set(
              items.map((i) => {
                const s = i.seller && typeof i.seller === 'object' ? i.seller : null;
                return s?.vendorProfile?.vendorName || `${s?.firstName || ''} ${s?.lastName || ''}`.trim() || 'Seller';
              })
            ),
          ];
          currentOwner = `Seller Packing: ${sellerNames.join(', ')}`;
        } else {
          const sellerNames = [
            ...new Set(
              items.map((i) => {
                const s = i.seller && typeof i.seller === 'object' ? i.seller : null;
                return s?.vendorProfile?.vendorName || `${s?.firstName || ''} ${s?.lastName || ''}`.trim() || 'Seller';
              })
            ),
          ];
          currentOwner = `Awaiting Seller: ${sellerNames.join(', ')}`;
        }

        return {
          ...o,
          id: o._id,
          workflow: {
            currentStep,
            currentStageKey,
            currentOwner,
            totalItems,
            approvedCount,
            pickedCount,
            atHubCount,
          },
        };
      });

      const summary = {
        total: workflowOrders.length,
        placed: workflowOrders.filter((o) => o.workflow.currentStageKey === 'placed').length,
        seller_approved: workflowOrders.filter((o) => o.workflow.currentStageKey === 'seller_approved').length,
        rider_pickup: workflowOrders.filter((o) => o.workflow.currentStageKey === 'rider_pickup').length,
        dispatched: workflowOrders.filter((o) => o.workflow.currentStageKey === 'dispatched').length,
        delivered: workflowOrders.filter((o) => o.workflow.currentStageKey === 'delivered').length,
      };

      let filtered = workflowOrders;
      if (queryParams.stage && queryParams.stage !== 'all') {
        filtered = filtered.filter((o) => o.workflow.currentStageKey === queryParams.stage);
      }
      if (queryParams.search) {
        const q = String(queryParams.search).trim().toLowerCase();
        filtered = filtered.filter(
          (o) =>
            (o.orderNumber || '').toLowerCase().includes(q) ||
            (o.customer?.name || '').toLowerCase().includes(q) ||
            (o.workflow.currentOwner || '').toLowerCase().includes(q)
        );
      }

      return ApiResponse.success({ orders: filtered, summary });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }
}

module.exports = { LogisticsService };
