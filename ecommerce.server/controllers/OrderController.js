const { Router } = require('express');
const { OrderService } = require('../services/OrderService');
const { authenticateToken, optionalAuth, requireRole } = require('../middleware/rbacMiddleware');

const orderRouter = Router();
const orderService = new OrderService();

// Role-Based: Admin sees all, Seller sees their product orders, Customer sees their own orders
orderRouter.get('/', authenticateToken, async (req, res) => {
  const result = await orderService.getOrders(req.query, req.user);
  res.status(result.statusCode || 200).json(result);
});

// Role-Based: Get single order by ID with ownership verification
orderRouter.get('/:id', authenticateToken, async (req, res) => {
  const result = await orderService.getOrderById(req.params.id, req.user);
  res.status(result.statusCode || 200).json(result);
});

// Public / Customer: Create new order
orderRouter.post('/', optionalAuth, async (req, res) => {
  const result = await orderService.createOrder(req.body, req.user);
  res.status(result.statusCode || 201).json(result);
});

// Admin & Seller: Update order status / tracking number
orderRouter.patch('/:id/status', authenticateToken, requireRole('admin', 'seller', 'manager'), async (req, res) => {
  const result = await orderService.updateOrderStatus(req.params.id, req.body, req.user);
  res.status(result.statusCode || 200).json(result);
});

// Multi-Seller Hub Fulfillment: Update per-item hubStatus
orderRouter.patch('/:id/item-hub-status', authenticateToken, requireRole('admin', 'seller', 'manager'), async (req, res) => {
  const result = await orderService.updateItemHubStatus(req.params.id, req.body, req.user);
  res.status(result.statusCode || 200).json(result);
});

// Customer: Cancel own order (pending or processing only, with remarks)
orderRouter.patch('/:id/cancel', authenticateToken, async (req, res) => {
  const result = await orderService.cancelMyOrder(
    req.params.id,
    req.user,
    req.body?.remarks || req.body?.cancellationRemarks || ''
  );
  res.status(result.statusCode || 200).json(result);
});

// Customer: Edit own unpaid order (pending or processing only)
orderRouter.patch('/:id/edit', authenticateToken, async (req, res) => {
  const result = await orderService.updateMyOrder(req.params.id, req.body, req.user);
  res.status(result.statusCode || 200).json(result);
});

module.exports = { orderRouter };
