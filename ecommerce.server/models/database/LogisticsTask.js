const mongoose = require('mongoose');

const LogisticsTaskSchema = new mongoose.Schema(
  {
    taskNumber: {
      type: String,
      required: true,
      unique: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      index: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerName: {
      type: String,
      default: '',
    },
    sellerAddress: {
      type: String,
      default: '',
    },
    area: {
      type: String,
      trim: true,
      default: 'General',
      index: true,
    },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        image: { type: String, default: '' },
      },
    ],
    assignedRider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    assignedRiderName: {
      type: String,
      default: '',
    },
    estimatedPickupWindow: {
      type: String,
      default: 'Within 2 hours',
    },
    scheduledPickupAt: {
      type: Date,
      default: null,
    },
    pickedUpAt: {
      type: Date,
      default: null,
    },
    deliveredToHubAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending_pickup', 'assigned', 'picked_up', 'delivered_to_hub', 'cancelled'],
      default: 'pending_pickup',
      index: true,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const LogisticsTask =
  mongoose.models.LogisticsTask || mongoose.model('LogisticsTask', LogisticsTaskSchema);

module.exports = { LogisticsTask };
