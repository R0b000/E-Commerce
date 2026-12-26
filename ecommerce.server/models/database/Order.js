const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    image: {
      type: String,
      default: '',
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      index: true,
    },
    sellerConfirmed: {
      type: Boolean,
      default: false,
    },
    sellerConfirmedAt: {
      type: Date,
      default: null,
    },
    packedAt: {
      type: Date,
      default: null,
    },
    pickupTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LogisticsTask',
      default: null,
    },
    hubStatus: {
      type: String,
      enum: ['pending', 'confirmed_by_seller', 'packed_by_seller', 'sent_to_hub', 'received_at_hub', 'final_packed'],
      default: 'pending',
    },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
    },
    shippingAddress: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, default: '' },
      zipCode: { type: String, default: '' },
      country: { type: String, default: 'USA' },
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    items: [OrderItemSchema],
    paymentMethod: {
      type: String,
      enum: ['credit_card', 'paypal', 'stripe', 'cash_on_delivery', 'khalti', 'esewa'],
      default: 'credit_card',
    },
    paymentDetails: {
      transactionId: { type: String, default: '' },
      pidx: { type: String, default: '' },
      gateway: { type: String, default: '' },
      verifiedAt: { type: Date, default: null },
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    shippingAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    trackingNumber: {
      type: String,
      default: '',
    },
    cancellationRemarks: {
      type: String,
      default: '',
      trim: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: '',
    },
    fulfillmentMode: {
      type: String,
      enum: ['hub_consolidation', 'seller_sub_orders'],
      default: 'hub_consolidation',
    },
    parentOrderNumber: {
      type: String,
      default: '',
      index: true,
    },
    hubStage: {
      type: String,
      enum: ['awaiting_sellers', 'collecting', 'ready_at_hub', 'dispatched', 'delivered'],
      default: 'awaiting_sellers',
      index: true,
    },
    hubConfirmedAt: {
      type: Date,
      default: null,
    },
    dispatchedAt: {
      type: Date,
      default: null,
    },
    deliveryBatch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryBatch',
      default: null,
    },
    assignedDeliveryRider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    consolidationPlan: {
      hubName: { type: String, default: '' },
      hubLat: { type: Number, default: null },
      hubLng: { type: Number, default: null },
      nearestSellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      nearestSellerName: { type: String, default: '' },
      buyerDistanceKm: { type: Number, default: null },
      sellerRoutes: [
        {
          sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
          storeName: { type: String, default: '' },
          distanceToBuyerKm: { type: Number, default: null },
          distanceToHubKm: { type: Number, default: null },
          pickupSequence: { type: Number, default: 1 },
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

OrderSchema.index({ user: 1, createdAt: -1 });
OrderSchema.index({ 'customer.email': 1, createdAt: -1 });
OrderSchema.index({ 'items.seller': 1, createdAt: -1 });

const Order = mongoose.models.Order || mongoose.model('Order', OrderSchema);

module.exports = { Order, OrderSchema };
