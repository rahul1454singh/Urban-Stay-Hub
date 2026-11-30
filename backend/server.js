require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { errorHandler } = require('./middlewares/errorHandler');
const { ensureAdminFromEnv } = require('./scripts/seedAdmin');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to Database and seed admin if env vars are provided
connectDB().then(() => {
  if (require('mongoose').connection.readyState === 1) {
    ensureAdminFromEnv().catch((err) => console.error('Admin bootstrap error:', err.message));
  }
});

// Middleware
const corsOptions = process.env.CORS_ORIGIN
  ? { origin: process.env.CORS_ORIGIN.split(',').map((o) => o.trim()), credentials: true }
  : {};
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve ONLY property images (never expose private owner verification documents)
app.use('/uploads/properties', express.static(path.join(__dirname, 'uploads', 'properties')));
app.get('/uploads/:ownerFolder/image/:fileName', (req, res) => {
  const safeFolder = path.basename(req.params.ownerFolder);
  const safeFile = path.basename(req.params.fileName);
  const uploadsRoot = path.resolve(__dirname, 'uploads');
  const imagePath = path.resolve(uploadsRoot, safeFolder, 'image', safeFile);

  if (!imagePath.startsWith(uploadsRoot + path.sep)) {
    return res.status(400).json({ success: false, message: 'Invalid image path' });
  }
  return res.sendFile(imagePath, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ success: false, message: 'Image not found' });
    }
  });
});

// API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/properties', require('./routes/propertyRoutes'));
app.use('/api/enquiries', require('./routes/enquiryRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Urban Stay Hub API is running'
  });
});

// Centralized Error Handling Middleware
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

module.exports = app;
