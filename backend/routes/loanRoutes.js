// routes/loanRoutes.js
const express = require('express');
const router = express.Router();
const loanController = require('../controllers/loanController');

router.post('/give', loanController.giveLoan);
router.get('/user/:userId', loanController.getLoansByUser);
router.patch('/:loanId/paid', loanController.markAsPaid);
router.get('/between/:userId/:friendId', loanController.getLoansWithFriend);

module.exports = router;
