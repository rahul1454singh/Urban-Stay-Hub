const fs = require('fs');
const bcrypt = require('bcryptjs');
const Owner = require('../models/Owner');
const Verification = require('../models/Verification');
const { sendOTPEmail } = require('../services/emailService');
const generateToken = require('../utils/generateToken');
const {
  storeVerificationDocument,
  resolveVerificationDocumentPath,
  removeVerificationDocument
} = require('../utils/documentStorage');

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

const formatOwnerResponse = (owner) => ({
  id: owner._id,
  fullName: owner.fullName,
  email: owner.email,
  phone: owner.phone,
  isVerified: owner.isVerified,
  role: owner.role || 'owner',
  verificationStatus: owner.verificationStatus || 'pending',
  verificationNote: owner.verificationNote || '',
  hasDocument: Boolean(owner.documentReference),
  createdAt: owner.createdAt
});

const cleanupUploadedFile = (file) => {
  if (file && file.path && fs.existsSync(file.path)) {
    try {
      fs.unlinkSync(file.path);
    } catch (err) {
      console.error('Failed to clean up temp upload:', err.message);
    }
  }
};

// @desc    Register a new property owner
// @route   POST /api/auth/register
// @access  Public
const registerOwner = async (req, res, next) => {
  try {
    const { fullName, email, phone, password } = req.body;

    if (!fullName || !email || !phone || !password) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    if (fullName.trim().length < 2) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters' });
    }

    if (password.length < 6) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingOwner = await Owner.findOne({ email: normalizedEmail });
    if (existingOwner) {
      if (existingOwner.isVerified) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({ success: false, message: 'An account with this email already exists and is verified. Please log in.' });
      }
      await Owner.deleteOne({ email: normalizedEmail });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const otp = generateOTP();
    const otpHash = await bcrypt.hash(otp, 10);

    const documentReference = req.file ? storeVerificationDocument(req.file, fullName) : null;

    await Verification.deleteMany({ email: normalizedEmail, purpose: 'REGISTRATION' });

    await Verification.create({
      email: normalizedEmail,
      otpHash,
      purpose: 'REGISTRATION',
      ownerData: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        password: hashedPassword,
        documentReference
      }
    });

    const emailSent = await sendOTPEmail(normalizedEmail, otp, 'REGISTRATION');

    res.status(201).json({
      success: true,
      emailSent,
      message: emailSent
        ? 'Registration successful. Please check your email for the OTP.'
        : 'Registration saved, but email delivery failed. Check server console for OTP or use Resend.',
      email: normalizedEmail
    });
  } catch (error) {
    cleanupUploadedFile(req.file);
    next(error);
  }
};

// @desc    Verify OTP for owner registration
// @route   POST /api/auth/verify-otp
// @access  Public
const verifyOTP = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Please provide email and OTP' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const verificationRecord = await Verification.findOne({
      email: normalizedEmail,
      purpose: 'REGISTRATION'
    }).sort({ createdAt: -1 });

    if (!verificationRecord) {
      return res.status(400).json({ success: false, message: 'OTP is invalid or has expired' });
    }

    const isMatch = await bcrypt.compare(String(otp).trim(), verificationRecord.otpHash);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid OTP' });
    }

    const owner = await Owner.create({
      fullName: verificationRecord.ownerData.fullName,
      email: normalizedEmail,
      phone: verificationRecord.ownerData.phone,
      password: verificationRecord.ownerData.password,
      documentReference: verificationRecord.ownerData.documentReference,
      isVerified: true,
      verificationStatus: 'pending'
    });

    await Verification.deleteMany({ email: normalizedEmail, purpose: 'REGISTRATION' });

    const token = generateToken(owner._id);

    res.status(200).json({
      success: true,
      message: 'Account verified successfully. Redirecting to dashboard...',
      token,
      owner: formatOwnerResponse(owner)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend registration OTP
// @route   POST /api/auth/resend-otp
// @access  Public
const resendOTP = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const owner = await Owner.findOne({ email: normalizedEmail });
    if (owner) {
      return res.status(400).json({ success: false, message: 'Account is already verified. Please log in.' });
    }

    const recentOtp = await Verification.findOne({ email: normalizedEmail, purpose: 'REGISTRATION' }).sort({ createdAt: -1 });
    if (!recentOtp) {
      return res.status(400).json({ success: false, message: 'No pending registration found. Please register again.' });
    }

    const timeElapsed = Date.now() - recentOtp.createdAt.getTime();
    if (timeElapsed < 60000) {
      return res.status(429).json({ success: false, message: 'Please wait a minute before requesting a new OTP' });
    }

    const ownerData = recentOtp.ownerData;
    const otp = generateOTP();
    const otpHash = await bcrypt.hash(otp, 10);

    await Verification.deleteMany({ email: normalizedEmail, purpose: 'REGISTRATION' });

    await Verification.create({
      email: normalizedEmail,
      otpHash,
      purpose: 'REGISTRATION',
      ownerData
    });

    const emailSent = await sendOTPEmail(normalizedEmail, otp, 'REGISTRATION');

    res.status(200).json({
      success: true,
      emailSent,
      message: emailSent
        ? 'A new OTP has been sent to your email.'
        : 'A new OTP was generated, but email delivery failed. Check server console.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate an owner or admin & get token
// @route   POST /api/auth/login
// @access  Public
const loginOwner = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide an email and password' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const owner = await Owner.findOne({ email: normalizedEmail });

    if (!owner) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!owner.isVerified) {
      return res.status(403).json({ success: false, message: 'Please verify your email before logging in' });
    }

    const isMatch = await bcrypt.compare(password, owner.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = generateToken(owner._id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      owner: formatOwnerResponse(owner)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request password reset OTP
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide your email address' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const owner = await Owner.findOne({ email: normalizedEmail });

    if (!owner || !owner.isVerified) {
      return res.status(404).json({ success: false, message: 'No verified account found with that email address' });
    }

    const recentReset = await Verification.findOne({
      email: normalizedEmail,
      purpose: 'PASSWORD_RESET'
    }).sort({ createdAt: -1 });

    if (recentReset && Date.now() - recentReset.createdAt.getTime() < 60000) {
      return res.status(429).json({ success: false, message: 'Please wait a minute before requesting another reset OTP' });
    }

    const otp = generateOTP();
    const otpHash = await bcrypt.hash(otp, 10);

    await Verification.deleteMany({ email: normalizedEmail, purpose: 'PASSWORD_RESET' });
    await Verification.create({
      email: normalizedEmail,
      otpHash,
      purpose: 'PASSWORD_RESET'
    });

    const emailSent = await sendOTPEmail(normalizedEmail, otp, 'PASSWORD_RESET');

    res.status(200).json({
      success: true,
      emailSent,
      message: emailSent
        ? 'Password reset OTP has been sent to your email.'
        : 'Password reset OTP generated, but email delivery failed. Check server console.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify reset OTP and set new password
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email, OTP, and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const verificationRecord = await Verification.findOne({
      email: normalizedEmail,
      purpose: 'PASSWORD_RESET'
    }).sort({ createdAt: -1 });

    if (!verificationRecord) {
      return res.status(400).json({ success: false, message: 'Reset OTP is invalid or has expired' });
    }

    const isMatch = await bcrypt.compare(String(otp).trim(), verificationRecord.otpHash);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid OTP code' });
    }

    const owner = await Owner.findOne({ email: normalizedEmail });
    if (!owner) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    const salt = await bcrypt.genSalt(10);
    owner.password = await bcrypt.hash(newPassword, salt);
    await owner.save();

    await Verification.deleteMany({ email: normalizedEmail, purpose: 'PASSWORD_RESET' });

    res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now log in with your new password.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current authenticated owner
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      owner: formatOwnerResponse(req.owner)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update owner profile & optional verification document
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const { fullName, phone } = req.body;
    const owner = await Owner.findById(req.owner._id);

    if (!owner) {
      cleanupUploadedFile(req.file);
      return res.status(404).json({ success: false, message: 'Owner not found' });
    }

    if (fullName !== undefined) {
      if (fullName.trim().length < 2) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters' });
      }
      owner.fullName = fullName.trim();
    }

    if (phone !== undefined) {
      if (!phone.trim()) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({ success: false, message: 'Phone number cannot be empty' });
      }
      owner.phone = phone.trim();
    }

    if (req.file) {
      const oldDoc = owner.documentReference;
      owner.documentReference = storeVerificationDocument(req.file, owner.fullName);
      owner.verificationStatus = 'pending';
      owner.verificationNote = '';
      if (oldDoc) removeVerificationDocument(oldDoc);
    }

    await owner.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      owner: formatOwnerResponse(owner)
    });
  } catch (error) {
    cleanupUploadedFile(req.file);
    next(error);
  }
};

// @desc    Change password while authenticated
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide current and new passwords' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }

    const owner = await Owner.findById(req.owner._id);
    if (!owner) {
      return res.status(404).json({ success: false, message: 'Owner not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, owner.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    const salt = await bcrypt.genSalt(10);
    owner.password = await bcrypt.hash(newPassword, salt);
    await owner.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Securely download/view logged-in owner's own verification document
// @route   GET /api/auth/document
// @access  Private
const getOwnDocument = async (req, res, next) => {
  try {
    const owner = await Owner.findById(req.owner._id);
    if (!owner || !owner.documentReference) {
      return res.status(404).json({ success: false, message: 'No verification document uploaded' });
    }

    const filePath = resolveVerificationDocumentPath(owner.documentReference);
    if (!filePath) {
      return res.status(404).json({ success: false, message: 'Verification document file not found on server' });
    }

    return res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
