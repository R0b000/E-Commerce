const { Router } = require('express');
const { TerritoryService } = require('../services/TerritoryService');
const { authenticateToken, requireRole } = require('../middleware/rbacMiddleware');

const territoryRouter = Router();
const territoryService = new TerritoryService();

territoryRouter.get(
  '/hierarchy',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.getHierarchy();
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.post(
  '/districts',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.createDistrict(req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.put(
  '/districts/:id',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.updateDistrict(req.params.id, req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.delete(
  '/districts/:id',
  authenticateToken,
  requireRole('admin'),
  async (req, res) => {
    const result = await territoryService.deleteDistrict(req.params.id);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.post(
  '/areas',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.createArea(req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.put(
  '/areas/:id',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.updateArea(req.params.id, req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.delete(
  '/areas/:id',
  authenticateToken,
  requireRole('admin'),
  async (req, res) => {
    const result = await territoryService.deleteArea(req.params.id);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.post(
  '/main-stores',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.createMainStore(req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.put(
  '/main-stores/:id',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.updateMainStore(req.params.id, req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.delete(
  '/main-stores/:id',
  authenticateToken,
  requireRole('admin'),
  async (req, res) => {
    const result = await territoryService.deleteMainStore(req.params.id);
    res.status(result.statusCode || 200).json(result);
  }
);

territoryRouter.patch(
  '/sellers/:sellerId/assign-area',
  authenticateToken,
  requireRole('admin', 'manager'),
  async (req, res) => {
    const result = await territoryService.assignSellerToArea(req.params.sellerId, req.body);
    res.status(result.statusCode || 200).json(result);
  }
);

module.exports = { territoryRouter };
