const Property = require('../models/Property');
const Enquiry = require('../models/Enquiry');
const { getOwnerFolderName } = require('../utils/documentStorage');
const {
  uploadPropertyImages,
  deletePropertyImages,
  cleanupTempFiles
} = require('../services/cloudinaryService');

const parseArrayField = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.map((item) => String(item).trim()).filter(Boolean) : [];
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return [];
};

const parseLocationField = (body) => {
  if (body.location) {
    let loc = body.location;
    if (typeof loc === 'string') {
      try {
        loc = JSON.parse(loc);
      } catch {
        loc = null;
      }
    }
    if (loc && typeof loc === 'object') {
      const lat = loc.lat !== undefined && loc.lat !== '' && loc.lat !== null ? Number(loc.lat) : null;
      const lng = loc.lng !== undefined && loc.lng !== '' && loc.lng !== null ? Number(loc.lng) : null;
      return {
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null
      };
    }
  }

  const lat = body.lat !== undefined && body.lat !== '' && body.lat !== null ? Number(body.lat) : null;
  const lng = body.lng !== undefined && body.lng !== '' && body.lng !== null ? Number(body.lng) : null;
  return {
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null
  };
};

const parseBoolean = (val, fallback = true) => {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  return String(val).toLowerCase() === 'true';
};

// @desc    Get public property listings with search & multi-filter
// @route   GET /api/properties
// @access  Public
const getProperties = async (req, res, next) => {
  try {
    const {
      search,
      location,
      propertyType,
      minRent,
      maxRent,
      facilities,
      available = 'true',
      sort = 'newest',
      page = 1,
      limit = 12
    } = req.query;

    const filter = {};

    // Availability filter (defaults to only available properties for visitors)
    if (available !== 'all') {
      filter.isAvailable = String(available).toLowerCase() !== 'false';
    }

    // Location / keyword search
    const searchTerm = (search || location || '').trim();
    if (searchTerm) {
      const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { city: regex },
        { address: regex },
        { title: regex }
      ];
    }

    // Property type filter
    if (propertyType && propertyType !== 'All') {
      filter.propertyType = propertyType;
    }

    // Monthly rent range filter
    if ((minRent !== undefined && minRent !== '') || (maxRent !== undefined && maxRent !== '')) {
      filter.monthlyRent = {};
      if (minRent !== undefined && minRent !== '') {
        const min = Number(minRent);
        if (!Number.isNaN(min)) filter.monthlyRent.$gte = min;
      }
      if (maxRent !== undefined && maxRent !== '') {
        const max = Number(maxRent);
        if (!Number.isNaN(max)) filter.monthlyRent.$lte = max;
      }
      if (Object.keys(filter.monthlyRent).length === 0) {
        delete filter.monthlyRent;
      }
    }

    // Facilities filter (must match all selected facilities)
    const facilityList = parseArrayField(facilities);
    if (facilityList.length > 0) {
      filter.facilities = { $all: facilityList };
    }

    // Sorting
    let sortOption = { createdAt: -1 };
    if (sort === 'rent_asc') sortOption = { monthlyRent: 1, createdAt: -1 };
    if (sort === 'rent_desc') sortOption = { monthlyRent: -1, createdAt: -1 };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [properties, total] = await Promise.all([
      Property.find(filter)
        .populate('owner', 'fullName isVerified verificationStatus')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum),
      Property.countDocuments(filter)
    ]);

    res.status(200).json({
      success: true,
      properties,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all properties owned by the authenticated owner
// @route   GET /api/properties/mine
// @access  Private (Owner)
const getMyProperties = async (req, res, next) => {
  try {
    const properties = await Property.find({ owner: req.owner._id }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      properties
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single property details
// @route   GET /api/properties/:id
// @access  Public
const getPropertyById = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id)
      .populate('owner', 'fullName email phone isVerified verificationStatus');

    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    res.status(200).json({
      success: true,
      property
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new property listing
// @route   POST /api/properties
// @access  Private (Owner)
const createProperty = async (req, res, next) => {
  let uploadedImages = [];
  try {
    const {
      title,
      propertyType,
      description,
      monthlyRent,
      city,
      address,
      rooms,
      bathrooms,
      areaSqFt,
      furnishing,
      preferredTenant,
      facilities,
      isAvailable
    } = req.body;

    if (!title || !propertyType || !description || monthlyRent === undefined || monthlyRent === '' || !city || !address) {
      cleanupTempFiles(req.files);
      return res.status(400).json({ success: false, message: 'Please fill in all required property fields' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'Please upload at least one property image' });
    }

    const parsedRent = Number(monthlyRent);
    if (Number.isNaN(parsedRent) || parsedRent < 0) {
      cleanupTempFiles(req.files);
      return res.status(400).json({ success: false, message: 'Please provide a valid monthly rent amount' });
    }

    const ownerFolder = getOwnerFolderName(req.owner);
    uploadedImages = await uploadPropertyImages(req.files, ownerFolder);

    const property = await Property.create({
      owner: req.owner._id,
      title: title.trim(),
      propertyType,
      description: description.trim(),
      monthlyRent: parsedRent,
      city: city.trim(),
      address: address.trim(),
      location: parseLocationField(req.body),
      rooms: Math.max(1, Number(rooms) || 1),
      bathrooms: bathrooms !== undefined && bathrooms !== '' && !Number.isNaN(Number(bathrooms))
        ? Math.max(0, Number(bathrooms))
        : 1,
      areaSqFt: areaSqFt ? Number(areaSqFt) : null,
      furnishing: furnishing || 'Unfurnished',
      preferredTenant: preferredTenant || 'Any',
      facilities: parseArrayField(facilities),
      isAvailable: parseBoolean(isAvailable, true),
      images: uploadedImages
    });

    res.status(201).json({
      success: true,
      message: 'Property listed successfully',
      property
    });
  } catch (error) {
    cleanupTempFiles(req.files);
    if (uploadedImages.length > 0) {
      await deletePropertyImages(uploadedImages);
    }
    next(error);
  }
};

// @desc    Update an existing property
// @route   PUT /api/properties/:id
// @access  Private (Owner)
const updateProperty = async (req, res, next) => {
  let newlyUploaded = [];
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      cleanupTempFiles(req.files);
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    if (property.owner.toString() !== req.owner._id.toString() && req.owner.role !== 'admin') {
      cleanupTempFiles(req.files);
      return res.status(403).json({ success: false, message: 'You are not authorized to edit this property' });
    }

    const {
      title,
      propertyType,
      description,
      monthlyRent,
      city,
      address,
      rooms,
      bathrooms,
      areaSqFt,
      furnishing,
      preferredTenant,
      facilities,
      isAvailable,
      removedImages
    } = req.body;

    const removeIds = parseArrayField(removedImages);
    const remainingImages = property.images.filter(
      (img) => !removeIds.includes(img._id.toString()) && !removeIds.includes(img.url)
    );
    const imagesToDelete = property.images.filter(
      (img) => removeIds.includes(img._id.toString()) || removeIds.includes(img.url)
    );

    if (req.files && req.files.length > 0) {
      if (remainingImages.length + req.files.length > 8) {
        cleanupTempFiles(req.files);
        return res.status(400).json({ success: false, message: 'A property can have at most 8 images' });
      }
      const ownerFolder = getOwnerFolderName(req.owner);
      newlyUploaded = await uploadPropertyImages(req.files, ownerFolder);
    }

    const finalImages = [...remainingImages, ...newlyUploaded];
    if (finalImages.length === 0) {
      if (newlyUploaded.length > 0) await deletePropertyImages(newlyUploaded);
      return res.status(400).json({ success: false, message: 'Property must have at least one image' });
    }

    if (title !== undefined) property.title = title.trim();
    if (propertyType !== undefined) property.propertyType = propertyType;
    if (description !== undefined) property.description = description.trim();
    if (monthlyRent !== undefined && monthlyRent !== '') {
      const parsedRent = Number(monthlyRent);
      if (Number.isNaN(parsedRent) || parsedRent < 0) {
        if (newlyUploaded.length > 0) await deletePropertyImages(newlyUploaded);
        return res.status(400).json({ success: false, message: 'Monthly rent must be a valid non-negative number' });
      }
      property.monthlyRent = parsedRent;
    }
    if (city !== undefined) property.city = city.trim();
    if (address !== undefined) property.address = address.trim();
    if (req.body.location !== undefined || req.body.lat !== undefined || req.body.lng !== undefined) {
      property.location = parseLocationField(req.body);
    }
    if (rooms !== undefined && rooms !== '') property.rooms = Math.max(1, Number(rooms) || 1);
    if (bathrooms !== undefined && bathrooms !== '') property.bathrooms = Math.max(0, Number(bathrooms) || 0);
    if (areaSqFt !== undefined) property.areaSqFt = areaSqFt ? Number(areaSqFt) : null;
    if (furnishing !== undefined) property.furnishing = furnishing;
    if (preferredTenant !== undefined) property.preferredTenant = preferredTenant;
    if (facilities !== undefined) property.facilities = parseArrayField(facilities);
    if (isAvailable !== undefined) property.isAvailable = parseBoolean(isAvailable, property.isAvailable);

    property.images = finalImages;
    await property.save();

    if (imagesToDelete.length > 0) {
      await deletePropertyImages(imagesToDelete);
    }

    res.status(200).json({
      success: true,
      message: 'Property updated successfully',
      property
    });
  } catch (error) {
    cleanupTempFiles(req.files);
    if (newlyUploaded.length > 0) {
      await deletePropertyImages(newlyUploaded);
    }
    next(error);
  }
};

// @desc    Toggle or set property availability
// @route   PATCH /api/properties/:id/availability
// @access  Private (Owner)
const toggleAvailability = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    if (property.owner.toString() !== req.owner._id.toString() && req.owner.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You are not authorized to update this property' });
    }

    property.isAvailable = req.body.isAvailable !== undefined
      ? parseBoolean(req.body.isAvailable, property.isAvailable)
      : !property.isAvailable;

    await property.save();

    res.status(200).json({
      success: true,
      message: `Property marked as ${property.isAvailable ? 'Available' : 'Unavailable'}`,
      property
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a property
// @route   DELETE /api/properties/:id
// @access  Private (Owner)
const deleteProperty = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    if (property.owner.toString() !== req.owner._id.toString() && req.owner.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You are not authorized to delete this property' });
    }

    await deletePropertyImages(property.images);
    await Enquiry.deleteMany({ property: property._id });
    await property.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Property deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Report a suspicious property listing
// @route   POST /api/properties/:id/report
// @access  Public
const reportProperty = async (req, res, next) => {
  try {
    const { reporterName, reporterEmail, reason } = req.body;

    if (!reporterName || !reporterEmail || !reason) {
      return res.status(400).json({ success: false, message: 'Please provide your name, email, and reason for reporting' });
    }

    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    property.reports.push({
      reporterName: reporterName.trim(),
      reporterEmail: reporterEmail.toLowerCase().trim(),
      reason: reason.trim()
    });
    property.isFlagged = true;
    await property.save();

    res.status(201).json({
      success: true,
      message: 'Report submitted. Our admin team will review this listing.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProperties,
  getMyProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  toggleAvailability,
  deleteProperty,
  reportProperty
};
