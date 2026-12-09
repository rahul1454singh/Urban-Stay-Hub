const express = require('express');
const router = express.Router();
const {
  getPlatformStats,
  getAllOwners,
  getOwnerDocument,
  updateOwnerVerification,
  getReportedProperties,
  handleReportedProperty,
  createAdminMessage,
  getAdminMessages,
  updateAdminMessage,
  deleteAdminMessage
} = require('../controllers/adminController');
const { protect, adminOnly } = require('../middlewares/authMiddleware');

// Public endpoint so visitors can contact admin / report scams from the footer
router.post('/messages', createAdminMessage);

router.use(protect, adminOnly);

router.get('/stats', getPlatformStats);
router.get('/owners', getAllOwners);
router.get('/owners/:id/document', getOwnerDocument);
router.patch('/owners/:id/verification', updateOwnerVerification);
router.get('/reports', getReportedProperties);
router.patch('/reports/:propertyId', handleReportedProperty);
router.get('/messages', getAdminMessages);
router.patch('/messages/:id', updateAdminMessage);
router.delete('/messages/:id', deleteAdminMessage);

module.exports = router;
