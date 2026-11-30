const jwt = require('jsonwebtoken');
const Owner = require('../models/Owner');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      req.owner = await Owner.findById(decoded.ownerId).select('-password');

      if (!req.owner) {
        return res.status(401).json({ success: false, message: 'Not authorized, owner not found' });
      }

      return next();
    } catch (error) {
      console.error('JWT Verification Error:', error.message);
      return res.status(401).json({ success: false, message: 'Not authorized, invalid or expired token' });
    }
  }

  return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
};

const adminOnly = (req, res, next) => {
  if (!req.owner || req.owner.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Access denied: Administrator privileges required' });
  }
  return next();
};

module.exports = { protect, adminOnly };
