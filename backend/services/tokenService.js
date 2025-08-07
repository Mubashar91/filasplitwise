const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_SECRET = 'your_access_secret'; // Use process.env in production
const REFRESH_TOKEN_SECRET = 'your_refresh_secret';

function generateAccessToken(user) {
  return jwt.sign({ id: user._id }, ACCESS_TOKEN_SECRET, { expiresIn: '15m' });
}

function generateRefreshToken(user) {
  return jwt.sign({ id: user._id }, REFRESH_TOKEN_SECRET, { expiresIn: '7d' });
}

module.exports = { generateAccessToken, generateRefreshToken };