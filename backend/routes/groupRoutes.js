const express = require('express');
const router = express.Router();
const {
  createGroup,
  getUserGroups,
  addUserToGroup,
  removeUserFromGroup,
  deleteGroup,
  getGroupById,
  getGroupMembers,
  migrateMemberMeta,
  printUnknownGroupMembers
} = require('../controllers/groupController');

// POST /api/groups
router.post('/', createGroup);

// POST /api/groups/migrate-member-meta
router.post('/migrate-member-meta', migrateMemberMeta);

// POST /api/groups/print-unknown-members
router.post('/print-unknown-members', printUnknownGroupMembers);

// GET /api/groups/group/:groupId/members
router.get('/group/:groupId/members', getGroupMembers);

// GET /api/groups/group/:groupId
router.get('/group/:groupId', getGroupById);

// GET /api/groups/:userId
router.get('/:userId', getUserGroups);

// PUT /api/groups/:groupId/add
router.put('/:groupId/add', addUserToGroup);

// PUT /api/groups/:groupId/remove
router.put('/:groupId/remove', removeUserFromGroup);

// DELETE /api/groups/:groupId
router.delete('/:groupId', deleteGroup);

module.exports = router;
