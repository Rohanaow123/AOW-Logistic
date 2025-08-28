const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerControlle');
const { authenticateToken } = require('../middleware/auth');

// Apply authentication to all routes
router.use(authenticateToken);

// Basic CRUD operations
router.get('/', customerController.getCustomers);
router.get('/search', customerController.searchCustomers);
router.get('/stats', customerController.getCustomerStats);
router.get('/:id', customerController.getCustomer);
router.post('/', customerController.createCustomer);
router.put('/:id', customerController.updateCustomer);
router.delete('/:id', customerController.deleteCustomer);

// Bulk operations
router.post('/bulk-create', customerController.bulkCreateCustomers);
router.put('/bulk-update', customerController.bulkUpdateCustomers);
router.delete('/bulk-delete', customerController.bulkDeleteCustomers);

module.exports = router;