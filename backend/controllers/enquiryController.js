const Enquiry = require('../models/Enquiry');
const Property = require('../models/Property');
const { sendEnquiryNotificationEmail } = require('../services/emailService');

// @desc    Submit a visitor enquiry for a property
// @route   POST /api/enquiries
// @access  Public
const createEnquiry = async (req, res, next) => {
  try {
    const { propertyId, visitorName, visitorEmail, visitorPhone, message } = req.body;

    if (!propertyId || !visitorName || !visitorEmail || !visitorPhone || !message) {
      return res.status(400).json({ success: false, message: 'Please fill in all enquiry fields' });
    }

    const property = await Property.findById(propertyId).populate('owner', 'fullName email');
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    const enquiry = await Enquiry.create({
      property: property._id,
      owner: property.owner._id,
      visitorName: visitorName.trim(),
      visitorEmail: visitorEmail.toLowerCase().trim(),
      visitorPhone: visitorPhone.trim(),
      message: message.trim()
    });

    // Notify owner asynchronously (non-blocking for user response)
    if (property.owner?.email) {
      sendEnquiryNotificationEmail({
        ownerEmail: property.owner.email,
        ownerName: property.owner.fullName,
        propertyTitle: property.title,
        visitorName: enquiry.visitorName,
        visitorEmail: enquiry.visitorEmail,
        visitorPhone: enquiry.visitorPhone,
        message: enquiry.message
      });
    }

    res.status(201).json({
      success: true,
      message: 'Enquiry sent successfully! The property owner will contact you soon.',
      enquiry
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all enquiries for the logged-in owner's properties
// @route   GET /api/enquiries/owner
// @access  Private (Owner)
const getOwnerEnquiries = async (req, res, next) => {
  try {
    const enquiries = await Enquiry.find({ owner: req.owner._id })
      .populate('property', 'title city propertyType monthlyRent images isAvailable')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      enquiries
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update enquiry status (new, read, replied)
// @route   PATCH /api/enquiries/:id/status
// @access  Private (Owner)
const updateEnquiryStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['new', 'read', 'replied'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid enquiry status' });
    }

    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found' });
    }

    if (enquiry.owner.toString() !== req.owner._id.toString() && req.owner.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to update this enquiry' });
    }

    enquiry.status = status;
    await enquiry.save();

    res.status(200).json({
      success: true,
      message: 'Enquiry status updated',
      enquiry
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an enquiry
// @route   DELETE /api/enquiries/:id
// @access  Private (Owner)
const deleteEnquiry = async (req, res, next) => {
  try {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found' });
    }

    if (enquiry.owner.toString() !== req.owner._id.toString() && req.owner.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this enquiry' });
    }

    await enquiry.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Enquiry deleted'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createEnquiry,
  getOwnerEnquiries,
  updateEnquiryStatus,
  deleteEnquiry
};
