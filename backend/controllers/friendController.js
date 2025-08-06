const Friend = require('../models/Friend');
const Activity = require('../models/Activity');
const Group = require('../models/Group');
const Expense = require('../models/Expense');

// CREATE Friend
exports.createFriend = async (req, res) => {
  try {
    const { userId, email, name, phone } = req.body;

    // Check if friend already exists by userId and email
    const existingFriend = await Friend.findOne({ userId, email });
    if (existingFriend) {
      return res.status(400).json({
        success: false,
        message: 'You have already added this friend',
        friend: existingFriend
      });
    }

    // Create friend without checking user existence
    const friend = new Friend({ userId, name, email, phone });
    await friend.save();

    await Activity.create({
      userId: userId,
      type: 'friend',
      action: 'added',
      refId: friend._id,
      description: `Added friend ${friend.name}`
    });

    res.status(201).json({
      success: true,
      message: 'Friend added successfully',
      friend
    });
  } catch (error) {
    console.error('Error in createFriend:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating friend',
      error: error.message
    });
  }
};

// READ All Friends for a User
exports.getFriends = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    const friends = await Friend.find({ userId })
      .sort({ name: 1 }) // Sort alphabetically
      .select('-__v'); // Exclude Mongoose version key

    res.status(200).json({
      success: true,
      count: friends.length,
      data: friends
    });

  } catch (error) {
    console.error('Error in getFriends:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching friends',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// UPDATE Friend
exports.updateFriend = async (req, res) => {
  try {
    const { friendId } = req.params;
    const { name, email, phone } = req.body;

    const updatedFriend = await Friend.findByIdAndUpdate(
      friendId,
      { name, email, phone },
      { new: true }
    );

    if (!updatedFriend) {
      return res.status(404).json({ success: false, message: 'Friend not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Friend updated successfully',
      friend: updatedFriend
    });
  } catch (error) {
    console.error('Error in updateFriend:', error);
    res.status(500).json({ success: false, message: 'Error updating friend', error });
  }
};

// DELETE Friend
exports.deleteFriend = async (req, res) => {
  try {
    const { friendId } = req.params;
    const deleted = await Friend.findByIdAndDelete(friendId);

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Friend not found' });
    }

    console.log('Deleting friend:', deleted._id, deleted.name);

    // Log activity for friend deletion
    await Activity.create({
      userId: deleted.userId,
      type: 'friend',
      action: 'deleted',
      refId: deleted._id,
      description: `Deleted friend ${deleted.name}`
    });

    // Remove friend from all groups and delete their related expenses in those groups
    const groupsWithFriend = await Group.find({ members: { $in: [deleted._id, deleted._id.toString()] } });
    for (const group of groupsWithFriend) {
      // Remove the friend from the group
      group.members = group.members.filter(id => id.toString() !== deleted._id.toString());
      // Also update memberMeta if present
      if (Array.isArray(group.memberMeta)) {
        group.memberMeta = group.memberMeta.filter(meta => meta.id.toString() !== deleted._id.toString());
      }
      await group.save();
      // Log activity for member removal
      await Activity.create({
        userId: group.createdBy || group.userId,
        type: 'group',
        action: 'member_removed',
        refId: group._id,
        description: `Removed member ${deleted.name} from group ${group.name} (friend deleted)`
      });
      console.log('Removed friend from group:', group._id, group.name);
    }

    // Hard delete ALL expenses where this friend is involved (anywhere)
    await Expense.deleteMany({
      $or: [
        { friendId: friendId },
        { paidBy: friendId },
        { paidBy: friendId.toString() },
        { 'splits.userId': friendId },
        { 'splits.userId': friendId.toString() }
      ]
    });

    res.status(200).json({ success: true, message: 'Friend and all related expenses deleted successfully' });
  } catch (error) {
    console.error('Error in deleteFriend:', error);
    res.status(500).json({ success: false, message: 'Error deleting friend', error });
  }
};
