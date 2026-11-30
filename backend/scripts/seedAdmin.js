require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Owner = require('../models/Owner');

const ensureAdminFromEnv = async () => {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) return null;

  const normalizedEmail = email.toLowerCase().trim();
  const existing = await Owner.findOne({ email: normalizedEmail });

  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      existing.isVerified = true;
      existing.verificationStatus = 'approved';
      await existing.save();
    }
    return existing;
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const admin = await Owner.create({
    fullName: process.env.ADMIN_FULL_NAME || 'Platform Administrator',
    email: normalizedEmail,
    phone: process.env.ADMIN_PHONE || '+977 9800000000',
    password: hashedPassword,
    isVerified: true,
    role: 'admin',
    verificationStatus: 'approved'
  });

  console.log(`🛡️ Admin account ready: ${normalizedEmail}`);
  return admin;
};

if (require.main === module) {
  (async () => {
    try {
      if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI is required');
      }
      await mongoose.connect(process.env.MONGODB_URI);
      const admin = await ensureAdminFromEnv();
      if (!admin) {
        console.log('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env to seed an admin account.');
      }
      process.exit(0);
    } catch (err) {
      console.error('Admin seed failed:', err.message);
      process.exit(1);
    }
  })();
}

module.exports = { ensureAdminFromEnv };
