// models/Loan.js
const mongoose = require('mongoose');

const loanSchema = new mongoose.Schema({
    lenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    borrowerType: { type: String, enum: ['friend', 'group'], required: true },
    borrowerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    amount: { type: Number, required: true },
    description: { type: String },
    status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    date: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Loan', loanSchema);
