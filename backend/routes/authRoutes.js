const express = require('express');
const router = express.Router();
const {
  registerOwner,
  verifyOTP,
  resendOTP,
  loginOwner,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  changePassword,
  getOwnDocument
} = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/uploadMiddleware');

// Public auth routes
router.post('/register', upload.single('verificationDocument'), registerOwner);
router.post('/verify-otp', verifyOTP);
router.post('/resend-otp', resendOTP);
router.post('/login', loginOwner);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// Protected owner profile & document routes
router.get('/me', protect, getMe);
router.put('/profile', protect, upload.single('verificationDocument'), updateProfile);
router.put('/change-password', protect, changePassword);
router.get('/document', protect, getOwnDocument);

module.exports = router;
