const mongoose = require('mongoose');

const statusUpdateSchema = new mongoose.Schema({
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
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  details: {
    type: String
  },
  location: {
    type: String
  },
  status_update_ord: {
    type: Number,
    required: true
  },
  shipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Shipment',
    required: true
  },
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
statusUpdateSchema.index({ shipment: 1, status_update_ord: 1 });
statusUpdateSchema.index({ timestamp: 1 });

module.exports = mongoose.model('StatusUpdate', statusUpdateSchema);