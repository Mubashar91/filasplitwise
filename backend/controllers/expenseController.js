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

    // ========================================
    // FRIEND EXPENSE SECTION
    // ========================================
    if (friendId) {
      // FRIEND EXPENSE: Use frontend's split logic
      const Friend = require('../models/Friend');
      const friend = await Friend.findById(friendId);
      if (!friend) {
        return res.status(404).json({ 
          success: false, 
          message: 'Friend not found' 
        });
      }

      console.log('Friend expense - received participants:', participants);
      console.log('Friend expense - splitType:', splitType);
      console.log('Friend expense - full request body:', req.body);

      if (participants && Array.isArray(participants)) {
        // Use frontend's participants and create splits from them
        finalParticipants = participants.map(p => p.id);
        
        if (splitType === 'custom') {
          // For custom split, the frontend sends the actual amounts paid
          // We need to calculate the equal share for balance calculation
          const equalShare = amount / 2;
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: equalShare, // What each person owes (equal share)
            actualPaid: p.actualPaid !== undefined ? p.actualPaid : p.amount // What each person actually paid (from frontend)
          }));
          console.log('Friend expense - custom split with actual amounts:', finalSplits);
          console.log('Frontend participants received:', participants);
        } else {
          // For equal split, use the amounts as provided
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: p.amount
          }));
          console.log('Friend expense - using frontend splits:', finalSplits);
        }
      } else {
        // Fallback to equal split if no participants provided
        const sharePerPerson = parseFloat((amount / 2).toFixed(2));
        const remainder = parseFloat((amount - (sharePerPerson * 2)).toFixed(2));

        finalParticipants = [paidBy, friendId];
        finalSplits = [
          { userId: paidBy, amount: sharePerPerson + remainder },
          { userId: friendId, amount: sharePerPerson }
        ];
        console.log('Friend expense - using fallback splits:', finalSplits);
      }

    // ========================================
    // GROUP EXPENSE SECTION
    // ========================================
    } else if (groupId) {
      // GROUP EXPENSE: Use frontend's split logic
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
        // Use frontend's participants and create splits from them
        finalParticipants = participants.map(p => p.id);
        
        if (splitType === 'equally') {
          // Use the frontend's calculated amounts for equal split
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: p.amount
          }));
          
          console.log('Using frontend equal split amounts:', finalSplits);
        } else {
          // For custom split, use the amounts provided by frontend
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: p.amount,
            actualPaid: p.actualPaid !== undefined ? p.actualPaid : p.amount // What each person actually paid
          }));
          
          // Log the frontend splits for debugging
          const totalSplits = finalSplits.reduce((sum, split) => sum + split.amount, 0);
          console.log('Frontend splits total:', totalSplits, 'Expense amount:', amount);
          console.log('Group custom split with actual amounts:', finalSplits);
        }
      } else {
        // Fallback to equal split if no participants provided
        const memberCount = group.members.length;
        const sharePerPerson = parseFloat((amount / memberCount).toFixed(2));
        const remainder = parseFloat((amount - (sharePerPerson * memberCount)).toFixed(2));

        // Create equal splits for all members including the payer
        finalSplits = group.members.map((member, index) => ({
          userId: member._id,
          amount: index === 0 ? sharePerPerson + remainder : sharePerPerson
        }));
        
        // Set participants to all members
        finalParticipants = group.members.map(member => member._id);
        
        console.log('Fallback equal split for group expense (including payer):', finalSplits);
      }
    }

    // Create the expense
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

    // Create activity log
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
        finalParticipants = participants.map(p => p.id);
        
        if (splitType === 'equally') {
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: p.amount
          }));
        } else {
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: p.amount,
            actualPaid: p.actualPaid !== undefined ? p.actualPaid : p.amount
          }));
        }
      } else {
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
        finalParticipants = participants.map(p => p.id);
        
        if (splitType === 'custom') {
          const equalShare = amount / 2;
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: equalShare,
            actualPaid: p.actualPaid !== undefined ? p.actualPaid : p.amount
          }));
        } else {
          finalSplits = participants.map(p => ({
            userId: p.id,
            amount: p.amount
          }));
        }
      } else {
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
      
      // Calculate net balance for each person
      console.log(`  Processing expense with split type: ${expense.splitType}`);
      
      // Calculate balance for all split types including equally
      console.log(`  Checking split type: "${expense.splitType}" (type: ${typeof expense.splitType})`);
      console.log(`  Is equally: ${expense.splitType === 'equally'}`);
      
      // For equally split expenses, balance should be 0 (no one owes anyone anything)
      if (expense.splitType === 'equally') {
        console.log(`  EQUALLY SPLIT - NO BALANCE IMPACT`);
        // No balance changes for equally split expenses
      } else {
        // Calculate normal balance for other split types
        console.log(`  Starting balance calculation loop`);
        for (const split of expense.splits) {
          console.log(`  Processing split for user: ${split.userId}`);
          const splitUserId = split.userId.toString();
          const paidById = expense.paidBy.toString();
          console.log(`  Split user ID: ${splitUserId}, Paid by ID: ${paidById}`);
          
          if (expense.splitType === 'custom' && split.actualPaid !== undefined) {
            // For custom split, use the actual amounts paid
            const actualPaid = split.actualPaid;
            const netContribution = parseFloat((actualPaid - split.amount).toFixed(2));
            balances[splitUserId] += netContribution;
            console.log(`  Custom split: ${splitUserId} paid ${actualPaid} but owes ${split.amount}, net contribution: +${netContribution}, balance now: ${balances[splitUserId]}`);
          } else if (splitUserId === paidById) {
            console.log(`  This is the payer - calculating net contribution`);
            // This person paid the expense, so their net contribution is: amount they paid - amount they owe
            const netContribution = parseFloat((expense.amount - split.amount).toFixed(2));
            balances[splitUserId] += netContribution;
            console.log(`  ${splitUserId} paid ${expense.amount} but owes ${split.amount}, net contribution: +${netContribution}, balance now: ${balances[splitUserId]}`);
          } else {
            console.log(`  This is not the payer - subtracting owed amount`);
            // This person didn't pay, so they owe their share (negative balance)
            balances[splitUserId] -= parseFloat(split.amount.toFixed(2));
            console.log(`  ${splitUserId} owes ${split.amount}, balance now: ${balances[splitUserId]}`);
          }
        }
        console.log(`  Finished balance calculation loop`);
      }
      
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

    // Get user details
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
      // Find the user's split in this expense
      const userSplit = expense.splits.find(split => split.userId.toString() === userId);
      const userShare = userSplit ? userSplit.amount : 0;
      
      console.log(`Expense ${expense._id}: amount=${expense.amount}, paidBy=${expense.paidBy}, userShare=${userShare}`);
      console.log(`All splits for this expense:`, expense.splits);
      console.log(`User ID: ${userId}, PaidBy: ${expense.paidBy.toString()}, Match: ${expense.paidBy.toString() === userId}`);
      
            // For equally split expenses, no balance impact (everyone owes 0)
      if (expense.splitType === 'equally') {
        console.log('  Equally split - no balance impact (everyone owes 0)');
        // No change to netBalance for equally split expenses
      } else {
        // Calculate balance based on who paid and who owes their share
        if (expense.splitType === 'custom' && userSplit && userSplit.actualPaid !== undefined) {
          // For custom split, use the actual amounts paid
          const actualPaid = userSplit.actualPaid;
          const netContribution = parseFloat((actualPaid - userShare).toFixed(2));
          netBalance += netContribution;
          console.log(`  Custom split: User paid ${actualPaid} but owes ${userShare}, net contribution: +${netContribution}, new netBalance = ${netBalance}`);
          console.log(`  UserSplit details:`, userSplit);
        } else if (expense.splitType === 'custom') {
          // Custom split but no actualPaid field - fallback to old logic
          console.log(`  Custom split but no actualPaid field found. UserSplit:`, userSplit);
          if (expense.paidBy.toString() === userId) {
            const netContribution = parseFloat((expense.amount - userShare).toFixed(2));
            netBalance += netContribution;
            console.log(`  Fallback: User paid ${expense.amount} but owes ${userShare}, net contribution: +${netContribution}, new netBalance = ${netBalance}`);
          } else {
            netBalance -= parseFloat(userShare.toFixed(2));
            console.log(`  Fallback: Friend paid, user owes ${userShare}, new netBalance = ${netBalance}`);
          }
        } else if (expense.paidBy.toString() === userId) {
          // User paid the full amount, so their net contribution is: amount they paid - amount they owe
          const netContribution = parseFloat((expense.amount - userShare).toFixed(2));
          netBalance += netContribution;
          console.log(`  User paid ${expense.amount} but owes ${userShare}, net contribution: +${netContribution}, new netBalance = ${netBalance}`);
        } else {
          // Friend paid the full amount, so user owes their share
          netBalance -= parseFloat(userShare.toFixed(2));
          console.log(`  Friend paid, user owes ${userShare}, new netBalance = ${netBalance}`);
        }
      }

      // Format expense with names
      const paidByUser = expense.paidBy.toString() === userId ? user : (friend || friendUser);
      const otherUser = expense.paidBy.toString() === userId ? (friend || friendUser) : user;

      expensesWithNames.push({
        _id: expense._id,
        description: expense.description,
        amount: expense.amount,
        paidBy: {
          _id: expense.paidBy,
          name: paidByUser ? paidByUser.name : 'Unknown',
          email: paidByUser ? paidByUser.email : ''
        },
        sharePerPerson: parseFloat((expense.amount / 2).toFixed(2)), // For display purposes
        createdAt: expense.createdAt
      });
    }

    // Determine status
    let status = 'settled';
    if (netBalance > 0) {
      status = 'owed'; // User is owed money
    } else if (netBalance < 0) {
      status = 'owes'; // User owes money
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
exports.getGroupBalances = async (req, res) => {
  try {
    const { groupId } = req.params;

    // Get all expenses for the group
    const expenses = await Expense.find({ groupId });

    if (expenses.length === 0) {
      return res.status(200).json({ 
        success: true, 
        data: [],
        totalSpent: 0 
      });
    }

    // Get all unique user IDs
    const allUserIds = [...new Set(
      expenses.flatMap(exp => [
        exp.paidBy.toString(), 
        ...exp.splits.map(s => s.userId.toString())
      ])
    )];

    // Get user details
    const users = await require('../models/User').find({ _id: { $in: allUserIds } });
    const friends = await require('../models/Friend').find({ _id: { $in: allUserIds } });

    // Calculate balances
    const balances = {};
    allUserIds.forEach(id => { balances[id] = 0; });

    for (const expense of expenses) {
      console.log(`\nProcessing expense ${expense._id}:`);
      console.log(`  Amount: ${expense.amount}`);
      console.log(`  Paid by: ${expense.paidBy}`);
      console.log(`  Splits:`, expense.splits);
      
      // Skip balance calculation for equal split expenses only
      if (expense.splitType === 'equally') {
        console.log('  Equal split expense - NO BALANCE CALCULATION');
        console.log('  Skipping this expense completely for balance calculation.');
        continue;
      }
      
      // Calculate net balance for each person (for custom splits only)
      for (const split of expense.splits) {
        const splitUserId = split.userId.toString();
        const paidById = expense.paidBy.toString();
        
        if (expense.splitType === 'custom' && split.actualPaid !== undefined) {
          // For custom split, use the actual amounts paid
          const actualPaid = split.actualPaid;
          const netContribution = parseFloat((actualPaid - split.amount).toFixed(2));
          balances[splitUserId] += netContribution;
          console.log(`  Custom split: ${splitUserId} paid ${actualPaid} but owes ${split.amount}, net contribution: +${netContribution}, balance now: ${balances[splitUserId]}`);
        } else if (splitUserId === paidById) {
          // This person paid the expense, so their net contribution is: amount they paid - amount they owe
          const netContribution = parseFloat((expense.amount - split.amount).toFixed(2));
          balances[splitUserId] += netContribution;
          console.log(`  ${splitUserId} paid ${expense.amount} but owes ${split.amount}, net contribution: +${netContribution}, balance now: ${balances[splitUserId]}`);
        } else {
          // This person didn't pay, so they owe their share (negative balance)
          balances[splitUserId] -= parseFloat(split.amount.toFixed(2));
          console.log(`  ${splitUserId} owes ${split.amount}, balance now: ${balances[splitUserId]}`);
        }
      }
      
      console.log(`  Final balances after this expense:`, balances);
    }

    // Format result with names and status
    const result = allUserIds.map(id => {
      const user = users.find(u => u._id.toString() === id);
      const friend = friends.find(f => f._id.toString() === id);
      
      const balance = parseFloat(balances[id].toFixed(2));
      let status = 'settled';
      if (balance > 0) {
        status = 'owed'; // This person is owed money
      } else if (balance < 0) {
        status = 'owes'; // This person owes money
      }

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
