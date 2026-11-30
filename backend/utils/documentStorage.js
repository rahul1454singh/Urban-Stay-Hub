const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

/**
 * Move an uploaded verification document from temp storage into a private owner directory.
 * Returns the relative path stored on Owner.documentReference.
 */
const storeVerificationDocument = (file, fullName) => {
  if (!file) return null;

  const sanitizedName = (fullName || 'owner').trim().replace(/[^a-zA-Z0-9]/g, '_');
  const uniqueSuffix = new mongoose.Types.ObjectId().toString();
  const folderName = `${sanitizedName}_${uniqueSuffix}`;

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
 * Safely resolve a stored documentReference inside backend/uploads to prevent path traversal.
 */
const resolveVerificationDocumentPath = (documentReference) => {
  if (!documentReference) return null;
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
 * Delete a previously stored verification document safely if it exists.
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
 * Uses the existing folder from documentReference if present, otherwise <sanitizedName>_<ownerId>.
 */
const getOwnerFolderName = (owner) => {
  if (owner && owner.documentReference) {
    const match = owner.documentReference.match(/^uploads[\\/]([^\\/]+)[\\/]/);
    if (match && match[1]) {
      return match[1];
    }
  }
  const sanitizedName = (owner?.fullName || 'owner').trim().replace(/[^a-zA-Z0-9]/g, '_');
  const idPart = owner?._id ? owner._id.toString() : new mongoose.Types.ObjectId().toString();
  return `${sanitizedName}_${idPart}`;
};

module.exports = {
  storeVerificationDocument,
  resolveVerificationDocumentPath,
  removeVerificationDocument,
  getOwnerFolderName
};
