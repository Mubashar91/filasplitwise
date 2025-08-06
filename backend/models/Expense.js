const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  description: { type: String, required: true },
  amount: { type: Number, required: true },
  paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
  friendId: { type: mongoose.Schema.Types.ObjectId, ref: 'Friend' },
  splitType: { type: String, enum: ['equally', 'custom'], default: 'equally' },
  splits: [
    {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      amount: { type: Number },
      actualPaid: { type: Number }, // For custom splits - what each person actually paid
    }
  ],
}, { timestamps: true });

module.exports = mongoose.model('Expense', expenseSchema);
