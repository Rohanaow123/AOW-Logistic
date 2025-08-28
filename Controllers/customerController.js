const Customer = require('../models/customer');
const Shipment = require('../models/shipment');

// Get all customers with pagination
exports.getCustomers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 25;
    const skip = (page - 1) * limit;

    const customers = await Customer.find({ isPublished: true })
      .populate({
        path: 'shipment',
        populate: {
          path: 'status_updates',
          options: { sort: { status_update_ord: 1 } }
        }
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Customer.countDocuments({ isPublished: true });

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
exports.getCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id)
      .populate({
        path: 'shipment',
        populate: {
          path: 'status_updates',
          options: { sort: { status_update_ord: 1 } }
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
exports.createCustomer = async (req, res) => {
  try {
    const customer = new Customer(req.body);
    await customer.save();
    
    // Populate related data before returning
    await customer.populate({
      path: 'shipment',
      populate: {
        path: 'status_updates',
        options: { sort: { status_update_ord: 1 } }
      }
    });
    
    res.status(201).json(customer);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Update customer
exports.updateCustomer = async (req, res) => {
  try {
    const customer = await Customer.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate({
      path: 'shipment',
      populate: {
        path: 'status_updates',
        options: { sort: { status_update_ord: 1 } }
      }
    });

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json(customer);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Delete customer
exports.deleteCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Check if customer has associated shipments
    const shipmentCount = await Shipment.countDocuments({ customer: req.params.id });
    
    if (shipmentCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete customer with associated shipments. Delete shipments first.' 
      });
    }

    await Customer.findByIdAndDelete(req.params.id);
    res.json({ message: 'Customer deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Search customers by name, address, or phone
exports.searchCustomers = async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters long' });
    }

    const customers = await Customer.find({
      isPublished: true,
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { address: { $regex: query, $options: 'i' } },
        { phone: { $regex: query, $options: 'i' } }
      ]
    })
    .populate({
      path: 'shipment',
      populate: {
        path: 'status_updates',
        options: { sort: { status_update_ord: 1 } }
      }
    })
    .limit(20);

    res.json({ customers, count: customers.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get customer statistics
exports.getCustomerStats = async (req, res) => {
  try {
    const totalCustomers = await Customer.countDocuments({ isPublished: true });
    
    // Customers with shipments
    const customersWithShipments = await Customer.aggregate([
      { $match: { isPublished: true } },
      {
        $lookup: {
          from: 'shipments',
          localField: '_id',
          foreignField: 'customer',
          as: 'shipments'
        }
      },
      { $match: { shipments: { $ne: [] } } },
      { $count: 'count' }
    ]);
    
    // Customers without shipments
    const customersWithoutShipments = await Customer.aggregate([
      { $match: { isPublished: true } },
      {
        $lookup: {
          from: 'shipments',
          localField: '_id',
          foreignField: 'customer',
          as: 'shipments'
        }
      },
      { $match: { shipments: { $eq: [] } } },
      { $count: 'count' }
    ]);
    
    // Top customers by shipment count
    const topCustomers = await Customer.aggregate([
      { $match: { isPublished: true } },
      {
        $lookup: {
          from: 'shipments',
          localField: '_id',
          foreignField: 'customer',
          as: 'shipments'
        }
      },
      {
        $project: {
          name: 1,
          address: 1,
          phone: 1,
          shipmentCount: { $size: '$shipments' }
        }
      },
      { $sort: { shipmentCount: -1 } },
      { $limit: 5 }
    ]);

    res.json({
      totalCustomers,
      customersWithShipments: customersWithShipments[0]?.count || 0,
      customersWithoutShipments: customersWithoutShipments[0]?.count || 0,
      topCustomers
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Bulk create customers
exports.bulkCreateCustomers = async (req, res) => {
  try {
    const { customers } = req.body;
    
    if (!Array.isArray(customers) || customers.length === 0) {
      return res.status(400).json({ error: 'Customers array is required' });
    }

    // Validate each customer
    const validCustomers = [];
    const errors = [];
    
    for (let i = 0; i < customers.length; i++) {
      try {
        const customerData = customers[i];
        const customer = new Customer(customerData);
        await customer.validate();
        validCustomers.push(customerData);
      } catch (error) {
        errors.push({
          index: i,
          error: error.message,
          data: customers[i]
        });
      }
    }

    if (validCustomers.length === 0) {
      return res.status(400).json({
        error: 'No valid customers to create',
        details: errors
      });
    }

    // Insert valid customers
    const result = await Customer.insertMany(validCustomers, { ordered: false });
    
    res.json({
      message: `Created ${result.length} customers successfully`,
      createdCount: result.length,
      errorCount: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Bulk update customers
exports.bulkUpdateCustomers = async (req, res) => {
  try {
    const { updates } = req.body;
    
    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ error: 'Updates array is required' });
    }

    const results = [];
    const errors = [];
    
    for (const update of updates) {
      try {
        if (!update._id) {
          throw new Error('Customer ID is required for update');
        }
        
        const customer = await Customer.findByIdAndUpdate(
          update._id,
          { $set: update },
          { new: true, runValidators: true }
        );
        
        if (!customer) {
          throw new Error(`Customer with ID ${update._id} not found`);
        }
        
        results.push(customer);
      } catch (error) {
        errors.push({
          customerId: update._id,
          error: error.message
        });
      }
    }

    res.json({
      message: `Updated ${results.length} customers successfully`,
      updatedCount: results.length,
      errorCount: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Bulk delete customers
exports.bulkDeleteCustomers = async (req, res) => {
  try {
    const { customerIds } = req.body;
    
    if (!Array.isArray(customerIds) || customerIds.length === 0) {
      return res.status(400).json({ error: 'Customer IDs array is required' });
    }

    // Check if any customers have associated shipments
    const customersWithShipments = await Shipment.find({
      customer: { $in: customerIds }
    }).distinct('customer');
    
    if (customersWithShipments.length > 0) {
      return res.status(400).json({
        error: 'Some customers have associated shipments and cannot be deleted',
        customersWithShipments
      });
    }

    const result = await Customer.deleteMany({
      _id: { $in: customerIds }
    });

    res.json({
      message: `Deleted ${result.deletedCount} customers successfully`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};