const fs = require('fs');
const path = require('path');
const { v2: cloudinary } = require('cloudinary');

const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

const getCloudinaryCredentials = () => {
  const cloud_name = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const api_key = (process.env.CLOUDINARY_API_KEY || '').trim();
  const api_secret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloud_name || !api_key || !api_secret) return null;
  return { cloud_name, api_key, api_secret };
};

const isCloudinaryConfigured = () => Boolean(getCloudinaryCredentials());

const ensureCloudinaryConfigured = () => {
  const creds = getCloudinaryCredentials();
  if (!creds) return false;
  cloudinary.config(creds);
  return true;
};

const cleanupTempFiles = (files = []) => {
  for (const file of files) {
    if (file && file.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch (err) {
        console.error('Failed to remove temp file:', err.message);
      }
    }
  }
};

/**
 * Upload property images into an owner-specific `image` folder:
 * - Cloudinary: `urban-stay-hub/<ownerFolder>/image`
 * - Local fallback: `backend/uploads/<ownerFolder>/image/`
 */
const uploadPropertyImages = async (files = [], ownerFolder = 'shared') => {
  if (!files || files.length === 0) return [];

  const safeFolder = path.basename(String(ownerFolder || 'shared').trim()) || 'shared';
  const uploaded = [];
  const useCloudinary = ensureCloudinaryConfigured();

  try {
    for (const file of files) {
      if (useCloudinary) {
        const result = await cloudinary.uploader.upload(file.path, {
          folder: `urban-stay-hub/${safeFolder}/image`,
          resource_type: 'image',
          transformation: [{ width: 1600, height: 1200, crop: 'limit', quality: 'auto' }]
        });
        uploaded.push({
          url: result.secure_url,
          publicId: result.public_id
        });
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      } else {
        const ownerImageDir = path.join(UPLOADS_ROOT, safeFolder, 'image');
        if (!fs.existsSync(ownerImageDir)) {
          fs.mkdirSync(ownerImageDir, { recursive: true });
        }
        const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
        const fileName = `prop-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
        const destPath = path.join(ownerImageDir, fileName);
        fs.renameSync(file.path, destPath);
        uploaded.push({
          url: `/uploads/${safeFolder}/image/${fileName}`,
          publicId: `local:${safeFolder}/image/${fileName}`
        });
      }
    }
    return uploaded;
  } catch (error) {
    await deletePropertyImages(uploaded);
    cleanupTempFiles(files);
    throw error;
  }
};

const deletePropertyImage = async (image) => {
  if (!image || !image.publicId) return;

  if (image.publicId.startsWith('local:')) {
    const relativePath = image.publicId.replace(/^local:/, '');
    const resolvedPath = path.resolve(UPLOADS_ROOT, relativePath);
    if (resolvedPath.startsWith(UPLOADS_ROOT + path.sep) && fs.existsSync(resolvedPath)) {
      try {
        fs.unlinkSync(resolvedPath);
      } catch (err) {
        console.error('Error deleting local image:', err.message);
      }
    }
    return;
  }

  if (ensureCloudinaryConfigured()) {
    try {
      await cloudinary.uploader.destroy(image.publicId, { resource_type: 'image' });
    } catch (err) {
      console.error('Error deleting Cloudinary image:', err.message);
    }
  }
};

const deletePropertyImages = async (images = []) => {
  if (!Array.isArray(images)) return;
  await Promise.all(images.map((img) => deletePropertyImage(img)));
};

module.exports = {
  isCloudinaryConfigured,
  uploadPropertyImages,
  deletePropertyImage,
  deletePropertyImages,
  cleanupTempFiles
};
