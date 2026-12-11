const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const { v2: cloudinary } = require('cloudinary');

const getUploadsRoot = () => {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'urban-stay-hub-uploads');
  }
  return path.resolve(__dirname, '..', 'uploads');
};

const UPLOADS_ROOT = getUploadsRoot();

const isRemoteDocumentUrl = (ref) =>
  typeof ref === 'string' && (ref.startsWith('https://') || ref.startsWith('http://'));

const getCloudinaryCredentials = () => {
  const cloud_name = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const api_key = (process.env.CLOUDINARY_API_KEY || '').trim();
  const api_secret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloud_name || !api_key || !api_secret) return null;
  return { cloud_name, api_key, api_secret };
};

/**
 * Store an uploaded verification document:
 * - If Cloudinary is configured, uploads securely to `urban-stay-hub/<ownerFolder>/document` and returns its URL.
 * - Otherwise stores inside local private uploads directory (or /tmp on Vercel).
 */
const storeVerificationDocument = async (file, fullName) => {
  if (!file) return null;

  const sanitizedName = (fullName || 'owner').trim().replace(/[^a-zA-Z0-9]/g, '_');
  const uniqueSuffix = new mongoose.Types.ObjectId().toString();
  const folderName = `${sanitizedName}_${uniqueSuffix}`;

  const cloudinaryCreds = getCloudinaryCredentials();
  if (cloudinaryCreds) {
    cloudinary.config(cloudinaryCreds);
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: `urban-stay-hub/${folderName}/document`,
        resource_type: 'auto'
      });
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      return result.secure_url;
    } catch (err) {
      if (fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // ignore cleanup failure
        }
      }
      throw err;
    }
  }

  const ownerDirPath = path.join(UPLOADS_ROOT, folderName);
  const documentDirPath = path.join(ownerDirPath, 'document');
  const imageDirPath = path.join(ownerDirPath, 'image');

  fs.mkdirSync(documentDirPath, { recursive: true });
  fs.mkdirSync(imageDirPath, { recursive: true });

  const ext = path.extname(file.originalname).toLowerCase();
  const newFileName = `verification_document${ext}`;
  const newFilePath = path.join(documentDirPath, newFileName);

  fs.renameSync(file.path, newFilePath);

  return `uploads/${folderName}/document/${newFileName}`;
};

/**
 * Safely resolve a stored local documentReference inside uploads root to prevent path traversal.
 */
const resolveVerificationDocumentPath = (documentReference) => {
  if (!documentReference || isRemoteDocumentUrl(documentReference)) return null;
  const relativeFromUploads = documentReference.replace(/^uploads[\\/]/, '');
  const resolvedPath = path.resolve(UPLOADS_ROOT, relativeFromUploads);

  if (!resolvedPath.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolvedPath)) {
    return null;
  }
  return resolvedPath;
};

/**
 * Delete a previously stored local verification document safely if it exists.
 */
const removeVerificationDocument = (documentReference) => {
  const resolved = resolveVerificationDocumentPath(documentReference);
  if (resolved && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch (err) {
      console.error('Failed to remove old verification document:', err.message);
    }
  }
};

/**
 * Derive a consistent per-owner folder name for separating documents and property images.
 */
const getOwnerFolderName = (owner) => {
  if (owner && owner.documentReference) {
    const localMatch = owner.documentReference.match(/^uploads[\\/]([^\\/]+)[\\/]/);
    if (localMatch && localMatch[1]) {
      return localMatch[1];
    }
    const cloudMatch = owner.documentReference.match(/urban-stay-hub\/([^/]+)\/document\//);
    if (cloudMatch && cloudMatch[1]) {
      return cloudMatch[1];
    }
  }
  const sanitizedName = (owner?.fullName || 'owner').trim().replace(/[^a-zA-Z0-9]/g, '_');
  const idPart = owner?._id ? owner._id.toString() : new mongoose.Types.ObjectId().toString();
  return `${sanitizedName}_${idPart}`;
};

const sendVerificationDocumentResponse = async (res, documentReference, missingMsg) => {
  if (!documentReference) {
    return res.status(404).json({ success: false, message: missingMsg });
  }

  if (isRemoteDocumentUrl(documentReference)) {
    const upstream = await fetch(documentReference);
    if (!upstream.ok) {
      return res.status(404).json({ success: false, message: 'Document file could not be retrieved' });
    }
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    return res.status(200).send(buffer);
  }

  const filePath = resolveVerificationDocumentPath(documentReference);
  if (!filePath) {
    return res.status(404).json({ success: false, message: 'Document file does not exist on server' });
  }

  return res.sendFile(filePath);
};

module.exports = {
  UPLOADS_ROOT,
  isRemoteDocumentUrl,
  storeVerificationDocument,
  resolveVerificationDocumentPath,
  removeVerificationDocument,
  getOwnerFolderName,
  sendVerificationDocumentResponse
};
