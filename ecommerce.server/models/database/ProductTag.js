const mongoose = require('mongoose');

const productTagSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
    },
    createdBy: {
      type: String,
      default: null,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const ProductTag = mongoose.model('ProductTag', productTagSchema);

module.exports = { ProductTag };
