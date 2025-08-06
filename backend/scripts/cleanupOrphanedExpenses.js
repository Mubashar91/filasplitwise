const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const User = require('../models/User');
const Friend = require('../models/Friend');

async function cleanup() {
  // TODO: Update the connection string below to match your MongoDB setup
  await mongoose.connect('mongodb://localhost:27017/YOUR_DB_NAME', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  const allUserIds = (await User.find({}, '_id')).map(u => u._id.toString());
  const allFriendIds = (await Friend.find({}, '_id')).map(f => f._id.toString());
  const allValidIds = new Set([...allUserIds, ...allFriendIds]);

  const expenses = await Expense.find({});
  let deletedCount = 0;
  let keptCount = 0;

  for (const exp of expenses) {
    const paidBy = exp.paidBy?.toString();
    const friendId = exp.friendId?.toString();
    const splitUserIds = (exp.splits || []).map(s => s.userId?.toString());

    let orphan = false;
    let reasons = [];
    if (paidBy && !allValidIds.has(paidBy)) { orphan = true; reasons.push(`paidBy ${paidBy} missing`); }
    if (friendId && friendId !== 'undefined' && !allFriendIds.includes(friendId)) { orphan = true; reasons.push(`friendId ${friendId} missing`); }
    const missingSplits = splitUserIds.filter(id => id && !allValidIds.has(id));
    if (missingSplits.length > 0) { orphan = true; reasons.push(`splits missing: ${missingSplits.join(', ')}`); }

    if (orphan) {
      await Expense.deleteOne({ _id: exp._id });
      deletedCount++;
      console.log(`Deleted expense ${exp._id}: ${reasons.join('; ')}`);
    } else {
      keptCount++;
      // Print out why this expense is being kept, and what IDs it references
      let info = [];
      if (paidBy && allValidIds.has(paidBy)) info.push(`paidBy OK: ${paidBy}`);
      if (friendId && allFriendIds.includes(friendId)) info.push(`friendId OK: ${friendId}`);
      const okSplits = splitUserIds.filter(id => id && allValidIds.has(id));
      if (okSplits.length > 0) info.push(`splits OK: ${okSplits.join(', ')}`);
      if (info.length === 0) info.push('No valid references');
      console.log(`Kept expense ${exp._id}: ${info.join('; ')}`);
    }
  }

  console.log(`Deleted ${deletedCount} orphaned expenses. Kept ${keptCount} expenses.`);
  mongoose.disconnect();
}

cleanup(); 
