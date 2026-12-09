const mongoose = require('mongoose');

const adminMessageSchema = new mongoose.Schema({
  senderName: {
    type: String,
    required: [true, 'Your name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  senderEmail: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address']
  },
  senderPhone: {
    type: String,
    trim: true,
    maxlength: [20, 'Phone number is too long'],
    default: ''
  },
  subject: {
    type: String,
    trim: true,
    maxlength: [150, 'Subject cannot exceed 150 characters'],
    default: 'Support / Scam Report'
  },
  message: {
    type: String,
    required: [true, 'Message is required'],
    trim: true,
    minlength: [5, 'Message must be at least 5 characters'],
    maxlength: [2000, 'Message cannot exceed 2000 characters']
  },
  status: {
    type: String,
    enum: ['new', 'read', 'resolved'],
    default: 'new'
  },
  adminReply: {
    type: String,
    trim: true,
    maxlength: [2000, 'Reply cannot exceed 2000 characters'],
    default: ''
  }
}, { timestamps: true });

module.exports = mongoose.model('AdminMessage', adminMessageSchema);
