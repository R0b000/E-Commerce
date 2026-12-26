const { Router } = require('express');
const { LogisticsService } = require('../services/LogisticsService');
const { authenticateToken, requireRole } = require('../middleware/rbacMiddleware');

const logisticsRouter = Router();
const logisticsService = new LogisticsService();

// Main Store Hub Overview (Admin & Manager)
logisticsRouter.get(
  '/main-store',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await logisticsService.getMainStoreOverview(req.query);
    res.status(result.statusCode || 200).json(result);
  }
);

// Seller-Wise Order Status (Seller, Admin, Manager)
logisticsRouter.get(
  '/seller-orders',
  authenticateToken,
  requireRole('admin', 'manager', 'seller'),
  async (req, res) => {
    const result = await logisticsService.getSellerWiseOrders(req.query, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

// Main Store Bulk Dispatch
logisticsRouter.post(
  '/main-store/dispatch-bulk',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await logisticsService.dispatchBulkOrders(req.body, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

// Pickup Tasks (Pickup Rider, Admin, Manager)
logisticsRouter.get(
  '/pickup-tasks',
  authenticateToken,
  requireRole('admin', 'manager', 'pickup_rider'),
  async (req, res) => {
    const result = await logisticsService.getPickupTasks(req.query, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

logisticsRouter.patch(
  '/pickup-tasks/:id/status',
  authenticateToken,
  requireRole('admin', 'manager', 'pickup_rider'),
  async (req, res) => {
    const result = await logisticsService.updatePickupTaskStatus(req.params.id, req.body, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

logisticsRouter.post(
  '/pickup-tasks/submit-hub',
  authenticateToken,
  requireRole('admin', 'manager', 'pickup_rider'),
  async (req, res) => {
    const result = await logisticsService.submitCollectedToMainStore(req.body, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

// Bulk Delivery Batches (Delivery Rider, Admin, Manager)
logisticsRouter.get(
  '/delivery-batches',
  authenticateToken,
  requireRole('admin', 'manager', 'delivery_rider'),
  async (req, res) => {
    const result = await logisticsService.getDeliveryBatches(req.query, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

logisticsRouter.patch(
  '/delivery-batches/:id/status',
  authenticateToken,
  requireRole('admin', 'manager', 'delivery_rider'),
  async (req, res) => {
    const result = await logisticsService.updateDeliveryBatchStatus(req.params.id, req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

// Unified Operational Task Board (New, Pending, Completed, Overdue)
logisticsRouter.get(
  '/tasks',
  authenticateToken,
  requireRole('admin', 'manager', 'seller', 'pickup_rider', 'delivery_rider', 'support'),
  async (req, res) => {
    const result = await logisticsService.getAllTasks(req.query, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

// 5-Stage Required Order Workflow
logisticsRouter.get(
  '/workflow',
  authenticateToken,
  requireRole('admin', 'manager', 'seller', 'support', 'customer'),
  async (req, res) => {
    const result = await logisticsService.getOrderWorkflow(req.query, req.user);
    res.status(result.statusCode || 200).json(result);
  }
);

module.exports = { logisticsRouter };
