const Owner = require('../models/Owner');
const Property = require('../models/Property');
const Enquiry = require('../models/Enquiry');
const { resolveVerificationDocumentPath } = require('../utils/documentStorage');
const { deletePropertyImages } = require('../services/cloudinaryService');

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
      totalEnquiries
    ] = await Promise.all([
      Owner.countDocuments({ role: 'owner' }),
      Owner.countDocuments({ role: 'owner', verificationStatus: 'pending' }),
      Owner.countDocuments({ role: 'owner', verificationStatus: 'approved' }),
      Owner.countDocuments({ role: 'owner', verificationStatus: 'rejected' }),
      Property.countDocuments(),
      Property.countDocuments({ isAvailable: true }),
      Property.countDocuments({ isFlagged: true }),
      Enquiry.countDocuments()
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
        totalEnquiries
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List registered owners (excluding passwords & raw document paths)
// @route   GET /api/admin/owners
// @access  Private (Admin)
const getAllOwners = async (req, res, next) => {
  try {
    const { verificationStatus } = req.query;
    const filter = { role: 'owner' };
    if (verificationStatus && ['pending', 'approved', 'rejected'].includes(verificationStatus)) {
      filter.verificationStatus = verificationStatus;
    }

    const owners = await Owner.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    const propertyCounts = await Property.aggregate([
      { $group: { _id: '$owner', count: { $sum: 1 } } }
    ]);
    const countMap = new Map(propertyCounts.map((item) => [item._id.toString(), item.count]));

    const formattedOwners = owners.map((owner) => ({
      id: owner._id,
      fullName: owner.fullName,
      email: owner.email,
      phone: owner.phone,
      isVerified: owner.isVerified,
      verificationStatus: owner.verificationStatus,
      verificationNote: owner.verificationNote || '',
      hasDocument: Boolean(owner.documentReference),
      propertyCount: countMap.get(owner._id.toString()) || 0,
      createdAt: owner.createdAt
    }));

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

module.exports = {
  getPlatformStats,
  getAllOwners,
  getOwnerDocument,
  updateOwnerVerification,
  getReportedProperties,
  handleReportedProperty
};
