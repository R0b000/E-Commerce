const { Router } = require('express');
const { ProductTag } = require('../models/database/ProductTag');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { authenticateToken } = require('../middleware/rbacMiddleware');

const tagRouter = Router();

const DEFAULT_TAGS = [
  // Audio & Acoustics
  { name: '#AeroPulse Audio', category: 'Audio & Acoustics', isDefault: true, isActive: true },
  { name: '#Kathmandu Sound Therapy', category: 'Audio & Acoustics', isDefault: true, isActive: true },
  // Electronics & Gadgets
  { name: '#Apex Tech', category: 'Electronics & Gadgets', isDefault: true, isActive: true },
  { name: '#Chronos', category: 'Electronics & Gadgets', isDefault: true, isActive: true },
  { name: '#VisionCraft Tech', category: 'Electronics & Gadgets', isDefault: true, isActive: true },
  // Fashion & Apparel
  { name: '#AlpineMerino', category: 'Fashion & Apparel', isDefault: true, isActive: true },
  { name: '#Everest Loom', category: 'Fashion & Apparel', isDefault: true, isActive: true },
  { name: 'Handmade', category: 'Fashion & Apparel', isDefault: true, isActive: true },
  // Home & Workspace
  { name: '#CraftHimalaya', category: 'Home & Workspace', isDefault: true, isActive: true },
  { name: '#ErgoDynamic', category: 'Home & Workspace', isDefault: true, isActive: true },
  // Fitness & Outdoors
  { name: '#PureHighlands', category: 'Fitness & Outdoors', isDefault: true, isActive: true },
  { name: '#SummitGear', category: 'Fitness & Outdoors', isDefault: true, isActive: true },
  { name: '#Vanguard EDC', category: 'Fitness & Outdoors', isDefault: true, isActive: true },
  // Beauty & Skincare
  { name: '#Himalaya Herbals', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: '#Kama Botanicals', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Oily Skin', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Fair Skin', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Dry Skin', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Sensitive Skin', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Acne-Prone', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Anti-Aging', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Organic', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Cruelty-Free', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Vegan', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Hydrating', category: 'Beauty & Skincare', isDefault: true, isActive: true },
  { name: 'Best Seller', category: 'Beauty & Skincare', isDefault: true, isActive: true },
];

async function ensureDefaultTags() {
  const count = await ProductTag.countDocuments();
  if (count === 0) {
    await ProductTag.insertMany(DEFAULT_TAGS, { ordered: false }).catch(() => {});
  }
}

tagRouter.get('/', async (_req, res) => {
  try {
    await ensureDefaultTags();
    const tags = await ProductTag.find().sort({ category: 1, name: 1 }).lean();
    res.json(ApiResponse.success(tags, 'Tags retrieved'));
  } catch (err) {
    res.status(500).json(ApiResponse.fail('Failed to load tags', [err.message]));
  }
});

tagRouter.post('/', authenticateToken, async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const category = String(req.body?.category || 'General').trim() || 'General';
    if (!rawName) {
      return res.status(400).json(ApiResponse.fail('Tag name is required'));
    }

    const existing = await ProductTag.findOne({ name: rawName });
    if (existing) {
      return res.json(ApiResponse.success(existing, 'Tag already exists'));
    }

    const tag = await ProductTag.create({
      name: rawName,
      category,
      createdBy: req.user?.id || req.user?._id || null,
      isDefault: false,
    });
    res.status(201).json(ApiResponse.success(tag, 'Tag created'));
  } catch (err) {
    res.status(500).json(ApiResponse.fail('Failed to create tag', [err.message]));
  }
});

tagRouter.put('/:id', authenticateToken, async (req, res) => {
  try {
    const update = {};
    if (req.body?.name !== undefined) update.name = String(req.body.name).trim();
    if (req.body?.category !== undefined) update.category = String(req.body.category).trim() || 'General';
    if (req.body?.isActive !== undefined) update.isActive = Boolean(req.body.isActive);

    const tag = await ProductTag.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!tag) {
      return res.status(404).json(ApiResponse.fail('Tag not found'));
    }
    res.json(ApiResponse.success(tag, 'Tag updated'));
  } catch (err) {
    res.status(500).json(ApiResponse.fail('Failed to update tag', [err.message]));
  }
});

tagRouter.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ProductTag.findByIdAndDelete(req.params.id);
    res.json(ApiResponse.success(null, 'Tag deleted'));
  } catch (err) {
    res.status(500).json(ApiResponse.fail('Failed to delete tag', [err.message]));
  }
});

module.exports = { tagRouter };
