const mongoose = require('mongoose');

const PaymentConfigSchema = new mongoose.Schema(
  {
    gateway: {
      type: String,
      required: true,
      unique: true,
      enum: ['cash_on_delivery', 'esewa', 'khalti', 'stripe', 'paypal'],
      lowercase: true,
      trim: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    mode: {
      type: String,
      enum: ['sandbox', 'live'],
      default: 'sandbox',
    },
    clientIdEncrypted: {
      type: String,
      default: '',
    },
    secretKeyEncrypted: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const PaymentConfig =
  mongoose.models.PaymentConfig || mongoose.model('PaymentConfig', PaymentConfigSchema);

module.exports = { PaymentConfig };
