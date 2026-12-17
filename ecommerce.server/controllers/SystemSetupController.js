const { Router } = require('express');
const { SystemSetting } = require('../models/database/SystemSetting');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { authenticateToken, requireRole } = require('../middleware/rbacMiddleware');

const systemSetupRouter = Router();

// GET /api/ecommerce/system-setup
systemSetupRouter.get('/', async (req, res) => {
  try {
    let settings = await SystemSetting.findOne({ key: 'default' }).lean();
    if (!settings) {
      settings = await SystemSetting.create({ key: 'default' });
      settings = settings.toObject();
    }
    res.json(ApiResponse.success(settings));
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

// PUT /api/ecommerce/system-setup (Admin only)
systemSetupRouter.put('/', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const allowedFields = [
      'companyName',
      'tagline',
      'logoUrl',
      'faviconUrl',
      'supportEmail',
      'supportPhone',
      'alternatePhone',
      'whatsappNumber',
      'address',
      'city',
      'country',
      'latitude',
      'longitude',
      'websiteUrl',
      'fulfillmentMode',
      'currency',
      'freeShippingThreshold',
      'taxRate',
      'panVatNumber',
      'announcementBanner',
      'footerCopyright',
      'facebookUrl',
      'instagramUrl',
      'twitterUrl',
    ];

    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const updated = await SystemSetting.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    res.json(ApiResponse.success(updated, ['System settings saved successfully']));
  } catch (error) {
    res.status(400).json(ApiResponse.fail(error.message, [error.message], 400));
  }
});

module.exports = { systemSetupRouter };
