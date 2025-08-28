const mongoose = require('mongoose');

const shipmentSchema = new mongoose.Schema({
  orderId: {
    type: String,
    required: true,
    unique: true
  },
  trackingId: {
    type: String,
    required: true,
    unique: true
  },
  orderDate: {
    type: Date,
    default: Date.now
  },
  estimatedDelivery: {
    type: Date
  },
  order_status: {
    type: String,
    enum: [
      'yet_to_be_picked',
      'picked_up',
      'intransit',
      'on_the_way',
      'terminal_shipping',
      'delivered',
      'delivery_rejected',
      'onhold'
    ],
    default: 'yet_to_be_picked'
  },
  originAddress: {
    type: String
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  status_updates: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'StatusUpdate'
  }],
  isPublished: {
    type: Boolean,
    default: true
  },
  publishedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for better query performance
shipmentSchema.index({ trackingId: 1 });
shipmentSchema.index({ order_status: 1 });
shipmentSchema.index({ customer: 1 });
shipmentSchema.index({ isPublished: 1 });
shipmentSchema.index({ orderDate: -1 });

module.exports = mongoose.model('Shipment', shipmentSchema);