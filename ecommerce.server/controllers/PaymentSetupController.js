const { Router } = require('express');
const { PaymentConfig } = require('../models/database/PaymentConfig');
const { encryptSecret, maskSecret } = require('../utils/cryptoHelper');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { authenticateToken, requireRole } = require('../middleware/rbacMiddleware');

const paymentSetupRouter = Router();

const DEFAULT_GATEWAYS = [
  { gateway: 'cash_on_delivery', displayName: 'Cash on Delivery', enabled: true, mode: 'live' },
  { gateway: 'esewa', displayName: 'eSewa ePay', enabled: true, mode: 'sandbox' },
  { gateway: 'khalti', displayName: 'Khalti Pay', enabled: true, mode: 'sandbox' },
  { gateway: 'stripe', displayName: 'Stripe (Credit / Debit Card)', enabled: false, mode: 'sandbox' },
  { gateway: 'paypal', displayName: 'PayPal', enabled: false, mode: 'sandbox' },
];

async function ensureDefaultGateways() {
  for (const gw of DEFAULT_GATEWAYS) {
    await PaymentConfig.findOneAndUpdate(
      { gateway: gw.gateway },
      { $setOnInsert: gw },
      { upsert: true, new: true }
    );
  }
}

const formatGatewayResponse = (doc) => ({
  id: doc._id.toString(),
  gateway: doc.gateway,
  displayName: doc.displayName,
  enabled: Boolean(doc.enabled),
  mode: doc.mode || 'sandbox',
  hasClientId: Boolean(doc.clientIdEncrypted),
  hasSecretKey: Boolean(doc.secretKeyEncrypted),
  clientIdMasked: maskSecret(doc.clientIdEncrypted),
  secretKeyMasked: maskSecret(doc.secretKeyEncrypted),
  updatedAt: doc.updatedAt,
});

// Public: list enabled payment methods for storefront checkout
paymentSetupRouter.get('/active', async (req, res) => {
  try {
    await ensureDefaultGateways();
    const docs = await PaymentConfig.find({ enabled: true }).lean();
    res.json(
      ApiResponse.success(
        docs.map((d) => ({
          gateway: d.gateway,
          displayName: d.displayName,
          enabled: d.enabled,
          mode: d.mode,
        }))
      )
    );
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

// Admin: list all payment gateways (secrets masked, stored encrypted in DB)
paymentSetupRouter.get('/', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    await ensureDefaultGateways();
    const docs = await PaymentConfig.find({}).lean();
    const order = DEFAULT_GATEWAYS.map((g) => g.gateway);
    docs.sort((a, b) => order.indexOf(a.gateway) - order.indexOf(b.gateway));
    res.json(ApiResponse.success(docs.map(formatGatewayResponse)));
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

// Admin: update payment gateway settings & encrypt clientId / secretKey in DB
paymentSetupRouter.put('/:gateway', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const gateway = String(req.params.gateway || '').toLowerCase().trim();
    const { displayName, enabled, mode, clientId, secretKey } = req.body || {};

    const updates = {};
    if (displayName !== undefined) updates.displayName = String(displayName).trim();
    if (typeof enabled === 'boolean') updates.enabled = enabled;
    if (mode === 'sandbox' || mode === 'live') updates.mode = mode;

    // Encrypt credentials with AES-256-GCM before persisting
    if (typeof clientId === 'string' && clientId.trim()) {
      updates.clientIdEncrypted = encryptSecret(clientId.trim());
    }
    if (typeof secretKey === 'string' && secretKey.trim()) {
      updates.secretKeyEncrypted = encryptSecret(secretKey.trim());
    }

    const updated = await PaymentConfig.findOneAndUpdate(
      { gateway },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return res.status(404).json(ApiResponse.fail(`Gateway "${gateway}" not found`, [], 404));
    }

    res.json(
      ApiResponse.success(
        formatGatewayResponse(updated),
        [`${updated.displayName} settings saved (credentials encrypted)`]
      )
    );
  } catch (error) {
    res.status(400).json(ApiResponse.fail(error.message, [error.message], 400));
  }
});

module.exports = { paymentSetupRouter };
