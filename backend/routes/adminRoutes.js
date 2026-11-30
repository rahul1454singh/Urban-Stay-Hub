const express = require('express');
const router = express.Router();
const {
  getPlatformStats,
  getAllOwners,
  getOwnerDocument,
  updateOwnerVerification,
  getReportedProperties,
  handleReportedProperty
} = require('../controllers/adminController');
const { protect, adminOnly } = require('../middlewares/authMiddleware');

router.use(protect, adminOnly);

router.get('/stats', getPlatformStats);
router.get('/owners', getAllOwners);
router.get('/owners/:id/document', getOwnerDocument);
router.patch('/owners/:id/verification', updateOwnerVerification);
router.get('/reports', getReportedProperties);
router.patch('/reports/:propertyId', handleReportedProperty);

module.exports = router;
