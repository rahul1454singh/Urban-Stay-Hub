const express = require('express');
const router = express.Router();
const {
  getProperties,
  getMyProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  toggleAvailability,
  deleteProperty,
  reportProperty
} = require('../controllers/propertyController');
const { protect } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/uploadMiddleware');

// Public & owner property routes
router.get('/', getProperties);
router.get('/mine', protect, getMyProperties);
router.get('/:id', getPropertyById);

router.post('/', protect, upload.uploadPropertyImages.array('images', 8), createProperty);
router.put('/:id', protect, upload.uploadPropertyImages.array('images', 8), updateProperty);
router.patch('/:id/availability', protect, toggleAvailability);
router.delete('/:id', protect, deleteProperty);

// Public listing report endpoint
router.post('/:id/report', reportProperty);

module.exports = router;
