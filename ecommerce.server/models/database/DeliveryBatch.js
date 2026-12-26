const mongoose = require('mongoose');

const DeliveryBatchSchema = new mongoose.Schema(
  {
    batchNumber: {
      type: String,
      required: true,
      unique: true,
    },
    area: {
      type: String,
      trim: true,
      default: 'General',
      index: true,
    },
    orders: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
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
    dispatchedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['dispatched', 'out_for_delivery', 'completed', 'cancelled'],
      default: 'dispatched',
      index: true,
    },
    dispatchedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const DeliveryBatch =
  mongoose.models.DeliveryBatch || mongoose.model('DeliveryBatch', DeliveryBatchSchema);

module.exports = { DeliveryBatch };
