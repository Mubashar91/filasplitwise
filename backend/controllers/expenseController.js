const Expense = require('../models/Expense');
const Group = require('../models/Group');
const mongoose = require('mongoose');
const Activity = require('../models/Activity');

// Create Expense - Simplified Logic
exports.createExpense = async (req, res) => {
  try {
    const { description, amount, paidBy, groupId, friendId, splitType, participants } = req.body;

    console.log('Creating expense:', { description, amount, paidBy, groupId, friendId, splitType });

    // Validate required fields
    if (!amount || !description || !paidBy || (!groupId && !friendId)) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: amount, description, paidBy, and either groupId or friendId'
      });
    }

    if (amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be greater than 0'
      });
    }

    // Validate payer exists
    const User = require('../models/User');
    const Friend = require('../models/Friend');
    const userExists = await User.findById(paidBy);
    const friendExists = await Friend.findById(paidBy);
    if (!userExists && !friendExists) {
      return res.status(400).json({
        success: false,
        message: 'Payer does not exist'
      });
    }

    let finalParticipants = [];
    let finalSplits = [];

    // ========================================
    // FRIEND EXPENSE SECTION
    // ========================================
    if (friendId) {
      const friend = await Friend.findById(friendId);
      if (!friend) {
        return res.status(404).json({
          success: false,
          message: 'Friend not found'
        });
      }

      console.log('Friend expense - received participants:', participants);
      console.log('Friend expense - splitType:', splitType);

      if (participants && Array.isArray(participants)) {
        finalParticipants = participants.map(p => p.id);

        if (splitType === 'custom') {
          finalSplits = participants.map(p => {
            const owed = parseFloat(p.amount) || 0; // fair share owed
            const paid = p.actualPaid !== undefined ? parseFloat(p.actualPaid) : owed; // actual paid
            return {
              userId: p.id,
              amount: owed,
              actualPaid: paid
            };
          });

          const totalOwed = finalSplits.reduce((sum, s) => sum + s.amount, 0);
          const totalPaid = finalSplits.reduce((sum, s) => sum + s.actualPaid, 0);
          console.log('Friend custom split - total owed:', totalOwed, 'total paid:', totalPaid);

        } else {
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: parseFloat(p.amount) || 0
          }));
        }

      } else {
        const sharePerPerson = parseFloat((amount / 2).toFixed(2));
        const remainder = parseFloat((amount - (sharePerPerson * 2)).toFixed(2));

        finalParticipants = [paidBy, friendId];
        finalSplits = [
          { userId: paidBy, amount: sharePerPerson + remainder },
          { userId: friendId, amount: sharePerPerson }
        ];
      }

    // ========================================
    // GROUP EXPENSE SECTION
    // ========================================
    } else if (groupId) {
      const Group = require('../models/Group');
      const group = await Group.findById(groupId).populate('members');
      if (!group) {
        return res.status(404).json({
          success: false,
          message: 'Group not found'
        });
      }

      if (group.members.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Group has no members'
        });
      }

      if (participants && Array.isArray(participants)) {
        finalParticipants = participants.map(p => p.id);

        if (splitType === 'equally') {
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: parseFloat(p.amount) || 0
          }));

          console.log('Using frontend equal split amounts:', finalSplits);

        } else {
          // Fixed custom split logic
          finalSplits = participants.map(p => {
            const owed = parseFloat(p.amount) || 0; // fair share owed
            const paid = p.actualPaid !== undefined ? parseFloat(p.actualPaid) : owed; // actual paid
            return {
              userId: p.id,
              amount: owed,
              actualPaid: paid
            };
          });

          const totalOwed = finalSplits.reduce((sum, s) => sum + s.amount, 0);
          const totalPaid = finalSplits.reduce((sum, s) => sum + s.actualPaid, 0);
          console.log('Group custom split - total owed:', totalOwed, 'total paid:', totalPaid);
          console.log('Group custom split with owed/paid amounts:', finalSplits);
        }

      } else {
        const memberCount = group.members.length;
        const sharePerPerson = parseFloat((amount / memberCount).toFixed(2));
        const remainder = parseFloat((amount - (sharePerPerson * memberCount)).toFixed(2));

        finalSplits = group.members.map((member, index) => ({
          userId: member._id,
          amount: index === 0 ? sharePerPerson + remainder : sharePerPerson
        }));

        finalParticipants = group.members.map(member => member._id);
      }
    }

    // Save expense
    const Expense = require('../models/Expense');
    const Activity = require('../models/Activity');

    const expense = new Expense({
      description,
      amount: parseFloat(amount),
      paidBy,
      groupId,
      friendId,
      splitType: splitType || 'equally',
      splits: finalSplits,
      participants: finalParticipants
    });

    await expense.save();
    console.log('Expense saved with splits:', expense.splits);

    await Activity.create({
      userId: paidBy,
      type: 'expense',
      action: 'added',
      refId: expense._id,
      description: `Added expense: ${description} - $${amount}`
    });

    res.status(201).json({
      success: true,
      message: 'Expense created successfully',
      data: expense
    });

  } catch (error) {
    console.error('Error creating expense:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};


// Update Expense
exports.updateExpense = async (req, res) => {
  try {
    const { expenseId } = req.params;
    const { description, amount, paidBy, splitType, participants } = req.body;

    console.log('Updating expense:', { expenseId, description, amount, paidBy, splitType });

    // Find the existing expense
    const existingExpense = await Expense.findById(expenseId);
    if (!existingExpense) {
      return res.status(404).json({ 
        success: false, 
        message: 'Expense not found' 
      });
    }

    // Validate required fields
    if (!amount || !description || !paidBy) {
      return res.status(400).json({ 
        success: false, 
        message: 'Missing required fields: amount, description, paidBy' 
      });
    }

    // Validate amount is positive
    if (amount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Amount must be greater than 0' 
      });
    }

    // Validate paidBy exists
    const User = require('../models/User');
    const Friend = require('../models/Friend');
    const userExists = await User.findById(paidBy);
    const friendExists = await Friend.findById(paidBy);
    if (!userExists && !friendExists) {
      return res.status(400).json({
        success: false,
        message: 'Payer does not exist' 
      });
    }

    let finalParticipants = [];
    let finalSplits = [];

    // Handle splits based on expense type
    if (existingExpense.groupId) {
      // GROUP EXPENSE
      const Group = require('../models/Group');
      const group = await Group.findById(existingExpense.groupId);
      if (!group) {
        return res.status(404).json({ 
          success: false, 
          message: 'Group not found' 
        });
      }

      if (participants && Array.isArray(participants)) {
        console.log('Using provided participants:', participants);
        finalParticipants = participants.map(p => p.id);
        
        if (splitType === 'equally') {
          // For equal splits, calculate equal shares
          const memberCount = participants.length;
          const equalShare = parseFloat((amount / memberCount).toFixed(2));
          // Handle rounding errors by adjusting the last member's share
          const totalShares = equalShare * (memberCount - 1);
          const lastMemberShare = parseFloat((amount - totalShares).toFixed(2));
          
          finalSplits = participants.map((p, index) => ({
            userId: p.id,
            amount: index === participants.length - 1 ? lastMemberShare : equalShare,
            actualPaid: p.id === paidBy ? parseFloat(amount) : 0 // <-- ADD THIS LINE
          }));
          
          console.log('Created equal splits:', finalSplits);
        } else {
          // For custom splits, use the provided amounts
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: parseFloat(p.amount) || 0,
            actualPaid: p.actualPaid !== undefined ? parseFloat(p.actualPaid) : 0
          }));
          
          console.log('Created custom splits:', finalSplits);
        }
      } else {
        console.log('No participants provided, preserving original splits');
        // Preserve original splits if no participants provided
        finalSplits = existingExpense.splits.map(split => {
          // Scale the amounts proportionally to the new total
          const scaleFactor = amount / existingExpense.amount;
          return {
            userId: split.userId,
            amount: parseFloat((split.amount * scaleFactor).toFixed(2)),
            actualPaid: split.actualPaid ? parseFloat((split.actualPaid * scaleFactor).toFixed(2)) : undefined
          };
        });
        
        finalParticipants = existingExpense.participants || [];
      }
    } else if (existingExpense.friendId) {
      // FRIEND EXPENSE
      const Friend = require('../models/Friend');
      const friend = await Friend.findById(existingExpense.friendId);
      if (!friend) {
        return res.status(404).json({ 
          success: false, 
          message: 'Friend not found' 
        });
      }

      if (participants && Array.isArray(participants)) {
        console.log('Using provided participants for friend expense:', participants);
        finalParticipants = participants.map(p => p.id);
        
        if (splitType === 'equally') {
          // For equal splits between friends (typically just 2 people)
          const memberCount = participants.length;
          const equalShare = parseFloat((amount / memberCount).toFixed(2));
          // Handle rounding errors by adjusting the second person's share
          const totalShares = equalShare * (memberCount - 1);
          const lastMemberShare = parseFloat((amount - totalShares).toFixed(2));
          
          finalSplits = participants.map((p, index) => ({
            userId: p.id,
            amount: index === participants.length - 1 ? lastMemberShare : equalShare
          }));
          
          console.log('Created equal splits for friend expense:', finalSplits);
        } else if (splitType === 'custom') {
          // For custom splits, use the provided amounts
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: parseFloat(p.amount) || 0,
            actualPaid: p.actualPaid !== undefined ? parseFloat(p.actualPaid) : 0
          }));
          
          console.log('Created custom splits for friend expense:', finalSplits);
        }
      } else {
        console.log('No participants provided for friend expense, preserving original splits');
        // Preserve original splits if no participants provided
        finalSplits = existingExpense.splits.map(split => {
          // Scale the amounts proportionally to the new total
          const scaleFactor = amount / existingExpense.amount;
          return {
            userId: split.userId,
            amount: parseFloat((split.amount * scaleFactor).toFixed(2)),
            actualPaid: split.actualPaid ? parseFloat((split.actualPaid * scaleFactor).toFixed(2)) : undefined
          };
        });
        
        finalParticipants = existingExpense.participants || [];
      }
    }

    // Log the final data before update
    console.log('Final update data:', {
      description,
      amount: parseFloat(amount),
      paidBy,
      splitType: splitType || existingExpense.splitType || 'equally',
      splits: finalSplits,
      participants: finalParticipants
    });
    
    // Update the expense
    const updatedExpense = await Expense.findByIdAndUpdate(
      expenseId,
      {
        description,
        amount: parseFloat(amount),
        paidBy,
        splitType: splitType || existingExpense.splitType || 'equally',
        splits: finalSplits,
        participants: finalParticipants
      },
      { new: true }
    );
    
    // Verify the update was successful
    console.log('Updated expense:', updatedExpense);

    // Create activity log
    await Activity.create({
      userId: paidBy,
      type: 'expense',
      action: 'updated',
      refId: expenseId,
      description: `Updated expense: ${description} - $${amount}`
    });

    res.status(200).json({ 
      success: true, 
      message: 'Expense updated successfully', 
      data: updatedExpense 
    });

  } catch (error) {
    console.error('Error updating expense:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error', 
      error: error.message 
    });
  }
};



// Delete Expense
exports.deleteExpense = async (req, res) => {
  try {
    const { expenseId } = req.params;

    console.log('Deleting expense:', expenseId);

    // Find the expense to get details for activity log
    const expense = await Expense.findById(expenseId);
    if (!expense) {
      return res.status(404).json({ 
        success: false, 
        message: 'Expense not found' 
      });
    }

    // Delete the expense
    await Expense.findByIdAndDelete(expenseId);

    // Create activity log
    await Activity.create({
      userId: expense.paidBy,
      type: 'expense',
      action: 'deleted',
      refId: expenseId,
      description: `Deleted expense: ${expense.description} - $${expense.amount}`
    });

    res.status(200).json({ 
      success: true, 
      message: 'Expense deleted successfully' 
    });

  } catch (error) {
    console.error('Error deleting expense:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error', 
      error: error.message 
    });
  }
};

// Get All Expenses by Group with Balance Calculation
exports.getExpensesByGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { userId } = req.query; // Get userId from query parameters

    // Get all expenses for the group
    const expenses = await Expense.find({ groupId }).sort({ createdAt: -1 });

    if (expenses.length === 0) {
      return res.status(200).json({ 
        success: true, 
        data: [], 
        balances: [],
        totalSpent: 0 
      });
    }

    // Get all unique user IDs from expenses
    const allUserIds = [...new Set(
      expenses.flatMap(exp => [
        exp.paidBy.toString(), 
        ...exp.splits.map(s => s.userId.toString())
      ])
    )];

    // Get user details
    const users = await require('../models/User').find({ _id: { $in: allUserIds } });
    const friends = await require('../models/Friend').find({ _id: { $in: allUserIds } });

    // Check if userId is provided
    if (!userId) {
      console.log('No userId provided, returning empty balances');
      return res.status(200).json({ 
        success: true, 
        data: [],
        balances: [],
        totalSpent: 0
      });
    }

    // Calculate balances for each person
    const balances = {};
    allUserIds.forEach(id => { balances[id] = 0; });

    // Process each expense
    for (const expense of expenses) {
      console.log(`\nProcessing expense ${expense._id}:`);
      console.log(`  Amount: ${expense.amount}`);
      console.log(`  Paid by: ${expense.paidBy}`);
      console.log(`  Splits:`, expense.splits);
      console.log(`  Processing expense with split type: ${expense.splitType}`);
    
      // Handle equally split expenses by calculating shares on the fly
      if (expense.splitType === 'equally') {
        const numberOfUsers = expense.splits.length;
        const share = parseFloat((expense.amount / numberOfUsers).toFixed(2));
    
        for (const split of expense.splits) {
          const splitUserId = split.userId.toString();
          const paidById = expense.paidBy.toString();
    
          if (splitUserId === paidById) {
            // Payer paid full amount but owes their share
            const netContribution = parseFloat((expense.amount - share).toFixed(2));
            balances[splitUserId] += netContribution;
            console.log(`  Payer ${splitUserId} net contribution: +${netContribution}, balance now: ${balances[splitUserId]}`);
          } else {
            // Others owe their share
            balances[splitUserId] -= share;
            console.log(`  User ${splitUserId} owes ${share}, balance now: ${balances[splitUserId]}`);
          }
        }
        continue; // move to next expense
      }
    
      // Handle custom split or others with split.amount provided
      for (const split of expense.splits) {
        const splitUserId = split.userId.toString();
        const paidById = expense.paidBy.toString();
    
        if (expense.splitType === 'custom' && split.actualPaid !== undefined) {
          const actualPaid = split.actualPaid;
          const netContribution = parseFloat((actualPaid - split.amount).toFixed(2));
          balances[splitUserId] += netContribution;
          console.log(`  Custom split: ${splitUserId} paid ${actualPaid} but owes ${split.amount}, net contribution: +${netContribution}, balance now: ${balances[splitUserId]}`);
        } else if (splitUserId === paidById) {
          const netContribution = parseFloat((expense.amount - split.amount).toFixed(2));
          balances[splitUserId] += netContribution;
          console.log(`  Payer ${splitUserId} paid ${expense.amount} but owes ${split.amount}, net contribution: +${netContribution}, balance now: ${balances[splitUserId]}`);
        } else {
          balances[splitUserId] -= parseFloat(split.amount.toFixed(2));
          console.log(`  User ${splitUserId} owes ${split.amount}, balance now: ${balances[splitUserId]}`);
        }
      }
      console.log(`  Finished balance calculation loop`);
      console.log(`  Final balances after this expense:`, balances);
    }
    

    // Format expenses with user names
    const expensesWithNames = expenses.map(exp => {
      // Get payer name
      let paidByUser = users.find(u => u._id.equals(exp.paidBy));
      if (!paidByUser) paidByUser = friends.find(f => f._id.equals(exp.paidBy));
      
      // Get split names
      const splitsWithNames = exp.splits.map(split => {
        let user = users.find(u => u._id.equals(split.userId));
        if (!user) user = friends.find(f => f._id.equals(split.userId));
        
        return {
          userId: split.userId,
          amount: split.amount,
          actualPaid: split.actualPaid, // Include actualPaid field
          name: user ? user.name : 'Unknown',
          email: user ? user.email : ''
        };
      });

      return {
        _id: exp._id,
        description: exp.description,
        amount: exp.amount,
        paidBy: {
          _id: exp.paidBy,
          name: paidByUser ? paidByUser.name : 'Unknown',
          email: paidByUser ? paidByUser.email : ''
        },
        splits: splitsWithNames,
        createdAt: exp.createdAt
      };
    });

    // Format balances with names
    const balancesWithNames = allUserIds.map(id => {
      const user = users.find(u => u._id.toString() === id);
      const friend = friends.find(f => f._id.toString() === id);
      
      return {
        userId: id,
        name: user ? user.name : friend ? friend.name : 'Unknown',
        email: user ? user.email : friend ? friend.email : '',
        balance: parseFloat(balances[id].toFixed(2)),
        status: balances[id] > 0 ? 'owed' : balances[id] < 0 ? 'owes' : 'settled'
      };
    });

    const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);

    res.status(200).json({ 
      success: true, 
      data: expensesWithNames,
      balances: balancesWithNames,
      totalSpent: parseFloat(totalSpent.toFixed(2))
    });

  } catch (error) {
    console.error('Error fetching group expenses:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error retrieving expenses', 
      error: error.message 
    });
  }
};

// Get Friend Expenses and Balance - Simplified
// Get Friend Expenses and Balance - Fixed for Custom Split
exports.getFriendExpensesAndBalance = async (req, res) => {
  try {
    const { userId, friendId } = req.params;

    if (!userId || !friendId) {
      return res.status(400).json({
        success: false,
        message: 'userId and friendId are required'
      });
    }

    // Get all expenses between these two people
    const expenses = await Expense.find({ friendId }).sort({ createdAt: -1 });

    if (expenses.length === 0) {
      return res.status(200).json({
        success: true,
        expenses: [],
        netBalance: 0,
        status: 'settled'
      });
    }

    // Get user and friend details
    const User = require('../models/User');
    const Friend = require('../models/Friend');
    const user = await User.findById(userId);
    const friend = await Friend.findById(friendId);
    const friendUser = await User.findById(friendId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!friend && !friendUser) {
      return res.status(404).json({
        success: false,
        message: 'Friend not found'
      });
    }

    // Calculate net balance
    let netBalance = 0;
    const expensesWithNames = [];

    for (const expense of expenses) {
      const userSplit = expense.splits.find(split =>
        split.userId && split.userId.toString() === userId
      );

      if (!userSplit) continue;

      let userShare = userSplit.amount || 0;
      let userPaid = userSplit.actualPaid !== undefined
        ? userSplit.actualPaid
        : (expense.paidBy.toString() === userId ? expense.amount : 0);

      const splitType = (expense.splitType || '').trim().toLowerCase();

      if (splitType === 'custom') {
        // Handle custom splits for the specific user's perspective
        const totalOwedFromSplits = expense.splits.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
        const needsAutoSplit = Math.abs(totalOwedFromSplits - parseFloat(expense.amount)) > 0.01;
        const defaultOwed = parseFloat((expense.amount / Math.max(1, expense.splits.length)).toFixed(2));

        // Find the current user's split
        const splitForUser = expense.splits.find(s => s.userId && s.userId.toString() === userId);
        if (splitForUser) {
          const owed = needsAutoSplit ? defaultOwed : (parseFloat(splitForUser.amount) || 0);
          const paid = splitForUser.actualPaid !== undefined
            ? parseFloat(splitForUser.actualPaid)
            : (expense.paidBy.toString() === userId ? parseFloat(expense.amount) : 0);

          const netChange = parseFloat((paid - owed).toFixed(2));
          netBalance += netChange;
        }
        // Do not continue; we still want to include this expense in the response list
      } else if (splitType !== 'equally') {
        // Normal non-equal split
        const netContribution = parseFloat((userPaid - userShare).toFixed(2));
        netBalance += netContribution;

        console.log(`Expense ${expense._id}:`);
        console.log(`  User paid: $${userPaid}, owes: $${userShare}, net: $${netContribution}`);
        console.log(`  Running balance: $${netBalance}`);
      } else {
        console.log(`Skipping balance calculation for equally split friend expense: ${expense._id}`);
      }

      const paidByUser = expense.paidBy.toString() === userId ? user : (friend || friendUser);
      const otherUser = expense.paidBy.toString() === userId ? (friend || friendUser) : user;

      // Build detailed splits with names and actualPaid for equal/custom
      const splitsWithNames = (expense.splits || []).map(split => {
        const splitUserId = split.userId && split.userId.toString ? split.userId.toString() : String(split.userId);
        const isPayer = splitUserId === expense.paidBy.toString();
        const actualPaid = split.actualPaid !== undefined
          ? parseFloat(split.actualPaid)
          : (expense.splitType === 'equally' ? (isPayer ? parseFloat(expense.amount) : 0) : 0);

        const person = splitUserId === String(userId)
          ? user
          : (splitUserId === String(friendId) ? (friend || friendUser) : null);

        return {
          userId: split.userId,
          amount: parseFloat(split.amount || 0),
          actualPaid,
          name: person ? person.name : 'Unknown',
          email: person ? (person.email || '') : ''
        };
      });

      expensesWithNames.push({
        _id: expense._id,
        description: expense.description,
        amount: expense.amount,
        paidBy: {
          _id: expense.paidBy,
          name: paidByUser ? paidByUser.name : 'Unknown',
          email: paidByUser ? paidByUser.email : ''
        },
        splits: splitsWithNames,
        createdAt: expense.createdAt,
        splitType: expense.splitType
      });
    }

    let status = 'settled';
    if (netBalance > 0.01) {
      status = 'owed';
    } else if (netBalance < -0.01) {
      status = 'owes';
    }

    res.status(200).json({
      success: true,
      expenses: expensesWithNames,
      netBalance: parseFloat(netBalance.toFixed(2)),
      status,
      friendName: friend ? friend.name : friendUser ? friendUser.name : 'Unknown'
    });

  } catch (error) {
    console.error('Error fetching friend expenses:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving friend expenses',
      error: error.message
    });
  }
};




// Get Group Balances - Simplified
// Get Group Balances - Fixed
exports.getGroupBalances = async (req, res) => {
  try {
    const { groupId } = req.params;

    const Expense = require('../models/Expense');
    const User = require('../models/User');
    const Friend = require('../models/Friend');

    // Get all expenses for the group
    const expenses = await Expense.find({ groupId });

    if (expenses.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        totalSpent: 0
      });
    }

    // Get all unique user IDs involved in expenses
    const allUserIds = [...new Set(
      expenses.flatMap(exp => [
        exp.paidBy.toString(),
        ...exp.splits.map(s => s.userId.toString())
      ])
    )];

    // Get user and friend details
    const users = await User.find({ _id: { $in: allUserIds } });
    const friends = await Friend.find({ _id: { $in: allUserIds } });

    // Initialize balances dictionary
    const balances = {};
    allUserIds.forEach(id => { balances[id] = 0; });

    for (const expense of expenses) {
      console.log(`\nProcessing expense ${expense._id}: ${expense.description}`);
      console.log(`  Split type: ${expense.splitType}`);
      console.log(`  Splits:`, expense.splits);

      const splitType = (expense.splitType || '').trim().toLowerCase();

      if (splitType === 'equally') {
        // Calculate owed amounts equally on the fly
        // const totalMembers = expense.splits.length;
        // const owedAmount = parseFloat((expense.amount / totalMembers).toFixed(2));

        // for (const split of expense.splits) {
        //   const userId = split.userId.toString();
        //   const owed = owedAmount;

        //   const paid = (userId === expense.paidBy.toString()) ? parseFloat(expense.amount) : 0;
        //   const netChange = parseFloat((paid - owed).toFixed(2));
        //   balances[userId] += netChange;

        //   console.log(`  ${userId}: paid ${paid}, owed ${owed}, net change ${netChange}, balance now: ${balances[userId]}`);
        // }
        continue; // move to next expense
      }

      // For other split types (custom, exact, etc.)
      for (const split of expense.splits) {
        const userId = split.userId.toString();

        let owed = parseFloat(split.amount) || 0;

        // Fix for custom split with missing owed amount
        if (splitType === 'custom' && owed === 0 && expense.splits.length > 0) {
          owed = parseFloat((expense.amount / expense.splits.length).toFixed(2));
          console.log(`  Calculated missing owed for user ${userId}: ${owed}`);
        }

        // Use actualPaid if available, else fallback
        const paid = split.actualPaid !== undefined
          ? parseFloat(split.actualPaid)
          : (userId === expense.paidBy.toString() ? parseFloat(expense.amount) : 0);

        // Net change: what they paid minus what they owed
        const netChange = parseFloat((paid - owed).toFixed(2));
        balances[userId] += netChange;

        console.log(`  ${userId}: paid ${paid}, owed ${owed}, net change ${netChange}, balance now: ${balances[userId]}`);
      }
    }

    // Format result with names and status
    const result = allUserIds.map(id => {
      const user = users.find(u => u._id.toString() === id);
      const friend = friends.find(f => f._id.toString() === id);

      const balance = parseFloat(balances[id].toFixed(2));
      let status = 'settled';
      if (balance > 0.01) status = 'owed';
      else if (balance < -0.01) status = 'owes';

      return {
        userId: id,
        name: user ? user.name : friend ? friend.name : 'Unknown',
        email: user ? user.email : friend ? friend.email : '',
        balance,
        status
      };
    });

    const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);

    res.status(200).json({
      success: true,
      data: result,
      totalSpent: parseFloat(totalSpent.toFixed(2))
    });

  } catch (error) {
    console.error('Error calculating group balances:', error);
    res.status(500).json({
      success: false,
      message: 'Error calculating balances',
      error: error.message
    });
  }
};



// Get All Expenses for a User (both groups and friends)
exports.getUserExpenses = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: 'userId is required' 
      });
    }

    // Get all expenses where user is involved
    const groupExpenses = await Expense.find({ 
      groupId: { $exists: true, $ne: null },
      $or: [
        { paidBy: userId },
        { 'splits.userId': userId }
      ]
    }).sort({ createdAt: -1 });

    const friendExpenses = await Expense.find({ 
      friendId: { $exists: true, $ne: null },
      $or: [
        { paidBy: userId },
        { 'splits.userId': userId }
      ]
    }).sort({ createdAt: -1 });

    // Get user details
    const User = require('../models/User');
    const Friend = require('../models/Friend');
    const users = await User.find({});
    const friends = await Friend.find({});

    // Format expenses
    const formatExpense = (expense, isGroup = true) => {
      const paidByUser = users.find(u => u._id.equals(expense.paidBy)) || 
                        friends.find(f => f._id.equals(expense.paidBy));

      return {
        _id: expense._id,
        description: expense.description,
        amount: expense.amount,
        type: isGroup ? 'group' : 'friend',
        paidBy: {
          _id: expense.paidBy,
          name: paidByUser ? paidByUser.name : 'Unknown',
          email: paidByUser ? paidByUser.email : ''
        },
        createdAt: expense.createdAt
      };
    };

    const formattedGroupExpenses = groupExpenses.map(exp => formatExpense(exp, true));
    const formattedFriendExpenses = friendExpenses.map(exp => formatExpense(exp, false));

    res.status(200).json({
      success: true,
      data: {
        groupExpenses: formattedGroupExpenses,
        friendExpenses: formattedFriendExpenses,
        totalGroupExpenses: groupExpenses.length,
        totalFriendExpenses: friendExpenses.length
      }
    });

  } catch (error) {
    console.error('Error fetching user expenses:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error retrieving user expenses', 
      error: error.message 
    });
  }
};
