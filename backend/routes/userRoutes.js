const express = require('express');
const { register, login, logout } = require('../controllers/userController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);  // Optional for client compatibility

module.exports = router;
