const mongoose = require('mongoose');
const User = mongoose.model('User');
const Group = mongoose.model('Group');
const Friend = mongoose.model('Friend');

// Get group by ID
exports.getGroupById = async (req, res) => {
    try {
        const { groupId } = req.params;
        const group = await Group.findById(groupId);
        
        if (!group) {
            return res.status(404).json({
                success: false,
                message: 'Group not found'
            });
        }

        res.status(200).json({
            success: true,
            data: group
        });
    } catch (error) {
        console.error('Error getting group:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// Get group members
exports.getGroupMembers = async (req, res) => {
    console.log('🔍 getGroupMembers called with groupId:', req.params.groupId);
    try {
        const { groupId } = req.params;
        console.log('🔍 Looking for group with ID:', groupId);
        const group = await Group.findById(groupId);
        
        if (!group) {
            console.log('❌ Group not found:', groupId);
            return res.status(404).json({
                success: false,
                message: 'Group not found'
            });
        }

        console.log('✅ Group found:', group.name);
        console.log('✅ Group members array:', group.members);

        // Get all member IDs
        const memberIds = group.members || [];
        console.log('Raw member IDs from group:', memberIds);

        // Fetch both Users and Friends for these IDs
        const [users, friends] = await Promise.all([
            User.find({ _id: { $in: memberIds } }).select('name email'),
            Friend.find({ _id: { $in: memberIds } }).select('name email')
        ]);

        console.log('Found users:', users.map(u => ({ id: u._id, name: u.name })));
        console.log('Found friends:', friends.map(f => ({ id: f._id, name: f.name })));

        // Combine and format the results
        const memberDetails = [];

        // Add users
        users.forEach(user => {
            memberDetails.push({
                _id: user._id,
                id: user._id,
                name: user.name || 'Unknown',
                email: user.email || '',
                userName: user.name || '',
                type: 'user'
            });
        });

        // Add friends
        friends.forEach(friend => {
            memberDetails.push({
                _id: friend._id,
                id: friend._id,
                name: friend.name || 'Unknown',
                email: friend.email || '',
                userName: friend.name || '',
                type: 'friend'
            });
        });

        // Remove duplicates based on _id
        const uniqueMembers = memberDetails.filter((member, index, self) => 
            index === self.findIndex(m => m._id.toString() === member._id.toString())
        );

        console.log('Group members response:', {
            groupId,
            totalMembers: uniqueMembers.length,
            members: uniqueMembers.map(m => ({ id: m.id, name: m.name, type: m.type }))
        });

        res.status(200).json({
            success: true,
            data: uniqueMembers,
            memberMeta: uniqueMembers, // Also provide as memberMeta for compatibility
            members: uniqueMembers // Also provide as members for compatibility
        });
    } catch (error) {
        console.error('Error getting group members:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// Migration function (stub)
exports.migrateMemberMeta = async (req, res) => {
    try {
        // Add your migration logic here
        res.status(200).json({
            success: true,
            message: 'Migration completed successfully'
        });
    } catch (error) {
        console.error('Migration error:', error);
        res.status(500).json({
            success: false,
            message: 'Migration failed',
            error: error.message
        });
    }
};

// Print unknown members (stub)
exports.printUnknownGroupMembers = async (req, res) => {
    try {
        // Add your logic to identify unknown members here
        res.status(200).json({
            success: true,
            message: 'Unknown members check completed',
            unknownMembers: []
        });
    } catch (error) {
        console.error('Error checking unknown members:', error);
        res.status(500).json({
            success: false,
            message: 'Error checking unknown members',
            error: error.message
        });
    }
};

exports.createGroup = async (req, res) => {
    try {
      console.log("Incoming request body:", req.body);
      
      const { name, type, image, userId, members: membersFromBody = [] } = req.body;
      let members = Array.isArray(membersFromBody) ? membersFromBody : [];
      
      console.log("Processed members array:", members);
      console.log("Members array type:", typeof members);
      console.log("Members array length:", members.length);
  
      // Validate required fields
      if (!name || !type || !userId) {
        return res.status(400).json({
          success: false,
          message: 'Please provide name, type, and userId'
        });
      }
  
      // Validate userId format
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ 
          success: false, 
          message: "Invalid userId format" 
        });
      }
  
      // Check if user exists
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: "User not found" 
        });
      }
  
      // Handle members array (could be stringified JSON)
      if (typeof members === 'string') {
        try {
          members = JSON.parse(members);
        } catch (e) {
          return res.status(400).json({
            success: false,
            message: 'Invalid members format. Should be array or JSON string.',
          });
        }
      }
  
      // Ensure members is an array
      if (!Array.isArray(members)) {
        return res.status(400).json({
          success: false,
          message: 'Members should be an array',
        });
      }
  
      // Convert all member IDs to ObjectId and validate them
      const memberIds = [];
      const validMembers = new Set();
      
      // Always include the creator
      validMembers.add(new mongoose.Types.ObjectId(userId));
  
      // Process each member ID
      for (const memberId of members) {
        try {
          console.log("Processing member ID:", memberId, "Type:", typeof memberId);
          if (mongoose.Types.ObjectId.isValid(memberId)) {
            const objectId = new mongoose.Types.ObjectId(memberId);
            
            // Check if this ID exists as a User in the database
            let userExists = await User.findById(memberId);
            if (userExists) {
              validMembers.add(objectId);
              console.log("✅ Added valid user ID:", memberId, "Name:", userExists.name);
            } else {
              // Check if it's a Friend
              console.log("Checking if member ID is a Friend:", memberId);
              const friend = await Friend.findById(memberId);
              if (friend) {
                validMembers.add(objectId);
                console.log("✅ Added valid friend ID:", memberId, "Name:", friend.name);
              } else {
                console.log("❌ Member ID not found as User or Friend:", memberId);
              }
            }
          } else {
            console.log("❌ Invalid member ID format:", memberId);
          }
        } catch (error) {
          console.error('Error processing member ID:', memberId, error);
        }
      }

      // Convert Set back to array
      memberIds.push(...validMembers);

      console.log("Final member IDs:", memberIds);
      console.log("Final member IDs count:", memberIds.length);
  
      // Create the group
      const group = await Group.create({
        name,
        type,
        image: image || '',
        createdBy: new mongoose.Types.ObjectId(userId),
        members: memberIds,
      });
  
      // Populate the response with member details (handle both Users and Friends)
      const [users, friends] = await Promise.all([
          User.find({ _id: { $in: memberIds } }).select('name email'),
          Friend.find({ _id: { $in: memberIds } }).select('name email')
      ]);

      // Create populated members array
      const populatedMembers = memberIds.map(id => {
          const user = users.find(u => u._id.equals(id));
          const friend = friends.find(f => f._id.equals(id));
          
          if (user) {
              return {
                  _id: user._id,
                  name: user.name,
                  email: user.email,
                  type: 'user'
              };
          } else if (friend) {
              return {
                  _id: friend._id,
                  name: friend.name,
                  email: friend.email,
                  type: 'friend'
              };
          } else {
              return {
                  _id: id,
                  name: 'Unknown',
                  email: '',
                  type: 'unknown'
              };
          }
      });

      // Get creator details
      const creator = await User.findById(userId).select('name email');
  
      const populatedGroup = {
          ...group.toObject(),
          members: populatedMembers,
          createdBy: creator ? {
              _id: creator._id,
              name: creator.name,
              email: creator.email
          } : null
      };
  
      return res.status(201).json({
        success: true,
        message: 'Group created successfully',
        data: populatedGroup,
      });
  
    } catch (error) {
      console.error("❌ Error creating group:", error);
      return res.status(500).json({
        success: false,
        message: 'Server error',
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      });
    }
  };
  

  
  
// Get user's groups
exports.getUserGroups = async (req, res) => {
    try {
        const { userId } = req.params;
        
        // Find groups where user is a member OR groups created by the user
        const groups = await Group.find({ 
            $or: [
                { members: userId },
                { createdBy: userId }
            ]
        });
        
        // For each group, populate member details
        const populatedGroups = await Promise.all(groups.map(async (group) => {
            const memberIds = group.members || [];
            const User = mongoose.model('User');
            const Friend = mongoose.model('Friend');

            const [users, friends] = await Promise.all([
                User.find({ _id: { $in: memberIds } }).select('name email'),
                Friend.find({ _id: { $in: memberIds } }).select('name email')
            ]);

            // Create a populated members array
            const populatedMembers = memberIds.map(id => {
                const user = users.find(u => u._id.equals(id));
                const friend = friends.find(f => f._id.equals(id));
                
                if (user) {
                    return {
                        _id: user._id,
                        name: user.name,
                        email: user.email,
                        type: 'user'
                    };
                } else if (friend) {
                    return {
                        _id: friend._id,
                        name: friend.name,
                        email: friend.email,
                        type: 'friend'
                    };
                } else {
                    return {
                        _id: id,
                        name: 'Unknown',
                        email: '',
                        type: 'unknown'
                    };
                }
            });

            return {
                ...group.toObject(),
                members: populatedMembers
            };
        }));
  
        res.status(200).json({
            success: true,
            count: populatedGroups.length,
            data: populatedGroups
        });

    } catch (error) {
        console.error('Error getting groups:', error);
        res.status(500).json({ 
            success: false,
            message: 'Server error',
            error: error.message 
        });
    }
};

// Add user to group
exports.addUserToGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ 
                success: false,
                message: 'Please provide userId in request body' 
            });
        }

        const group = await Group.findById(groupId);
        if (!group) {
            return res.status(404).json({ 
                success: false,
                message: 'Group not found' 
            });
        }

        // Check if user is already in group
        if (group.members.includes(userId)) {
            return res.status(400).json({ 
                success: false,
                message: 'User already in group' 
            });
        }

        group.members.push(userId);
        await group.save();

        res.status(200).json({
            success: true,
            message: 'User added to group',
            data: group
        });

    } catch (error) {
        console.error('Error adding user to group:', error);
        res.status(500).json({ 
            success: false,
            message: 'Server error',
            error: error.message 
        });
    }
};

// Remove user from group
exports.removeUserFromGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ 
                success: false,
                message: 'Please provide userId in request body' 
            });
        }

        const group = await Group.findById(groupId);
        if (!group) {
            return res.status(404).json({ 
                success: false,
                message: 'Group not found' 
            });
        }

        // Check if user is in the group
        if (!group.members.includes(userId)) {
            return res.status(400).json({ 
                success: false,
                message: 'User not in group' 
            });
        }

        // Remove user from group
        group.members = group.members.filter(id => id.toString() !== userId);
        await group.save();

        res.status(200).json({
            success: true,
            message: 'User removed from group',
            data: group
        });

    } catch (error) {
        console.error('Error removing user from group:', error);
        res.status(500).json({ 
            success: false,
            message: 'Server error',
            error: error.message 
        });
    }
};

// Delete group
exports.deleteGroup = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findByIdAndDelete(groupId);
        if (!group) {
            return res.status(404).json({ 
                success: false,
                message: 'Group not found' 
            });
        }

        res.status(200).json({
            success: true,
            message: 'Group deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting group:', error);
        res.status(500).json({ 
            success: false,
            message: 'Server error',
            error: error.message 
        });
    }
};