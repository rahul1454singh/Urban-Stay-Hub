const mongoose = require('mongoose');

const verificationSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  otpHash: {
    type: String,
    required: true
  },
  purpose: {
    type: String,
    enum: ['REGISTRATION', 'PASSWORD_RESET'],
    default: 'REGISTRATION'
  },
  ownerData: {
    fullName: { type: String },
    phone: { type: String },
    password: { type: String }, // Hashed password
    documentReference: { type: String }
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 300 // Document automatically deleted after 5 minutes (300 seconds)
  }
});

module.exports = mongoose.model('Verification', verificationSchema);
