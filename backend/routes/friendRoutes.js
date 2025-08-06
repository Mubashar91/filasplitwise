const express = require('express');
const router = express.Router();
const {
  createFriend,
  getFriends,
  updateFriend,
  deleteFriend
} = require('../controllers/friendController');

router.post('/', createFriend);
router.get('/:userId', getFriends);
router.put('/:friendId', updateFriend);
router.delete('/:friendId', deleteFriend);

module.exports = router;
