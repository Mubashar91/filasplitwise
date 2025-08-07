const express = require('express');
const { register, login, logout, refreshToken } = require('../controllers/userController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/refresh-token', refreshToken); // Add refresh token endpoint
router.post('/logout', logout);  // Optional for client compatibility

module.exports = router;
