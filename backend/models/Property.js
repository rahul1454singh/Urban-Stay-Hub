const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  reporterName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  reporterEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  reason: {
    type: String,
    required: true,
    trim: true,
    minlength: 5,
    maxlength: 500
  },
  status: {
    type: String,
    enum: ['pending', 'reviewed', 'dismissed'],
    default: 'pending'
  }
}, { timestamps: true });

const propertyImageSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true
  },
  publicId: {
    type: String,
    default: null
  }
}, { _id: true });

const propertySchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Owner',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: [true, 'Property title is required'],
    trim: true,
    minlength: [3, 'Title must be at least 3 characters'],
    maxlength: [120, 'Title cannot exceed 120 characters']
  },
  propertyType: {
    type: String,
    required: [true, 'Property type is required'],
    enum: ['Room', 'Flat', 'Hostel', 'Apartment', 'House', 'PG']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    minlength: [10, 'Description must be at least 10 characters'],
    maxlength: [3000, 'Description cannot exceed 3000 characters']
  },
  monthlyRent: {
    type: Number,
    required: [true, 'Monthly rent is required'],
    min: [0, 'Monthly rent cannot be negative']
  },
  city: {
    type: String,
    required: [true, 'City or area is required'],
    trim: true,
    index: true
  },
  address: {
    type: String,
    required: [true, 'Full address is required'],
    trim: true
  },
  location: {
    lat: {
      type: Number,
      default: null
    },
    lng: {
      type: Number,
      default: null
    }
  },
  rooms: {
    type: Number,
    required: [true, 'Number of rooms is required'],
    min: [1, 'At least 1 room is required'],
    default: 1
  },
  bathrooms: {
    type: Number,
    min: [0, 'Bathrooms cannot be negative'],
    default: 1
  },
  areaSqFt: {
    type: Number,
    min: [0, 'Area cannot be negative'],
    default: null
  },
  furnishing: {
    type: String,
    enum: ['Unfurnished', 'Semi-Furnished', 'Fully Furnished'],
    default: 'Unfurnished'
  },
  preferredTenant: {
    type: String,
    enum: ['Any', 'Students', 'Family', 'Working Professionals', 'Bachelors'],
    default: 'Any'
  },
  facilities: {
    type: [String],
    default: []
  },
  isAvailable: {
    type: Boolean,
    default: true,
    index: true
  },
  images: {
    type: [propertyImageSchema],
    validate: {
      validator: function (arr) {
        return Array.isArray(arr) && arr.length > 0;
      },
      message: 'At least one property image is required'
    }
  },
  isFlagged: {
    type: Boolean,
    default: false
  },
  reports: {
    type: [reportSchema],
    default: []
  }
}, { timestamps: true });

propertySchema.index({ city: 1, propertyType: 1, monthlyRent: 1, isAvailable: 1 });
propertySchema.index({ title: 'text', city: 'text', address: 'text', description: 'text' });

module.exports = mongoose.model('Property', propertySchema);
