const jwt = require('jsonwebtoken');

const generateToken = (ownerId) => {
  return jwt.sign({ ownerId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
};

module.exports = generateToken;
