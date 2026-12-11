const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Resolve a writable temp directory lazily (Vercel serverless only allows writes under /tmp)
const getTempDir = () => {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'urban-stay-hub', 'temp');
  }
  return path.join(__dirname, '..', 'uploads', 'temp');
};

const ensureWritableTempDir = () => {
  const preferred = getTempDir();
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'urban-stay-hub', 'temp');
    if (!fs.existsSync(fallback)) {
      fs.mkdirSync(fallback, { recursive: true });
    }
    return fallback;
  }
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    try {
      const dir = ensureWritableTempDir();
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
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
