const express = require('express');
const router = express.Router();
const shipmentController = require('../controllers/shipmentController.js');
const upload = require('../middleware/upload');
const { authenticateToken } = require('../middleware/auth');

// Public routes
router.get('/track/:trackingId', shipmentController.trackShipment);

// Protected routes
router.use(authenticateToken);

router.get('/', shipmentController.getShipments);
router.get('/dashboard', shipmentController.getDashboardData);
router.get('/:id', shipmentController.getShipment);
router.post('/', shipmentController.createShipment);
router.put('/:id', shipmentController.updateShipment);
router.delete('/:id', shipmentController.deleteShipment);
router.put('/:id/update-status', shipmentController.updateStatus);

// Bulk operations
router.post('/import', upload.single('file'), shipmentController.importShipments);
router.put('/update-all-status-updates', upload.single('file'), shipmentController.updateAllStatusUpdates);
router.put('/update-order-status', shipmentController.updateOrderStatus);
router.post('/publish-all', shipmentController.publishAll);

module.exports = router;