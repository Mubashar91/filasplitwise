const express = require('express');
const router = express.Router();
const {
  createExpense,
  getExpensesByGroup,
  getFriendExpensesAndBalance,
  getGroupBalances,
  updateExpense,
  deleteExpense
} = require('../controllers/expenseController');

router.post('/', createExpense);
router.get('/friend/:userId/:friendId', getFriendExpensesAndBalance);
router.get('/group/:groupId/balances', getGroupBalances);
router.put('/:expenseId', (req, res, next) => {
  console.log('🔍 PUT /expenses/:expenseId called with expenseId:', req.params.expenseId);
  next();
}, updateExpense);
router.delete('/:expenseId', (req, res, next) => {
  console.log('🔍 DELETE /expenses/:expenseId called with expenseId:', req.params.expenseId);
  next();
}, deleteExpense);
router.get('/:groupId', getExpensesByGroup);

module.exports = router;
