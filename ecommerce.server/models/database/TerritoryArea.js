const mongoose = require('mongoose');

const TerritoryAreaSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      required: true,
      index: true,
    },
    districtName: {
      type: String,
      required: true,
      trim: true,
    },
    municipality: {
      type: String,
      trim: true,
      default: '',
    },
    coveredWards: {
      type: [String],
      default: [],
    },
    centerLat: {
      type: Number,
      default: 27.7172,
    },
    centerLng: {
      type: Number,
      default: 85.324,
    },
    radiusKm: {
      type: Number,
      default: 2.5,
    },
    salesOfficer: {
      type: String,
      trim: true,
      default: '',
    },
    salesOfficerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    assignedPickupRider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedDeliveryRider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

TerritoryAreaSchema.index({ district: 1, name: 1 }, { unique: true });

const TerritoryArea =
  mongoose.models.TerritoryArea || mongoose.model('TerritoryArea', TerritoryAreaSchema);

module.exports = { TerritoryArea };
