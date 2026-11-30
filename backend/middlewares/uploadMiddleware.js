const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure temp directory exists
const tempDir = path.join(__dirname, '..', 'uploads', 'temp');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, tempDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname).toLowerCase());
  }
});

const documentFileFilter = (req, file, cb) => {
  const allowedExt = /\.(jpeg|jpg|png|pdf)$/i;
  const allowedMime = /^(image\/(jpeg|jpg|png)|application\/pdf)$/i;

  if (allowedExt.test(path.extname(file.originalname)) && allowedMime.test(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error('Only PDF, JPG, JPEG, and PNG files are allowed for verification documents.'));
};

const imageFileFilter = (req, file, cb) => {
  const allowedExt = /\.(jpeg|jpg|png|webp)$/i;
  const allowedMime = /^image\/(jpeg|jpg|png|webp)$/i;

  if (allowedExt.test(path.extname(file.originalname)) && allowedMime.test(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error('Only JPG, JPEG, PNG, and WEBP image files are allowed.'));
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: documentFileFilter
});

const uploadPropertyImages = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 8 }, // 5MB per image, max 8 images
  fileFilter: imageFileFilter
});

upload.uploadPropertyImages = uploadPropertyImages;

module.exports = upload;
