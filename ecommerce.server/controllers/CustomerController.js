const { Router } = require('express');
const { CustomerService } = require('../services/CustomerService');
const { authenticateToken, requireRole } = require('../middleware/rbacMiddleware');

const customerRouter = Router();
const customerService = new CustomerService();

// Admin only: list all registered customers
customerRouter.get('/', authenticateToken, requireRole('admin'), async (req, res) => {
  const result = await customerService.getCustomers(req.query);
  res.status(result.statusCode || 200).json(result);
});

// Admin only: create a new customer
customerRouter.post('/', authenticateToken, requireRole('admin'), async (req, res) => {
  const result = await customerService.createCustomer(req.body);
  res.status(result.statusCode || 200).json(result);
});

// Admin: toggle active / deactivated status
customerRouter.patch('/:id/status', authenticateToken, requireRole('admin'), async (req, res) => {
  const result = await customerService.toggleCustomerStatus(req.params.id, req.body.isActive);
  res.status(result.statusCode || 200).json(result);
});

// Admin: change account password
customerRouter.patch('/:id/password', authenticateToken, requireRole('admin'), async (req, res) => {
  const result = await customerService.changeCustomerPassword(req.params.id, req.body.password || req.body.newPassword);
  res.status(result.statusCode || 200).json(result);
});

// Admin: update user role(s)
customerRouter.patch('/:id/role', authenticateToken, requireRole('admin'), async (req, res) => {
  const result = await customerService.updateCustomerRole(req.params.id, req.body.role, req.body.roles);
  res.status(result.statusCode || 200).json(result);
});

module.exports = { customerRouter };
