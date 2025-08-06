const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['friend', 'group', 'expense'], required: true },
  action: { type: String, required: true }, // e.g. 'added', 'created'
  refId: { type: mongoose.Schema.Types.ObjectId }, // friendId, groupId, or expenseId
  description: { type: String }, // e.g. 'Added friend John', 'Created group Trip'
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Activity', activitySchema); 