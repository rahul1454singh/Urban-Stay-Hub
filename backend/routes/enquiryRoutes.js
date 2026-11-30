const express = require('express');
const router = express.Router();
const {
  createEnquiry,
  getOwnerEnquiries,
  updateEnquiryStatus,
  deleteEnquiry
} = require('../controllers/enquiryController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/', createEnquiry);
router.get('/owner', protect, getOwnerEnquiries);
router.patch('/:id/status', protect, updateEnquiryStatus);
router.delete('/:id', protect, deleteEnquiry);

module.exports = router;
