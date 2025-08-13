const Activity = require('../models/Activity');
const Expense = require('../models/Expense');

exports.getUserActivity = async (req, res) => {
  try {
    const { userId } = req.params;
    const activities = await Activity.find({ userId }).sort({ createdAt: -1 }).limit(100);
    res.status(200).json({ success: true, data: activities });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching activity', error: error.message });
  }
};

exports.getGroupActivity = async (req, res) => {
  try {
    const { groupId } = req.params;
    
    // Get all expenses for this group
    const expenses = await Expense.find({ groupId }).sort({ createdAt: -1 }).limit(50);
    
    // Get all activities related to this group
    const activities = await Activity.find({ 
      $or: [
        { refId: groupId, type: 'group' },
        //in is use for Match any document where the field’s value is one of the values in this array.
        { refId: { $in: expenses.map(exp => exp._id) }, type: 'expense' }
      ]
    }).sort({ createdAt: -1 }).limit(50);
    
    // Combine and format the data
    const groupActivity = expenses.map(expense => ({
      _id: expense._id,
      type: 'expense',
      description: expense.description,
      amount: expense.amount,
      paidBy: expense.paidBy,
      splits: expense.splits,
      splitType: expense.splitType,
      createdAt: expense.createdAt,
      isExpense: true
    }));
    
    res.status(200).json({ 
      success: true, 
      data: groupActivity,
      activities: activities 
    });
  } catch (error) {
    console.error('Error fetching group activity:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching group activity', 
      error: error.message 
    });
  }
}; 