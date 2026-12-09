const Owner = require('../models/Owner');
const Property = require('../models/Property');
const Enquiry = require('../models/Enquiry');
const AdminMessage = require('../models/AdminMessage');
const { resolveVerificationDocumentPath } = require('../utils/documentStorage');
const { deletePropertyImages } = require('../services/cloudinaryService');
const { sendAdminSupportEmail, sendAdminReplyEmail } = require('../services/emailService');

const NON_ADMIN_FILTER = { role: { $ne: 'admin' } };

// @desc    Get platform statistics for admin dashboard
// @route   GET /api/admin/stats
// @access  Private (Admin)
const getPlatformStats = async (req, res, next) => {
  try {
    const [
      totalOwners,
      pendingVerifications,
      approvedOwners,
      rejectedOwners,
      totalProperties,
      availableProperties,
      flaggedProperties,
      totalEnquiries,
      totalAdminMessages,
      unreadAdminMessages
    ] = await Promise.all([
      Owner.countDocuments(NON_ADMIN_FILTER),
      Owner.countDocuments({
        ...NON_ADMIN_FILTER,
        $or: [{ verificationStatus: 'pending' }, { verificationStatus: { $exists: false } }]
      }),
      Owner.countDocuments({ ...NON_ADMIN_FILTER, verificationStatus: 'approved' }),
      Owner.countDocuments({ ...NON_ADMIN_FILTER, verificationStatus: 'rejected' }),
      Property.countDocuments(),
      Property.countDocuments({ isAvailable: true }),
      Property.countDocuments({ isFlagged: true }),
      Enquiry.countDocuments(),
      AdminMessage.countDocuments(),
      AdminMessage.countDocuments({ status: 'new' })
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalOwners,
        pendingVerifications,
        approvedOwners,
        rejectedOwners,
        totalProperties,
        availableProperties,
        flaggedProperties,
        totalEnquiries,
        totalAdminMessages,
        unreadAdminMessages
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List registered owners (with their listed properties & facilities)
// @route   GET /api/admin/owners
// @access  Private (Admin)
const getAllOwners = async (req, res, next) => {
  try {
    const { verificationStatus } = req.query;
    const filter = { ...NON_ADMIN_FILTER };
    if (verificationStatus === 'pending') {
      filter.$or = [{ verificationStatus: 'pending' }, { verificationStatus: { $exists: false } }];
    } else if (verificationStatus && ['approved', 'rejected'].includes(verificationStatus)) {
      filter.verificationStatus = verificationStatus;
    }

    const [owners, allProperties] = await Promise.all([
      Owner.find(filter).select('-password').sort({ createdAt: -1 }),
      Property.find({}).sort({ createdAt: -1 })
    ]);

    const propertiesByOwner = new Map();
    for (const prop of allProperties) {
      const ownerId = prop.owner.toString();
      if (!propertiesByOwner.has(ownerId)) {
        propertiesByOwner.set(ownerId, []);
      }
      propertiesByOwner.get(ownerId).push({
        id: prop._id,
        title: prop.title,
        propertyType: prop.propertyType,
        description: prop.description,
        monthlyRent: prop.monthlyRent,
        city: prop.city,
        address: prop.address,
        location: prop.location,
        rooms: prop.rooms,
        bathrooms: prop.bathrooms,
        areaSqFt: prop.areaSqFt,
        furnishing: prop.furnishing,
        preferredTenant: prop.preferredTenant,
        facilities: prop.facilities || [],
        isAvailable: prop.isAvailable,
        isFlagged: prop.isFlagged,
        images: prop.images || [],
        createdAt: prop.createdAt
      });
    }

    const formattedOwners = owners.map((owner) => {
      const ownerProps = propertiesByOwner.get(owner._id.toString()) || [];
      return {
        id: owner._id,
        fullName: owner.fullName,
        email: owner.email,
        phone: owner.phone,
        isVerified: Boolean(owner.isVerified),
        verificationStatus: owner.verificationStatus || 'pending',
        verificationNote: owner.verificationNote || '',
        hasDocument: Boolean(owner.documentReference),
        propertyCount: ownerProps.length,
        properties: ownerProps,
        createdAt: owner.createdAt
      };
    });

    res.status(200).json({
      success: true,
      owners: formattedOwners
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Securely stream an owner's verification document to admin
// @route   GET /api/admin/owners/:id/document
// @access  Private (Admin)
const getOwnerDocument = async (req, res, next) => {
  try {
    const owner = await Owner.findById(req.params.id);
    if (!owner || !owner.documentReference) {
      return res.status(404).json({ success: false, message: 'No verification document found for this owner' });
    }

    const filePath = resolveVerificationDocumentPath(owner.documentReference);
    if (!filePath) {
      return res.status(404).json({ success: false, message: 'Document file does not exist on server' });
    }

    return res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or reject an owner's verification
// @route   PATCH /api/admin/owners/:id/verification
// @access  Private (Admin)
const updateOwnerVerification = async (req, res, next) => {
  try {
    const { status, note } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid verification status' });
    }

    const owner = await Owner.findById(req.params.id).select('-password');
    if (!owner || owner.role === 'admin') {
      return res.status(404).json({ success: false, message: 'Owner not found' });
    }

    owner.verificationStatus = status;
    owner.verificationNote = note ? String(note).trim() : '';
    await owner.save();

    res.status(200).json({
      success: true,
      message: `Owner verification marked as ${status}`,
      owner: {
        id: owner._id,
        fullName: owner.fullName,
        email: owner.email,
        phone: owner.phone,
        isVerified: owner.isVerified,
        verificationStatus: owner.verificationStatus,
        verificationNote: owner.verificationNote,
        hasDocument: Boolean(owner.documentReference),
        createdAt: owner.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all reported/flagged properties
// @route   GET /api/admin/reports
// @access  Private (Admin)
const getReportedProperties = async (req, res, next) => {
  try {
    const properties = await Property.find({
      $or: [{ isFlagged: true }, { 'reports.0': { $exists: true } }]
    })
      .populate('owner', 'fullName email phone verificationStatus')
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      properties
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resolve report on a property (dismiss, unpublish, or delete)
// @route   PATCH /api/admin/reports/:propertyId
// @access  Private (Admin)
const handleReportedProperty = async (req, res, next) => {
  try {
    const { action } = req.body; // 'dismiss' | 'unpublish' | 'delete'
    if (!['dismiss', 'unpublish', 'delete'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid moderation action' });
    }

    const property = await Property.findById(req.params.propertyId);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    if (action === 'delete') {
      await deletePropertyImages(property.images);
      await Enquiry.deleteMany({ property: property._id });
      await property.deleteOne();
      return res.status(200).json({ success: true, message: 'Reported property permanently deleted' });
    }

    if (action === 'unpublish') {
      property.isAvailable = false;
      property.isFlagged = false;
      property.reports.forEach((r) => {
        if (r.status === 'pending') r.status = 'reviewed';
      });
      await property.save();
      return res.status(200).json({ success: true, message: 'Property unpublished and reports marked as reviewed', property });
    }

    // Dismiss
    property.isFlagged = false;
    property.reports.forEach((r) => {
      if (r.status === 'pending') r.status = 'dismissed';
    });
    await property.save();

    res.status(200).json({
      success: true,
      message: 'Reports dismissed',
      property
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit a visitor support / scam report message to admin
// @route   POST /api/admin/messages
// @access  Public
const createAdminMessage = async (req, res, next) => {
  try {
    const { senderName, senderEmail, senderPhone, subject, message } = req.body;

    if (!senderName || !senderEmail || !message) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your name, email, and message'
      });
    }

    const adminMessage = await AdminMessage.create({
      senderName: senderName.trim(),
      senderEmail: senderEmail.toLowerCase().trim(),
      senderPhone: senderPhone ? String(senderPhone).trim() : '',
      subject: subject ? String(subject).trim() : 'Support / Scam Report',
      message: message.trim()
    });

    // Notify admin email asynchronously (non-blocking)
    sendAdminSupportEmail({
      senderName: adminMessage.senderName,
      senderEmail: adminMessage.senderEmail,
      senderPhone: adminMessage.senderPhone,
      subject: adminMessage.subject,
      message: adminMessage.message
    });

    res.status(201).json({
      success: true,
      message: 'Your message has been sent to the Admin team.',
      adminMessage
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all visitor support / scam messages for admin
// @route   GET /api/admin/messages
// @access  Private (Admin)
const getAdminMessages = async (req, res, next) => {
  try {
    const messages = await AdminMessage.find({}).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      messages
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update message status or reply to a visitor message
// @route   PATCH /api/admin/messages/:id
// @access  Private (Admin)
const updateAdminMessage = async (req, res, next) => {
  try {
    const { status, adminReply } = req.body;
    const msg = await AdminMessage.findById(req.params.id);

    if (!msg) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    if (status !== undefined) {
      if (!['new', 'read', 'resolved'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid message status' });
      }
      msg.status = status;
    }

    let replySent = false;
    if (adminReply !== undefined && String(adminReply).trim()) {
      msg.adminReply = String(adminReply).trim();
      if (status === undefined) {
        msg.status = 'resolved';
      }
      replySent = true;
    }

    await msg.save();

    if (replySent) {
      sendAdminReplyEmail({
        to: msg.senderEmail,
        senderName: msg.senderName,
        originalMessage: msg.message,
        reply: msg.adminReply
      });
    }

    res.status(200).json({
      success: true,
      message: replySent ? 'Reply sent and saved' : 'Message status updated',
      adminMessage: msg
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an admin message
// @route   DELETE /api/admin/messages/:id
// @access  Private (Admin)
const deleteAdminMessage = async (req, res, next) => {
  try {
    const msg = await AdminMessage.findById(req.params.id);
    if (!msg) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    await msg.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Message deleted'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
