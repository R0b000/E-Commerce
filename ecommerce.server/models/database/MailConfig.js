const mongoose = require('mongoose');

/**
 * SMTP Mail Setup configuration (single document, key = 'smtp').
 * Credentials (user / password) are stored AES-256-GCM encrypted —
 * see ecommerce.server/utils/cryptoHelper.js.
 */
const MailConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'smtp',
      unique: true,
    },
    host: {
      type: String,
      default: '',
      trim: true,
    },
    port: {
      type: Number,
      default: 587,
    },
    // true = SSL/TLS on connect (465), false = STARTTLS (587)
    secure: {
      type: Boolean,
      default: false,
    },
    userEncrypted: {
      type: String,
      default: '',
    },
    passEncrypted: {
      type: String,
      default: '',
    },
    from: {
      type: String,
      default: '',
      trim: true,
    },
    // Active / Inactive toggle controlled from the Mail Setup page
    enabled: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const MailConfig =
  mongoose.models.MailConfig || mongoose.model('MailConfig', MailConfigSchema);

module.exports = { MailConfig };