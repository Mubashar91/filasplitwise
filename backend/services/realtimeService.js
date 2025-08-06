const { Server } = require('socket.io');

class RealtimeService {
  constructor() {
    this.io = null;
    this.connectedClients = new Map(); // Map to track connected clients and their groups
  }

  initialize(server) {
    this.io = new Server(server, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });

    this.io.on('connection', (socket) => {
      console.log('🔌 Client connected:', socket.id);

      // Handle client joining groups
      socket.on('join-groups', (groups) => {
        console.log('👥 Client joining groups:', groups);
        this.connectedClients.set(socket.id, groups);
        
        // Join socket rooms for each group
        if (Array.isArray(groups)) {
          groups.forEach(groupId => {
            socket.join(`group-${groupId}`);
          });
        }
      });

      // Handle client leaving groups
      socket.on('leave-groups', (groups) => {
        console.log('👋 Client leaving groups:', groups);
        if (Array.isArray(groups)) {
          groups.forEach(groupId => {
            socket.leave(`group-${groupId}`);
          });
        }
      });

      // Handle disconnect
      socket.on('disconnect', () => {
        console.log('🔌 Client disconnected:', socket.id);
        this.connectedClients.delete(socket.id);
      });
    });

    console.log('🚀 Realtime service initialized');
  }

  // Notify clients when group data changes
  notifyGroupUpdate(groupId, updateType, data) {
    if (!this.io) return;

    const room = `group-${groupId}`;
    console.log(`📢 Notifying group ${groupId} about ${updateType} update`);
    
    this.io.to(room).emit('group-update', {
      groupId,
      type: updateType,
      data,
      timestamp: new Date().toISOString()
    });
  }

  // Notify when expenses are added/updated/deleted
  notifyExpenseUpdate(groupId, expenseId, updateType, expenseData) {
    if (!this.io) return;

    const room = `group-${groupId}`;
    console.log(`💰 Notifying group ${groupId} about expense ${updateType}`);
    
    this.io.to(room).emit('expense-update', {
      groupId,
      expenseId,
      type: updateType,
      data: expenseData,
      timestamp: new Date().toISOString()
    });
  }

  // Notify when group members change
  notifyMemberUpdate(groupId, memberId, updateType, memberData) {
    if (!this.io) return;

    const room = `group-${groupId}`;
    console.log(`👤 Notifying group ${groupId} about member ${updateType}`);
    
    this.io.to(room).emit('member-update', {
      groupId,
      memberId,
      type: updateType,
      data: memberData,
      timestamp: new Date().toISOString()
    });
  }

  // Get connected clients count for a group
  getConnectedClientsCount(groupId) {
    if (!this.io) return 0;
    
    const room = this.io.sockets.adapter.rooms.get(`group-${groupId}`);
    return room ? room.size : 0;
  }

  // Broadcast to all connected clients
  broadcastToAll(event, data) {
    if (!this.io) return;
    this.io.emit(event, data);
  }
}

module.exports = new RealtimeService(); 