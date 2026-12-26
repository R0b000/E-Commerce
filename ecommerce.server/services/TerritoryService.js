const { District } = require('../models/database/District');
const { Zone } = require('../models/database/Zone');
const { TerritoryArea } = require('../models/database/TerritoryArea');
const { MainStoreHub } = require('../models/database/MainStoreHub');
const { User } = require('../../auth.server/models/database/User');
const { ensureLocationsSeeded } = require('../controllers/LocationController');
const { DISTRICT_MUNICIPALITIES } = require('../data/nepalMunicipalities');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');

function distKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return Infinity;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

class TerritoryService {
  /**
   * Ensure Nepal Districts plus initial Area -> MainStoreHub hierarchy exist.
   */
  async ensureDefaultHierarchySeeded() {
    await ensureLocationsSeeded();

    const areaCount = await TerritoryArea.countDocuments();
    if (areaCount > 0) return;

    const ktm = await District.findOne({ name: /kathmandu/i });
    const llt = await District.findOne({ name: /lalitpur/i });
    const bkt = await District.findOne({ name: /bhaktapur/i });

    const starterAreas = [
      ktm && {
        code: 'AREA-KTM-01',
        name: 'Thamel & Lazimpat',
        municipality: 'Kathmandu Metro',
        coveredWards: ['Kathmandu Metro-26', 'Kathmandu Metro-27', 'Kathmandu Metro-2'],
        district: ktm._id,
        districtName: ktm.name,
        salesOfficer: 'Surendra Manandhar',
        salesOfficerPhone: '9841001122',
        hubCode: 'HUB-KTM-01',
        hubName: 'Thamel Main Store',
        address: 'Thamel Marg, Kathmandu',
        lat: 27.7154,
        lng: 85.3123,
      },
      ktm && {
        code: 'AREA-KTM-02',
        name: 'New Baneshwor & Tinkune',
        municipality: 'Kathmandu Metro',
        coveredWards: ['Kathmandu Metro-10', 'Kathmandu Metro-31', 'Kathmandu Metro-32'],
        district: ktm._id,
        districtName: ktm.name,
        salesOfficer: 'Krishna Thapa',
        salesOfficerPhone: '9841003344',
        hubCode: 'HUB-KTM-02',
        hubName: 'Baneshwor Main Store',
        address: 'New Baneshwor Chowk, Kathmandu',
        lat: 27.6915,
        lng: 85.342,
      },
      ktm && {
        code: 'AREA-KTM-03',
        name: 'Nagarjun North (Sitapaila - Swayambhu)',
        municipality: 'Nagarjun',
        coveredWards: ['Nagarjun-1', 'Nagarjun-2', 'Nagarjun-3', 'Nagarjun-4'],
        district: ktm._id,
        districtName: ktm.name,
        salesOfficer: 'Sunaina Ghimire',
        salesOfficerPhone: '9841005566',
        hubCode: 'HUB-KTM-03',
        hubName: 'Nagarjun Main Store',
        address: 'Sitapaila Chowk, Nagarjun, Kathmandu',
        lat: 27.7219,
        lng: 85.2764,
      },
      llt && {
        code: 'AREA-LLT-01',
        name: 'Patan & Jawalakhel',
        municipality: 'Lalitpur Metro',
        coveredWards: ['Lalitpur Metro-3', 'Lalitpur Metro-4', 'Lalitpur Metro-5'],
        district: llt._id,
        districtName: llt.name,
        salesOfficer: 'Prakash Khadka',
        salesOfficerPhone: '9841007788',
        hubCode: 'HUB-LLT-01',
        hubName: 'Lalitpur Main Store',
        address: 'Jawalakhel Chowk, Lalitpur',
        lat: 27.6644,
        lng: 85.3188,
      },
      bkt && {
        code: 'AREA-BKT-01',
        name: 'Bhaktapur Suryabinayak',
        municipality: 'Suryabinayak',
        coveredWards: ['Suryabinayak-4', 'Suryabinayak-5', 'Suryabinayak-6'],
        district: bkt._id,
        districtName: bkt.name,
        salesOfficer: 'Alisha Thapa',
        salesOfficerPhone: '9841009900',
        hubCode: 'HUB-BKT-01',
        hubName: 'Bhaktapur Main Store',
        address: 'Suryabinayak Highway, Bhaktapur',
        lat: 27.671,
        lng: 85.4298,
      },
    ].filter(Boolean);

    for (const s of starterAreas) {
      const areaDoc = await TerritoryArea.findOneAndUpdate(
        { code: s.code },
        {
          $setOnInsert: {
            code: s.code,
            name: s.name,
            municipality: s.municipality || '',
            coveredWards: s.coveredWards || [],
            centerLat: s.lat,
            centerLng: s.lng,
            radiusKm: 2.5,
            district: s.district,
            districtName: s.districtName,
            salesOfficer: s.salesOfficer,
            salesOfficerPhone: s.salesOfficerPhone,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      );

      await MainStoreHub.findOneAndUpdate(
        { code: s.hubCode },
        {
          $setOnInsert: {
            code: s.hubCode,
            name: s.hubName,
            area: areaDoc._id,
            areaName: areaDoc.name,
            district: s.district,
            districtName: s.districtName,
            address: s.address,
            latitude: s.lat,
            longitude: s.lng,
            managerName: s.salesOfficer,
            phone: s.salesOfficerPhone,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      );
    }
  }

  /**
   * Resolve the best Area + MainStoreHub for a Seller document or location string.
   */
  async resolveAreaAndHubForSeller(sellerObj) {
    await this.ensureDefaultHierarchySeeded();
    const vp = sellerObj?.vendorProfile || {};

    if (vp.areaId) {
      const area = await TerritoryArea.findById(vp.areaId).lean();
      if (area) {
        const hub = await MainStoreHub.findOne({ area: area._id, isActive: true }).lean();
        return { area, hub };
      }
    }

    const locationHints = [
      vp.areaName,
      sellerObj?.serviceArea,
      vp.businessLocation,
      vp.district,
      sellerObj?.address,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const [areas, hubs] = await Promise.all([
      TerritoryArea.find({ isActive: true }).lean(),
      MainStoreHub.find({ isActive: true }).lean(),
    ]);

    let matchedArea = areas.find(
      (a) =>
        (Array.isArray(a.coveredWards) &&
          a.coveredWards.some((w) => locationHints.includes(w.toLowerCase()))) ||
        (a.municipality && locationHints.includes(a.municipality.toLowerCase())) ||
        locationHints.includes(a.name.toLowerCase()) ||
        a.name
          .toLowerCase()
          .split(/[\s&,]+/)
          .some((tok) => tok.length >= 4 && locationHints.includes(tok))
    );

    if (!matchedArea && typeof vp.latitude === 'number' && typeof vp.longitude === 'number') {
      matchedArea = areas.find(
        (a) =>
          typeof a.centerLat === 'number' &&
          typeof a.centerLng === 'number' &&
          distKm(vp.latitude, vp.longitude, a.centerLat, a.centerLng) <= (a.radiusKm || 3)
      );
    }

    if (!matchedArea) {
      matchedArea = areas.find((a) => locationHints.includes(a.districtName.toLowerCase()));
    }
    if (!matchedArea) {
      matchedArea = areas[0] || null;
    }

    const matchedHub = matchedArea
      ? hubs.find((h) => String(h.area) === String(matchedArea._id)) || hubs[0] || null
      : hubs[0] || null;

    return { area: matchedArea, hub: matchedHub };
  }

  /**
   * Master Hierarchy GET endpoint powering all setup tabs & cascading filters.
   */
  async getHierarchy() {
    try {
      await this.ensureDefaultHierarchySeeded();

      const [districts, areas, mainStores, sellers, riders] = await Promise.all([
        District.find().sort({ name: 1 }).lean(),
        TerritoryArea.find()
          .populate('district', 'name zoneName province code')
          .populate('assignedPickupRider', 'firstName lastName phone email serviceArea')
          .populate('assignedDeliveryRider', 'firstName lastName phone email serviceArea')
          .sort({ districtName: 1, name: 1 })
          .lean(),
        MainStoreHub.find()
          .populate('area', 'name code salesOfficer')
          .populate('district', 'name province')
          .sort({ districtName: 1, areaName: 1, name: 1 })
          .lean(),
        User.find({ $or: [{ role: 'seller' }, { roles: 'seller' }] })
          .select('firstName lastName email phone address isActive serviceArea vendorProfile createdAt')
          .sort({ createdAt: -1 })
          .lean(),
        User.find({
          isActive: true,
          $or: [{ role: { $in: ['pickup_rider', 'delivery_rider'] } }, { roles: { $in: ['pickup_rider', 'delivery_rider'] } }],
        })
          .select('firstName lastName email phone role serviceArea')
          .lean(),
      ]);

      const hubByAreaMap = new Map();
      for (const h of mainStores) {
        const aid = String(h.area?._id || h.area || '');
        if (aid && !hubByAreaMap.has(aid)) {
          hubByAreaMap.set(aid, h);
        }
      }

      const areaByIdMap = new Map(areas.map((a) => [String(a._id), a]));

      const sellerAssignments = sellers.map((s, idx) => {
        const vp = s.vendorProfile || {};
        const assignedArea = vp.areaId ? areaByIdMap.get(String(vp.areaId)) : null;
        const hub = assignedArea ? hubByAreaMap.get(String(assignedArea._id)) : null;

        return {
          id: String(s._id),
          sellerCode: `SEL-${String(s._id).slice(-6).toUpperCase()}`,
          sellerName: vp.vendorName || `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Seller',
          ownerName: `${s.firstName || ''} ${s.lastName || ''}`.trim(),
          email: s.email,
          phone: vp.phone || s.phone || '',
          businessLocation: vp.businessLocation || s.address || '',
          latitude: typeof vp.latitude === 'number' ? vp.latitude : null,
          longitude: typeof vp.longitude === 'number' ? vp.longitude : null,
          districtId: assignedArea ? String(assignedArea.district?._id || assignedArea.district || '') : '',
          districtName: assignedArea?.districtName || vp.district || 'Unassigned',
          areaId: assignedArea ? String(assignedArea._id) : '',
          areaCode: assignedArea?.code || '',
          areaName: assignedArea?.name || vp.areaName || s.serviceArea || 'Unassigned',
          mainStoreId: hub ? String(hub._id) : '',
          mainStoreCode: hub?.code || '',
          mainStoreName: hub?.name || vp.mainStoreName || 'Unassigned',
          salesOfficer: assignedArea?.salesOfficer || vp.salesOfficer || 'Vacant SO',
          pickupRiderName: assignedArea?.assignedPickupRider
            ? `${assignedArea.assignedPickupRider.firstName || ''} ${assignedArea.assignedPickupRider.lastName || ''}`.trim()
            : 'Auto (Area)',
          status: s.isActive !== false ? 'Active' : 'Inactive',
          isAssigned: Boolean(assignedArea),
          sn: idx + 1,
        };
      });

      const areaCounts = new Map();
      for (const s of sellerAssignments) {
        if (s.areaId) {
          areaCounts.set(s.areaId, (areaCounts.get(s.areaId) || 0) + 1);
        }
      }

      const enrichedAreas = areas.map((a) => {
        const hub = hubByAreaMap.get(String(a._id)) || null;
        return {
          ...a,
          id: String(a._id),
          districtId: String(a.district?._id || a.district || ''),
          mainStoreId: hub ? String(hub._id) : '',
          mainStoreName: hub?.name || 'No Main Store Assigned',
          mainStoreCode: hub?.code || '',
          sellersCount: areaCounts.get(String(a._id)) || 0,
        };
      });

      const enrichedHubs = mainStores.map((h) => ({
        ...h,
        id: String(h._id),
        areaId: String(h.area?._id || h.area || ''),
        districtId: String(h.district?._id || h.district || ''),
        salesOfficer: h.area?.salesOfficer || h.managerName || '',
      }));

      const salesOfficers = Array.from(
        new Set(
          enrichedAreas
            .map((a) => a.salesOfficer)
            .filter(Boolean)
        )
      );

      // Show Districts that either have Areas first or Kathmandu Valley + custom ones, alongside all 77 in dropdowns
      const districtsWithStats = districts.map((d) => ({
        ...d,
        id: String(d._id),
        areasCount: enrichedAreas.filter((a) => a.districtId === String(d._id)).length,
        hubsCount: enrichedHubs.filter((h) => h.districtId === String(d._id)).length,
      }));

      return ApiResponse.success({
        sellerAssignments,
        districts: districtsWithStats,
        areas: enrichedAreas,
        mainStores: enrichedHubs,
        salesOfficers,
        riders,
        municipalitiesByDistrict: DISTRICT_MUNICIPALITIES,
      });
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 500);
    }
  }

  // --- District CRUD ---
  async createDistrict(payload = {}) {
    try {
      const name = String(payload.name || '').trim();
      if (!name) return ApiResponse.fail('District name is required', [], 400);
      const exists = await District.findOne({ name: new RegExp(`^${name}$`, 'i') });
      if (exists) return ApiResponse.fail('District already exists', [], 400);

      let zone = await Zone.findOne({ name: new RegExp(String(payload.zoneName || 'Bagmati').trim(), 'i') });
      if (!zone) zone = await Zone.findOne();

      const district = await District.create({
        name,
        code: String(payload.code || `DST-${name.slice(0, 3).toUpperCase()}`).trim(),
        zone: zone?._id || null,
        zoneName: String(payload.zoneName || zone?.name || 'Central').trim(),
        province: String(payload.province || 'Bagmati Province').trim(),
        isActive: payload.isActive !== false,
      });
      return ApiResponse.success(district, ['District created']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  async updateDistrict(id, payload = {}) {
    try {
      const district = await District.findByIdAndUpdate(
        id,
        {
          ...(payload.name ? { name: String(payload.name).trim() } : {}),
          ...(payload.code !== undefined ? { code: String(payload.code).trim() } : {}),
          ...(payload.zoneName !== undefined ? { zoneName: String(payload.zoneName).trim() } : {}),
          ...(payload.province !== undefined ? { province: String(payload.province).trim() } : {}),
          ...(payload.isActive !== undefined ? { isActive: Boolean(payload.isActive) } : {}),
        },
        { new: true }
      );
      if (!district) return ApiResponse.fail('District not found', [], 404);
      await TerritoryArea.updateMany({ district: district._id }, { $set: { districtName: district.name } });
      await MainStoreHub.updateMany({ district: district._id }, { $set: { districtName: district.name } });
      return ApiResponse.success(district, ['District updated']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  async deleteDistrict(id) {
    try {
      const hasArea = await TerritoryArea.exists({ district: id });
      if (hasArea) {
        return ApiResponse.fail('Remove or reassign Areas under this District first', [], 400);
      }
      await District.findByIdAndDelete(id);
      return ApiResponse.success(null, ['District removed']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  // --- Area CRUD ---
  async createArea(payload = {}) {
    try {
      const name = String(payload.name || '').trim();
      const districtId = payload.districtId || payload.district;
      if (!name || !districtId) {
        return ApiResponse.fail('District and Area Name are required', [], 400);
      }
      const district = await District.findById(districtId);
      if (!district) return ApiResponse.fail('Selected District not found', [], 404);

      const code =
        String(payload.code || '').trim().toUpperCase() ||
        `AREA-${district.name.slice(0, 3).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;

      const cLat = Number(payload.centerLat ?? payload.latitude);
      const cLng = Number(payload.centerLng ?? payload.longitude);
      const area = await TerritoryArea.create({
        code,
        name,
        district: district._id,
        districtName: district.name,
        municipality: String(payload.municipality || '').trim(),
        coveredWards: Array.isArray(payload.coveredWards)
          ? payload.coveredWards.map((w) => String(w).trim()).filter(Boolean)
          : [],
        centerLat: Number.isFinite(cLat) && cLat !== 0 ? cLat : 27.7172,
        centerLng: Number.isFinite(cLng) && cLng !== 0 ? cLng : 85.324,
        radiusKm: Number(payload.radiusKm) > 0 ? Number(payload.radiusKm) : 2.5,
        salesOfficer: String(payload.salesOfficer || '').trim(),
        salesOfficerPhone: String(payload.salesOfficerPhone || '').trim(),
        assignedPickupRider: payload.assignedPickupRider || null,
        assignedDeliveryRider: payload.assignedDeliveryRider || null,
        notes: String(payload.notes || '').trim(),
        isActive: payload.isActive !== false,
      });

      // Optionally auto-create its dedicated Main Store if mainStoreName is passed
      if (payload.mainStoreName) {
        const hubCode = `HUB-${district.name.slice(0, 3).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
        await MainStoreHub.create({
          code: String(payload.mainStoreCode || hubCode).trim().toUpperCase(),
          name: String(payload.mainStoreName).trim(),
          area: area._id,
          areaName: area.name,
          district: district._id,
          districtName: district.name,
          address: String(payload.mainStoreAddress || `${area.name}, ${district.name}`).trim(),
          latitude: area.centerLat,
          longitude: area.centerLng,
          managerName: area.salesOfficer,
          phone: area.salesOfficerPhone,
          isActive: true,
        });
      }

      return ApiResponse.success(area, [`Area "${area.name}" created under ${district.name}`]);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  async updateArea(id, payload = {}) {
    try {
      const area = await TerritoryArea.findById(id);
      if (!area) return ApiResponse.fail('Area not found', [], 404);

      if (payload.districtId || payload.district) {
        const dist = await District.findById(payload.districtId || payload.district);
        if (dist) {
          area.district = dist._id;
          area.districtName = dist.name;
        }
      }
      if (payload.name) area.name = String(payload.name).trim();
      if (payload.code) area.code = String(payload.code).trim().toUpperCase();
      if (payload.municipality !== undefined) area.municipality = String(payload.municipality).trim();
      if (Array.isArray(payload.coveredWards)) {
        area.coveredWards = payload.coveredWards.map((w) => String(w).trim()).filter(Boolean);
      }
      if (payload.centerLat !== undefined) area.centerLat = Number(payload.centerLat);
      if (payload.centerLng !== undefined) area.centerLng = Number(payload.centerLng);
      if (payload.radiusKm !== undefined) area.radiusKm = Number(payload.radiusKm) || 2.5;
      if (payload.salesOfficer !== undefined) area.salesOfficer = String(payload.salesOfficer).trim();
      if (payload.salesOfficerPhone !== undefined) area.salesOfficerPhone = String(payload.salesOfficerPhone).trim();
      if (payload.assignedPickupRider !== undefined) area.assignedPickupRider = payload.assignedPickupRider || null;
      if (payload.assignedDeliveryRider !== undefined) area.assignedDeliveryRider = payload.assignedDeliveryRider || null;
      if (payload.isActive !== undefined) area.isActive = Boolean(payload.isActive);

      await area.save();

      await MainStoreHub.updateMany(
        { area: area._id },
        { $set: { areaName: area.name, district: area.district, districtName: area.districtName } }
      );
      await User.updateMany(
        { 'vendorProfile.areaId': area._id },
        {
          $set: {
            serviceArea: area.name,
            'vendorProfile.areaName': area.name,
            'vendorProfile.district': area.districtName,
            'vendorProfile.salesOfficer': area.salesOfficer,
          },
        }
      );

      return ApiResponse.success(area, ['Area updated']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  async deleteArea(id) {
    try {
      const hasHub = await MainStoreHub.exists({ area: id });
      if (hasHub) {
        return ApiResponse.fail('Remove the Main Store Hub linked to this Area first', [], 400);
      }
      await TerritoryArea.findByIdAndDelete(id);
      return ApiResponse.success(null, ['Area removed']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  // --- Main Store Hub CRUD (1 dedicated Main Store per Area) ---
  async createMainStore(payload = {}) {
    try {
      const areaId = payload.areaId || payload.area;
      const name = String(payload.name || '').trim();
      if (!areaId || !name) {
        return ApiResponse.fail('Area and Main Store name are required', [], 400);
      }
      const area = await TerritoryArea.findById(areaId);
      if (!area) return ApiResponse.fail('Area not found', [], 404);

      const code =
        String(payload.code || '').trim().toUpperCase() ||
        `HUB-${area.districtName.slice(0, 3).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;

      const hub = await MainStoreHub.create({
        code,
        name,
        area: area._id,
        areaName: area.name,
        district: area.district,
        districtName: area.districtName,
        address: String(payload.address || `${area.name}, ${area.districtName}`).trim(),
        latitude: Number(payload.latitude) || 27.7172,
        longitude: Number(payload.longitude) || 85.324,
        managerName: String(payload.managerName || area.salesOfficer || '').trim(),
        phone: String(payload.phone || area.salesOfficerPhone || '').trim(),
        isActive: payload.isActive !== false,
      });

      await User.updateMany(
        { 'vendorProfile.areaId': area._id },
        {
          $set: {
            'vendorProfile.mainStoreId': hub._id,
            'vendorProfile.mainStoreName': hub.name,
          },
        }
      );

      return ApiResponse.success(hub, [`Main Store "${hub.name}" linked to ${area.name}`]);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  async updateMainStore(id, payload = {}) {
    try {
      const hub = await MainStoreHub.findById(id);
      if (!hub) return ApiResponse.fail('Main Store not found', [], 404);

      if (payload.areaId || payload.area) {
        const area = await TerritoryArea.findById(payload.areaId || payload.area);
        if (area) {
          hub.area = area._id;
          hub.areaName = area.name;
          hub.district = area.district;
          hub.districtName = area.districtName;
        }
      }
      if (payload.name) hub.name = String(payload.name).trim();
      if (payload.code) hub.code = String(payload.code).trim().toUpperCase();
      if (payload.address !== undefined) hub.address = String(payload.address).trim();
      if (payload.latitude !== undefined) hub.latitude = Number(payload.latitude);
      if (payload.longitude !== undefined) hub.longitude = Number(payload.longitude);
      if (payload.managerName !== undefined) hub.managerName = String(payload.managerName).trim();
      if (payload.phone !== undefined) hub.phone = String(payload.phone).trim();
      if (payload.isActive !== undefined) hub.isActive = Boolean(payload.isActive);

      await hub.save();

      await User.updateMany(
        { 'vendorProfile.mainStoreId': hub._id },
        { $set: { 'vendorProfile.mainStoreName': hub.name } }
      );

      return ApiResponse.success(hub, ['Main Store updated']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  async deleteMainStore(id) {
    try {
      await MainStoreHub.findByIdAndDelete(id);
      await User.updateMany(
        { 'vendorProfile.mainStoreId': id },
        { $set: { 'vendorProfile.mainStoreId': null, 'vendorProfile.mainStoreName': '' } }
      );
      return ApiResponse.success(null, ['Main Store removed']);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }

  // --- Seller -> Dedicated Area Assignment ---
  async assignSellerToArea(sellerId, { areaId, districtId = null, salesOfficer = '' }) {
    try {
      const seller = await User.findById(sellerId);
      if (!seller) return ApiResponse.fail('Seller not found', [], 404);

      if (!areaId) {
        return ApiResponse.fail('Select an Area to assign the seller', [], 400);
      }

      const area = await TerritoryArea.findById(areaId);
      if (!area) return ApiResponse.fail('Selected Area not found', [], 404);

      const hub = await MainStoreHub.findOne({ area: area._id, isActive: true }).lean();
      if (!seller.vendorProfile) seller.vendorProfile = {};

      seller.serviceArea = area.name;
      seller.vendorProfile.district = area.districtName;
      seller.vendorProfile.areaId = area._id;
      seller.vendorProfile.areaName = area.name;
      seller.vendorProfile.mainStoreId = hub?._id || null;
      seller.vendorProfile.mainStoreName = hub?.name || '';
      seller.vendorProfile.salesOfficer = String(salesOfficer || area.salesOfficer || '').trim();
      if (!seller.vendorProfile.businessLocation) {
        seller.vendorProfile.businessLocation = `${area.name}, ${area.districtName}`;
      }
      seller.markModified('vendorProfile');
      await seller.save();

      return ApiResponse.success(seller, [
        `${seller.vendorProfile.vendorName || seller.firstName} assigned to ${area.name} (${hub?.name || 'No Hub yet'})`,
      ]);
    } catch (error) {
      return ApiResponse.fail(error.message, [error.message], 400);
    }
  }
}

module.exports = { TerritoryService };
