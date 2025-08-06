// backend/scripts/cleanupGroupMembers.js
const mongoose = require('mongoose');
const Group = require('../models/Group');
const { Types } = mongoose;

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/splitways';

async function cleanupGroupMembers() {
  await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
  const groups = await Group.find({});
  let fixedCount = 0;
  for (const group of groups) {
    const validMembers = (group.members || []).filter(id => {
      try {
        return Types.ObjectId.isValid(id) && (String(new Types.ObjectId(id)) === String(id));
      } catch (e) {
        return false;
      }
    });
    if (validMembers.length !== (group.members || []).length) {
      await Group.updateOne(
        { _id: group._id },
        { $set: { members: validMembers } }
      );
      console.log(`Fixed group ${group._id}: removed invalid member IDs`);
      fixedCount++;
    }
  }
  console.log(`Done. Fixed ${fixedCount} groups.`);
  await mongoose.disconnect();
}

cleanupGroupMembers().catch(err => {
  console.error('Error during cleanup:', err);
  process.exit(1);
}); 