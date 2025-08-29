const prisma = require('../config/database');

// Get all customers with pagination
const getCustomers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 25;
    const skip = (page - 1) * limit;

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where: { isPublished: true },
        include: {
          shipments: {
            include: {
              statusUpdates: {
                orderBy: { status_update_ord: 'asc' }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.customer.count({
        where: { isPublished: true }
      })
    ]);

    res.json({
      customers,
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

// Get customer by ID
const getCustomer = async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        shipments: {
          include: {
            statusUpdates: {
              orderBy: { status_update_ord: 'asc' }
            }
          }
        }
      }
    });

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Create new customer
const createCustomer = async (req, res) => {
  try {
    const customer = await prisma.customer.create({
      data: req.body,
      include: {
        shipments: {
          include: {
            statusUpdates: {
              orderBy: { status_update_ord: 'asc' }
            }
          }
        }
      }
    });

    res.status(201).json(customer);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Update customer
const updateCustomer = async (req, res) => {
  try {
    const customer = await prisma.customer.update({
      where: { id: parseInt(req.params.id) },
      data: req.body,
      include: {
        shipments: {
          include: {
            statusUpdates: {
              orderBy: { status_update_ord: 'asc' }
            }
          }
        }
      }
    });

    res.json(customer);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.status(400).json({ error: error.message });
  }
};

// Delete customer
const deleteCustomer = async (req, res) => {
  try {
    // Check if customer has associated shipments
    const shipmentCount = await prisma.shipment.count({
      where: { customerId: parseInt(req.params.id) }
    });

    if (shipmentCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete customer with associated shipments. Delete shipments first.' 
      });
    }

    await prisma.customer.delete({
      where: { id: parseInt(req.params.id) }
    });

    res.json({ message: 'Customer deleted successfully' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.status(500).json({ error: error.message });
  }
};

// Export all functions
module.exports = {
  getCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer
};