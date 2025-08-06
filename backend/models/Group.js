const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, enum: ['Trip', 'Home', 'Couple', 'Other'], required: true },
  image: { type: String }, // URL or local path
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  members: [{ type: mongoose.Schema.Types.ObjectId }], // Can reference both User and Friend
  memberMeta: [
    {
      id: { type: mongoose.Schema.Types.ObjectId, required: true },
      name: { type: String },
      email: { type: String },
      type: { type: String, enum: ['user', 'friend'], default: 'user' } // Add type to distinguish
    }
  ]
}, { timestamps: true });

module.exports = mongoose.model('Group', groupSchema);
