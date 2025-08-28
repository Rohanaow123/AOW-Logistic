const Shipment = require('../models/shipment');
const Customer = require('../models/customer');
const StatusUpdate = require('../models/statusUpdate');
const { parseCSVFile } = require('../utils/csvParser');
const { processShipments, processStatusUpdates } = require('../utils/dataProcessor');
const fs = require('fs');
const path = require('path');

// Get all shipments with pagination
exports.getShipments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 25;
    const skip = (page - 1) * limit;

    const shipments = await Shipment.find({ isPublished: true })
      .populate('customer')
      .populate('status_updates')
      .sort({ orderDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Shipment.countDocuments({ isPublished: true });

    res.json({
      shipments,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get shipment by ID
exports.getShipment = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id)
      .populate('customer')
      .populate('status_updates');

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    res.json(shipment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Create new shipment
exports.createShipment = async (req, res) => {
  try {
    const shipment = new Shipment(req.body);
    await shipment.save();
    
    // Populate related data before returning
    await shipment.populate('customer');
    await shipment.populate('status_updates');
    
    res.status(201).json(shipment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Update shipment
exports.updateShipment = async (req, res) => {
  try {
    const shipment = await Shipment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('customer').populate('status_updates');

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    res.json(shipment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Delete shipment
exports.deleteShipment = async (req, res) => {
  try {
    const shipment = await Shipment.findByIdAndDelete(req.params.id);

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    // Also delete associated status updates
    await StatusUpdate.deleteMany({ shipment: req.params.id });

    res.json({ message: 'Shipment deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Track shipment by tracking ID
exports.trackShipment = async (req, res) => {
  try {
    const shipment = await Shipment.findOne({ 
      trackingId: req.params.trackingId,
      isPublished: true 
    })
    .populate('customer')
    .populate({
      path: 'status_updates',
      options: { sort: { status_update_ord: 1 } }
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    res.json(shipment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update shipment status
exports.updateStatus = async (req, res) => {
  try {
    const { order_status, location, details } = req.body;
    
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    // Get the next order number for status update
    const statusUpdateCount = await StatusUpdate.countDocuments({ 
      shipment: req.params.id 
    });

    // Create new status update
    const statusUpdate = new StatusUpdate({
      order_status,
      location,
      details,
      status_update_ord: statusUpdateCount + 1,
      shipment: req.params.id
    });
    await statusUpdate.save();

    // Update shipment status
    shipment.order_status = order_status;
    shipment.status_updates.push(statusUpdate._id);
    await shipment.save();

    // Populate related data before returning
    await shipment.populate('customer');
    await shipment.populate('status_updates');

    res.json({ 
      shipment, 
      statusUpdate 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get dashboard data
exports.getDashboardData = async (req, res) => {
  try {
    const totalOrders = await Shipment.countDocuments({ isPublished: true });
    const ordersDelivered = await Shipment.countDocuments({ 
      order_status: 'delivered',
      isPublished: true 
    });
    
    const ordersInTransit = await Shipment.countDocuments({
      order_status: { $in: ['intransit', 'on_the_way', 'terminal_shipping'] },
      isPublished: true
    });
    
    const ordersYetToBePicked = await Shipment.countDocuments({
      order_status: { $in: ['yet_to_be_picked', 'picked_up'] },
      isPublished: true
    });

    const recentOrders = await Shipment.find({ isPublished: true })
      .populate('customer')
      .populate('status_updates')
      .sort({ orderDate: -1 })
      .limit(3)
      .select('orderId trackingId order_status orderDate estimatedDelivery customer');

    const allShipments = await Shipment.find({ isPublished: true })
      .select('order_status');
    
    const statusCounts = allShipments.reduce((acc, shipment) => {
      const status = shipment.order_status || 'unknown';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});

    const orderStatusData = Object.entries(statusCounts).map(([status, count]) => ({
      name: status.split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' '),
      value: count
    }));

    const formattedRecentOrders = recentOrders.map(order => ({
      id: order.orderId,
      trackingId: order.trackingId,
      customer: order.customer?.address || 'Unknown',
      status: order.order_status,
      date: order.orderDate ? 
        new Date(order.orderDate).toISOString().split('T')[0] : 'N/A',
      estimatedDelivery: order.estimatedDelivery ? 
        new Date(order.estimatedDelivery).toISOString().split('T')[0] : 'N/A'
    }));

    res.json({
      totalOrders,
      ordersDelivered,
      ordersInTransit,
      ordersYetToBePicked,
      recentOrders: formattedRecentOrders,
      orderStatusData
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Import shipments from CSV
exports.importShipments = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const filePath = path.join(__dirname, '../uploads', req.file.filename);
    const shipmentsData = await parseCSVFile(filePath);
    const results = await processShipments(shipmentsData);

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    res.json({
      message: "Shipments imported successfully",
      data: results,
      successCount: results.filter(r => r.success).length,
      errorCount: results.filter(r => !r.success).length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update all status updates from CSV
exports.updateAllStatusUpdates = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const filePath = path.join(__dirname, '../uploads', req.file.filename);
    const shipmentsData = await parseCSVFile(filePath);
    const results = await processStatusUpdates(shipmentsData);

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    res.json({
      message: "Status updates for all shipments updated successfully",
      data: results,
      successCount: results.filter(r => r.success).length,
      errorCount: results.filter(r => !r.success).length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update order status based on latest status update
exports.updateOrderStatus = async (req, res) => {
  try {
    const shipments = await Shipment.find({ isPublished: true })
      .populate('status_updates');

    if (!shipments || shipments.length === 0) {
      return res.status(404).json({ error: 'No published shipments found' });
    }

    const updatedShipments = [];
    let skippedCount = 0;

    for (const shipment of shipments) {
      const statusUpdates = shipment.status_updates || [];

      if (statusUpdates.length === 0) {
        skippedCount++;
        continue;
      }

      // Get the latest status update by status_update_ord
      const latestStatusUpdate = statusUpdates.reduce((latest, current) => 
        current.status_update_ord > latest.status_update_ord ? current : latest
      );

      if (shipment.order_status !== latestStatusUpdate.order_status) {
        const updatedShipment = await Shipment.findByIdAndUpdate(
          shipment._id,
          { order_status: latestStatusUpdate.order_status },
          { new: true }
        );
        updatedShipments.push(updatedShipment);
      } else {
        updatedShipments.push(shipment);
      }
    }

    res.json({
      message: "Order status updated successfully for all shipments",
      updatedCount: updatedShipments.length - skippedCount,
      skippedCount,
      totalProcessed: shipments.length,
      shipments: updatedShipments
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Publish all draft entries
exports.publishAll = async (req, res) => {
  try {
    const now = new Date();

    // Publish all draft shipments
    const draftShipments = await Shipment.updateMany(
      { isPublished: false },
      { isPublished: true, publishedAt: now }
    );

    // Publish all draft customers
    const draftCustomers = await Customer.updateMany(
      { isPublished: false },
      { isPublished: true, publishedAt: now }
    );

    // Publish all draft status updates
    const draftStatusUpdates = await StatusUpdate.updateMany(
      { isPublished: false },
      { isPublished: true, publishedAt: now }
    );

    res.json({
      message: "All draft entries published successfully",
      shipmentsPublished: draftShipments.modifiedCount,
      customersPublished: draftCustomers.modifiedCount,
      statusUpdatesPublished: draftStatusUpdates.modifiedCount
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};