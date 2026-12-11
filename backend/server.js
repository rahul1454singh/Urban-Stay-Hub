require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { errorHandler } = require('./middlewares/errorHandler');
const { ensureAdminFromEnv } = require('./scripts/seedAdmin');
const { UPLOADS_ROOT } = require('./utils/documentStorage');

const app = express();
const PORT = process.env.PORT || 5000;

// CORS configuration supporting configured Vercel frontend domain(s) and local dev
const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000'
];

const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const corsOptions = configuredOrigins.length > 0
  ? {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (
          configuredOrigins.includes('*') ||
          configuredOrigins.includes(normalized) ||
          DEFAULT_DEV_ORIGINS.includes(normalized)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true
    }
  : { origin: true, credentials: true };

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Root & Health Check Endpoints (respond immediately without requiring DB)
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    message: 'Urban Stay Hub API is running'
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    message: 'Urban Stay Hub API is running'
  });
});

// Serve ONLY property images (never expose private owner verification documents)
app.use('/uploads/properties', express.static(path.join(UPLOADS_ROOT, 'properties')));
app.get('/uploads/:ownerFolder/image/:fileName', (req, res) => {
  const safeFolder = path.basename(req.params.ownerFolder);
  const safeFile = path.basename(req.params.fileName);
  const resolvedRoot = path.resolve(UPLOADS_ROOT);
  const imagePath = path.resolve(resolvedRoot, safeFolder, 'image', safeFile);

  if (!imagePath.startsWith(resolvedRoot + path.sep)) {
    return res.status(400).json({ success: false, message: 'Invalid image path' });
  }
  return res.sendFile(imagePath, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ success: false, message: 'Image not found' });
    }
  });
});

// Ensure cached MongoDB connection is ready before handling database-backed API routes
let adminSeeded = false;
const ensureDbReady = async (req, res, next) => {
  try {
    const conn = await connectDB();
    if (!conn || mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database connection is unavailable. Please verify MONGODB_URI.'
      });
    }
    if (!adminSeeded) {
      adminSeeded = true;
      try {
        await ensureAdminFromEnv();
      } catch (err) {
        adminSeeded = false;
        console.error('Admin bootstrap error:', err.message);
      }
    }
    return next();
  } catch (err) {
    return next(err);
  }
};

// API Routes
app.use('/api/auth', ensureDbReady, require('./routes/authRoutes'));
app.use('/api/properties', ensureDbReady, require('./routes/propertyRoutes'));
app.use('/api/enquiries', ensureDbReady, require('./routes/enquiryRoutes'));
app.use('/api/admin', ensureDbReady, require('./routes/adminRoutes'));

// Centralized Error Handling Middleware
app.use(errorHandler);

if (require.main === module && process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  connectDB().then(async () => {
    if (mongoose.connection.readyState === 1) {
      await ensureAdminFromEnv().catch((err) => console.error('Admin bootstrap error:', err.message));
      adminSeeded = true;
    }
  });
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

module.exports = app;
