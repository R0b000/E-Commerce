const { Router } = require('express');
const { Zone } = require('../models/database/Zone');
const { District } = require('../models/database/District');
const { NEPAL_ZONES_AND_DISTRICTS } = require('../data/nepalLocations');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');

const locationRouter = Router();

async function ensureLocationsSeeded() {
  const zoneCount = await Zone.countDocuments();
  const districtCount = await District.countDocuments();
  if (zoneCount > 0 && districtCount > 0) return;

  for (const entry of NEPAL_ZONES_AND_DISTRICTS) {
    const zoneDoc = await Zone.findOneAndUpdate(
      { code: entry.code },
      { $setOnInsert: { name: entry.zone, code: entry.code, isActive: true } },
      { upsert: true, new: true }
    );

    for (const d of entry.districts) {
      await District.findOneAndUpdate(
        { name: d.name },
        {
          $setOnInsert: {
            name: d.name,
            zone: zoneDoc._id,
            zoneName: zoneDoc.name,
            province: d.province,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      );
    }
  }
}

// GET /api/ecommerce/locations/zones
locationRouter.get('/zones', async (req, res) => {
  try {
    await ensureLocationsSeeded();
    const zones = await Zone.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json(
      ApiResponse.success(
        zones.map((z) => ({
          id: z._id.toString(),
          _id: z._id.toString(),
          name: z.name,
          code: z.code,
        }))
      )
    );
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

// GET /api/ecommerce/locations/districts?zoneId=... or ?zone=...
locationRouter.get('/districts', async (req, res) => {
  try {
    await ensureLocationsSeeded();
    const { zoneId, zone } = req.query;
    const filter = { isActive: true };
    if (zoneId) {
      filter.zone = zoneId;
    } else if (zone) {
      filter.zoneName = new RegExp(`^${String(zone).trim()}$`, 'i');
    }

    const districts = await District.find(filter).sort({ name: 1 }).lean();
    res.json(
      ApiResponse.success(
        districts.map((d) => ({
          id: d._id.toString(),
          _id: d._id.toString(),
          name: d.name,
          zoneId: d.zone.toString(),
          zoneName: d.zoneName,
          province: d.province,
        }))
      )
    );
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

module.exports = { locationRouter, ensureLocationsSeeded };
