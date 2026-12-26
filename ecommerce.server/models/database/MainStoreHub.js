const mongoose = require('mongoose');

const MainStoreHubSchema = new mongoose.Schema(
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
    area: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TerritoryArea',
      required: true,
      index: true,
    },
    areaName: {
      type: String,
      required: true,
      trim: true,
    },
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      default: null,
      index: true,
    },
    districtName: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    latitude: {
      type: Number,
      default: 27.7172,
    },
    longitude: {
      type: Number,
      default: 85.324,
    },
    managerName: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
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

const MainStoreHub =
  mongoose.models.MainStoreHub || mongoose.model('MainStoreHub', MainStoreHubSchema);

module.exports = { MainStoreHub };
