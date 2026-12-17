const { Router } = require('express');
const { DashboardService } = require('../services/DashboardService');
const { authenticateToken, requireRole } = require('../middleware/rbacMiddleware');
const { User } = require('../../auth.server/models/database/User');
const { Product } = require('../models/database/Product');
const { Order } = require('../models/database/Order');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');

const dashboardRouter = Router();
const dashboardService = new DashboardService();

// Role-Based Dashboard Metrics:
// Returns personalized metrics based on user role (admin, seller, customer, manager, support)
dashboardRouter.get('/overview', authenticateToken, async (req, res) => {
  const result = await dashboardService.getMetrics(req.user);
  res.status(result.statusCode || 200).json(result);
});

// Seller Review Report: products sold, orders, and revenue per seller
dashboardRouter.get(
  '/seller-review',
  authenticateToken,
  requireRole('admin', 'seller', 'manager'),
  async (req, res) => {
    try {
      const isSeller = req.user?.role === 'seller';
      const sellerFilter = isSeller ? { _id: req.user.id } : { role: 'seller' };
      const sellers = await User.find(sellerFilter)
        .select('firstName lastName email vendorProfile')
        .lean();

      const sellerIds = sellers.map((s) => s._id);

      const [productCounts, orderAgg] = await Promise.all([
        Product.aggregate([
          { $match: { seller: { $in: sellerIds } } },
          { $group: { _id: '$seller', totalProducts: { $sum: 1 } } },
        ]),
        Order.aggregate([
          { $match: { orderStatus: { $ne: 'cancelled' } } },
          { $unwind: '$items' },
          { $match: { 'items.seller': { $in: sellerIds } } },
          {
            $group: {
              _id: '$items.seller',
              productsSold: { $sum: '$items.quantity' },
              totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
              orderIds: { $addToSet: '$_id' },
            },
          },
        ]),
      ]);

      const prodMap = new Map(productCounts.map((p) => [String(p._id), p.totalProducts]));
      const orderMap = new Map(
        orderAgg.map((o) => [
          String(o._id),
          {
            productsSold: o.productsSold || 0,
            totalRevenue: Math.round((o.totalRevenue || 0) * 100) / 100,
            ordersCount: Array.isArray(o.orderIds) ? o.orderIds.length : 0,
          },
        ])
      );

      const rows = sellers
        .map((s) => {
          const id = String(s._id);
          const stats = orderMap.get(id) || { productsSold: 0, totalRevenue: 0, ordersCount: 0 };
          return {
            sellerId: id,
            sellerName: `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Seller',
            storeName: s.vendorProfile?.vendorName || `${s.firstName || 'Seller'}'s Store`,
            email: s.email,
            totalProducts: prodMap.get(id) || 0,
            productsSold: stats.productsSold,
            ordersCount: stats.ordersCount,
            totalRevenue: stats.totalRevenue,
          };
        })
        .sort((a, b) => b.productsSold - a.productsSold);

      res.json(ApiResponse.success(rows));
    } catch (error) {
      res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
    }
  }
);

// Admin-only: All registered sellers with map coordinates
dashboardRouter.get(
  '/sellers-map',
  authenticateToken,
  requireRole('admin'),
  async (req, res) => {
    try {
      const sellers = await User.find({ role: 'seller' })
        .select('firstName lastName email phone address isActive createdAt vendorProfile')
        .sort({ createdAt: -1 })
        .lean();

      const fallbackCoords = [
        { lat: 27.7154, lng: 85.3123 }, // Thamel, Kathmandu
        { lat: 27.6710, lng: 85.4298 }, // Bhaktapur
        { lat: 27.6644, lng: 85.3188 }, // Lalitpur / Patan
        { lat: 28.2096, lng: 83.9856 }, // Pokhara
      ];

      const rows = sellers.map((s, idx) => {
        const vp = s.vendorProfile || {};
        const hasExact = typeof vp.latitude === 'number' && typeof vp.longitude === 'number';
        const fb = fallbackCoords[idx % fallbackCoords.length];
        return {
          id: String(s._id),
          sellerName: `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Seller',
          storeName: vp.vendorName || `${s.firstName || 'Seller'}'s Store`,
          email: s.email,
          phone: vp.phone || s.phone || '',
          businessLocation: vp.businessLocation || s.address || 'Kathmandu, Nepal',
          businessCategory: vp.businessCategory || 'General',
          isApproved: vp.isApproved !== false,
          isActive: s.isActive !== false,
          latitude: hasExact ? vp.latitude : fb.lat,
          longitude: hasExact ? vp.longitude : fb.lng,
          hasExactCoords: hasExact,
          createdAt: s.createdAt,
        };
      });

      res.json(ApiResponse.success(rows));
    } catch (error) {
      res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
    }
  }
);

module.exports = { dashboardRouter };
