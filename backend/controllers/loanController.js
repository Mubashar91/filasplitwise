// controllers/loanController.js
const Loan = require('../models/Loan');

exports.giveLoan = async (req, res) => {
    try {
        const { lenderId, borrowerType, borrowerId, amount, description } = req.body;

        const loan = new Loan({
            lenderId,
            borrowerType,
            borrowerId,
            amount,
            description
        });

        await loan.save();
        res.status(201).json({ message: 'Loan recorded successfully', loan });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getLoansByUser = async (req, res) => {
    try {
        const { userId } = req.params;

        const loansGiven = await Loan.find({ lenderId: userId });
        const loansReceived = await Loan.find({ borrowerId: userId, borrowerType: 'friend' });

        res.json({ loansGiven, loansReceived });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.markAsPaid = async (req, res) => {
    try {
        const { loanId } = req.params;

        const loan = await Loan.findByIdAndUpdate(loanId, { status: 'paid' }, { new: true });

        res.json({ message: 'Loan marked as paid', loan });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Fetch loans between a user and a specific friend (both directions)
exports.getLoansWithFriend = async (req, res) => {
  try {
    const { userId, friendId } = req.params;

    const givenToFriend = await Loan.find({
      lenderId: userId,
      borrowerType: 'friend',
      borrowerId: friendId,
    }).sort({ date: -1 });

    const receivedFromFriend = await Loan.find({
      lenderId: friendId,
      borrowerType: 'friend',
      borrowerId: userId,
    }).sort({ date: -1 });

    res.json({ givenToFriend, receivedFromFriend });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};