const express = require('express');
const router = express.Router();
const { getUserActivity, getGroupActivity } = require('../controllers/activityController');
const userController = require('../controllers/userController');

router.get('/:userId', getUserActivity);
router.get('/group/:groupId', getGroupActivity);
router.post('/logout', userController.logout);

module.exports = router; 