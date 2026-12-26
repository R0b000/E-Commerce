const { Router } = require('express');
const { MailConfig } = require('../models/database/MailConfig');
const { encryptSecret, maskSecretLeading } = require('../utils/cryptoHelper');
const { emailService } = require('../services/EmailService');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { authenticateToken, requireRole } = require('../middleware/rbacMiddleware');

const mailSetupRouter = Router();

const MAIL_KEY = 'smtp';

async function ensureMailConfig() {
  return MailConfig.findOneAndUpdate(
    { key: MAIL_KEY },
    { $setOnInsert: { key: MAIL_KEY } },
    { upsert: true, new: true }
  ).lean();
}

// Secrets are NEVER returned in plain text — only masked
// (first 3 characters visible, the rest shown as XXXXX)
const formatMailConfig = (doc) => ({
  id: doc._id.toString(),
  host: doc.host || '',
  port: doc.port || 587,
  secure: Boolean(doc.secure),
  from: doc.from || '',
  enabled: Boolean(doc.enabled),
  hasUser: Boolean(doc.userEncrypted),
  hasPass: Boolean(doc.passEncrypted),
  userMasked: maskSecretLeading(doc.userEncrypted),
  passMasked: maskSecretLeading(doc.passEncrypted),
  updatedAt: doc.updatedAt,
});

// Admin: fetch current SMTP settings (credentials masked, stored encrypted in DB)
mailSetupRouter.get('/', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const doc = await ensureMailConfig();
    res.json(ApiResponse.success(formatMailConfig(doc)));
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

// Admin: manually save SMTP settings — user / password encrypted with AES-256-GCM
mailSetupRouter.put('/', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { host, port, secure, from, user, pass } = req.body || {};

    const updates = {};
    if (host !== undefined) updates.host = String(host).trim();
    if (port !== undefined && port !== null && port !== '') {
      const parsedPort = parseInt(port, 10);
      if (Number.isNaN(parsedPort) || parsedPort <= 0 || parsedPort > 65535) {
        return res
          .status(400)
          .json(ApiResponse.fail('SMTP port must be a number between 1 and 65535', [], 400));
      }
      updates.port = parsedPort;
    }
    if (typeof secure === 'boolean') updates.secure = secure;
    if (from !== undefined) updates.from = String(from).trim();

    // Encrypt credentials with AES-256-GCM before persisting
    // (only replaced when a new value is supplied — existing encrypted values kept otherwise)
    if (typeof user === 'string' && user.trim()) {
      updates.userEncrypted = encryptSecret(user.trim());
    }
    if (typeof pass === 'string' && pass.trim()) {
      updates.passEncrypted = encryptSecret(pass.trim());
    }

    const updated = await MailConfig.findOneAndUpdate(
      { key: MAIL_KEY },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    // Rebuild the live transporter with the new credentials
    await emailService.refreshFromDatabase();

    res.json(
      ApiResponse.success(formatMailConfig(updated), [
        'Mail (SMTP) settings saved — credentials encrypted in DB',
      ])
    );
  } catch (error) {
    res.status(400).json(ApiResponse.fail(error.message, [error.message], 400));
  }
});

// Admin: activate / deactivate the mail setup (Active & Inactive buttons)
mailSetupRouter.put('/status', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { enabled } = req.body || {};
    if (typeof enabled !== 'boolean') {
      return res.status(400).json(ApiResponse.fail('"enabled" boolean is required', [], 400));
    }

    if (enabled) {
      const doc = await MailConfig.findOne({ key: MAIL_KEY }).lean();
      if (!doc || !doc.host || !doc.userEncrypted || !doc.passEncrypted) {
        return res.status(400).json(
          ApiResponse.fail(
            'Save SMTP host, user and password before activating the mail service',
            [],
            400
          )
        );
      }
    }

    const updated = await MailConfig.findOneAndUpdate(
      { key: MAIL_KEY },
      { $set: { enabled } },
      { new: true, upsert: true }
    ).lean();

    await emailService.refreshFromDatabase();

    res.json(
      ApiResponse.success(formatMailConfig(updated), [
        enabled ? 'Mail service activated' : 'Mail service deactivated',
      ])
    );
  } catch (error) {
    res.status(400).json(ApiResponse.fail(error.message, [error.message], 400));
  }
});

// Admin: test the saved SMTP connection (host / port / auth) without sending mail
mailSetupRouter.post('/verify', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    await emailService.refreshFromDatabase();
    const result = await emailService.verifyConnection();
    res.status(result.success ? 200 : 500).json(result);
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

module.exports = { mailSetupRouter };