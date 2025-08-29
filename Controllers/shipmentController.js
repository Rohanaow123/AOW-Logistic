const prisma = require('../config/database');

// Get all shipments with pagination
const getShipments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 25;
    const skip = (page - 1) * limit;

    const [shipments, total] = await Promise.all([
      prisma.shipment.findMany({
        where: { isPublished: true },
        include: {
          customer: true,
          statusUpdates: {
            orderBy: { status_update_ord: 'asc' }
          }
        },
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit
      }),
      prisma.shipment.count({
        where: { isPublished: true }
      })
    ]);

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
const getShipment = async (req, res) => {
  try {
    const shipment = await prisma.shipment.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        customer: true,
        statusUpdates: {
          orderBy: { status_update_ord: 'asc' }
        }
      }
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    res.json(shipment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Create new shipment
const createShipment = async (req, res) => {
  try {
    const shipment = await prisma.shipment.create({
      data: req.body,
      include: {
        customer: true,
        statusUpdates: {
          orderBy: { status_update_ord: 'asc' }
        }
      }
    });

    res.status(201).json(shipment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Update shipment
const updateShipment = async (req, res) => {
  try {
    const shipment = await prisma.shipment.update({
      where: { id: parseInt(req.params.id) },
      data: req.body,
      include: {
        customer: true,
        statusUpdates: {
          orderBy: { status_update_ord: 'asc' }
        }
      }
    });

    res.json(shipment);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Shipment not found' });
    }
    res.status(400).json({ error: error.message });
  }
};

// Delete shipment
const deleteShipment = async (req, res) => {
  try {
    await prisma.statusUpdate.deleteMany({
      where: { shipmentId: parseInt(req.params.id) }
    });

    await prisma.shipment.delete({
      where: { id: parseInt(req.params.id) }
    });

    res.json({ message: 'Shipment deleted successfully' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Shipment not found' });
    }
    res.status(500).json({ error: error.message });
  }
};

// Track shipment by tracking ID
const trackShipment = async (req, res) => {
  try {
    const shipment = await prisma.shipment.findFirst({
      where: { 
        trackingId: req.params.trackingId,
        isPublished: true 
      },
      include: {
        customer: true,
        statusUpdates: {
          orderBy: { status_update_ord: 'asc' }
        }
      }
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
const updateStatus = async (req, res) => {
  try {
    const { order_status, location, details } = req.body;
    
    const shipment = await prisma.shipment.findUnique({
      where: { id: parseInt(req.params.id) }
    });
    
    if (!shipment) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    const statusUpdateCount = await prisma.statusUpdate.count({
      where: { shipmentId: parseInt(req.params.id) }
    });

    const statusUpdate = await prisma.statusUpdate.create({
      data: {
        order_status,
        location,
        details,
        status_update_ord: statusUpdateCount + 1,
        shipmentId: parseInt(req.params.id)
      }
    });

    const updatedShipment = await prisma.shipment.update({
      where: { id: parseInt(req.params.id) },
      data: { order_status },
      include: {
        customer: true,
        statusUpdates: {
          orderBy: { status_update_ord: 'asc' }
        }
      }
    });

    res.json({ 
      shipment: updatedShipment, 
      statusUpdate 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get dashboard data
const getDashboardData = async (req, res) => {
  try {
    const totalOrders = await prisma.shipment.count({
      where: { isPublished: true }
    });
    
    const ordersDelivered = await prisma.shipment.count({
      where: { order_status: 'delivered', isPublished: true }
    });
    
    const ordersInTransit = await prisma.shipment.count({
      where: {
        order_status: { in: ['intransit', 'on_the_way', 'terminal_shipping'] },
        isPublished: true
      }
    });
    
    const ordersYetToBePicked = await prisma.shipment.count({
      where: {
        order_status: { in: ['yet_to_be_picked', 'picked_up'] },
        isPublished: true
      }
    });

    const recentOrders = await prisma.shipment.findMany({
      where: { isPublished: true },
      include: {
        customer: true,
        statusUpdates: {
          orderBy: { status_update_ord: 'asc' }
        }
      },
      orderBy: { orderDate: 'desc' },
      take: 3
    });

    const allShipments = await prisma.shipment.findMany({
      where: { isPublished: true },
      select: { order_status: true }
    });
    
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
      date: order.orderDate ? new Date(order.orderDate).toISOString().split('T')[0] : 'N/A',
      estimatedDelivery: order.estimatedDelivery ? new Date(order.estimatedDelivery).toISOString().split('T')[0] : 'N/A'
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

//
// 🔹 Stub functions for bulk operations (so routes won't crash)
//
const importShipments = async (req, res) => {
  res.json({ message: "Import shipments feature not implemented yet" });
};

const updateAllStatusUpdates = async (req, res) => {
  res.json({ message: "Update all status updates feature not implemented yet" });
};

const updateOrderStatus = async (req, res) => {
  res.json({ message: "Update order status feature not implemented yet" });
};

const publishAll = async (req, res) => {
  res.json({ message: "Publish all shipments feature not implemented yet" });
};

// Export all functions
module.exports = {
  getShipments,
  getShipment,
  createShipment,
  updateShipment,
  deleteShipment,
  trackShipment,
  updateStatus,
  getDashboardData,
  importShipments,
  updateAllStatusUpdates,
  updateOrderStatus,
  publishAll
};
