const mongoose = require('mongoose');

const SystemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    // Step 1: Company & Branding
    companyName: { type: String, default: 'Himalaya Online Shop', trim: true },
    tagline: { type: String, default: 'Authentic Himalayan Crafts & Modern Essentials', trim: true },
    logoUrl: { type: String, default: '/images/logo.png', trim: true },
    faviconUrl: { type: String, default: '/images/logo.png', trim: true },

    // Step 2: Contact & Location
    supportEmail: { type: String, default: 'support@himalayaonlineshop.com', trim: true },
    supportPhone: { type: String, default: '+977-9800000000', trim: true },
    alternatePhone: { type: String, default: '', trim: true },
    whatsappNumber: { type: String, default: '', trim: true },
    address: { type: String, default: 'Thamel, Kathmandu', trim: true },
    city: { type: String, default: 'Kathmandu', trim: true },
    country: { type: String, default: 'Nepal', trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    websiteUrl: { type: String, default: 'https://himalayaonlineshop.com', trim: true },

    // Step 3: Storefront & Business Settings
    fulfillmentMode: {
      type: String,
      enum: ['hub_consolidation', 'seller_sub_orders'],
      default: 'hub_consolidation',
    },
    currency: { type: String, default: 'USD', trim: true },
    freeShippingThreshold: { type: Number, default: 150 },
    taxRate: { type: Number, default: 0 },
    panVatNumber: { type: String, default: '', trim: true },
    announcementBanner: {
      type: String,
      default: 'Himalaya Online Shop: Free Nationwide Delivery on orders over $150',
      trim: true,
    },
    footerCopyright: {
      type: String,
      default: 'Himalaya Online Shop. All rights reserved.',
      trim: true,
    },
    facebookUrl: { type: String, default: '', trim: true },
    instagramUrl: { type: String, default: '', trim: true },
    twitterUrl: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

const SystemSetting =
  mongoose.models.SystemSetting || mongoose.model('SystemSetting', SystemSettingSchema);

module.exports = { SystemSetting };
