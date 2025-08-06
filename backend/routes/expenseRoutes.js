const express = require('express');
const router = express.Router();
const {
  createExpense,
  getExpensesByGroup,
  getFriendExpensesAndBalance,
  getGroupBalances
} = require('../controllers/expenseController');

router.post('/', createExpense);
router.get('/:groupId', getExpensesByGroup);
router.get('/friend/:userId/:friendId', getFriendExpensesAndBalance);
router.get('/group/:groupId/balances', getGroupBalances);

module.exports = router;
