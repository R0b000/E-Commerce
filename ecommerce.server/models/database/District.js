const mongoose = require('mongoose');

const DistrictSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      trim: true,
      default: '',
    },
    zone: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Zone',
      default: null,
      index: true,
    },
    zoneName: {
      type: String,
      trim: true,
      default: 'Bagmati',
    },
    province: {
      type: String,
      trim: true,
      default: 'Bagmati Province',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const District = mongoose.models.District || mongoose.model('District', DistrictSchema);

module.exports = { District };
