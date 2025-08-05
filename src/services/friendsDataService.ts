import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFriends } from '../../Api/api/friend';
import { expenseAPI } from '../utils/api';

interface FriendData {
  friends: any[];
  lastSync: number;
}

interface Friend {
  id: string;
  name: string;
  avatar: { backgroundColor: string };
  balance: number;
  status: 'no expenses' | 'you owe' | 'owes you';
  netBalance?: number;
}

class FriendsDataService {
  private cache: FriendData | null = null;
  private listeners: Set<(data: FriendData) => void> = new Set();
  private pollingInterval: NodeJS.Timeout | null = null;
  private isFetching = false;
  private userId: string | null = null;

  constructor() {
    console.log('🚀 Friends Data Service initialized');
  }

  // Start smart polling for friends
  startSmartPolling(userId: string) {
    this.userId = userId;
    this.stopPolling();

    // Start polling every 8 seconds for friends
    this.pollingInterval = setInterval(async () => {
      if (this.isFetching) return;
      
      this.isFetching = true;
      try {
        await this.checkForUpdates();
      } catch (error) {
        console.error('❌ Friends polling failed:', error);
      } finally {
        this.isFetching = false;
      }
    }, 8000); // 8 seconds

    console.log(`🔄 Started smart polling for friends (user: ${userId})`);
  }

  // Stop polling
  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      console.log('⏹️ Stopped friends polling');
    }
  }

  // Check for updates and only notify if data changed
  private async checkForUpdates() {
    if (!this.userId) return;

    try {
      const fetchedFriends = await getFriends(this.userId);
      
      // For each friend, fetch their net balance from the backend
      const friendsWithBalance = await Promise.all(
        fetchedFriends.map(async (friend: any) => {
          let netBalance = 0;
          try {
            const response = await expenseAPI.getFriendExpenses(this.userId!, friend._id);
            netBalance = response.data.netBalance || 0;
          } catch (e) {
            console.error('Error fetching net balance for friend', friend._id, e);
          }
          let status: Friend['status'] = 'no expenses';
          if (netBalance > 0) status = 'owes you';
          else if (netBalance < 0) status = 'you owe';
          return {
            id: friend._id,
            name: friend.name,
            balance: Math.abs(netBalance),
            status,
            netBalance,
            avatar: { backgroundColor: '#8E8E93' },
          };
        })
      );

      const freshData: FriendData = {
        friends: friendsWithBalance,
        lastSync: Date.now()
      };

      // Check if data has actually changed
      if (this.hasDataChanged(freshData)) {
        console.log(`📊 Friends data changed, updating listeners`);
        this.cache = freshData;
        this.notifyListeners(freshData);
      } else {
        console.log(`📊 No friends data change, skipping update`);
      }
    } catch (error) {
      console.error('Error checking friends updates:', error);
    }
  }

  // Check if data has actually changed
  private hasDataChanged(newData: FriendData): boolean {
    if (!this.cache) return true;
    
    // Check if friends count changed
    if (this.cache.friends.length !== newData.friends.length) {
      console.log(`👥 Friends count changed: ${this.cache.friends.length} → ${newData.friends.length}`);
      return true;
    }
    
    // Deep comparison of friends data
    const oldString = JSON.stringify({
      friends: this.cache.friends.map(f => ({ 
        id: f.id, 
        name: f.name, 
        balance: f.balance, 
        status: f.status, 
        netBalance: f.netBalance 
      }))
    });
    
    const newString = JSON.stringify({
      friends: newData.friends.map(f => ({ 
        id: f.id, 
        name: f.name, 
        balance: f.balance, 
        status: f.status, 
        netBalance: f.netBalance 
      }))
    });
    
    return oldString !== newString;
  }

  // Subscribe to data changes
  subscribe(callback: (data: FriendData) => void) {
    this.listeners.add(callback);
    
    // Return cached data immediately if available
    if (this.cache) {
      callback(this.cache);
    }
    
    return () => this.unsubscribe(callback);
  }

  // Unsubscribe from data changes
  unsubscribe(callback: (data: FriendData) => void) {
    this.listeners.delete(callback);
  }

  // Notify listeners of data changes
  private notifyListeners(data: FriendData) {
    this.listeners.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('Error in friends listener:', error);
      }
    });
  }

  // Force immediate update
  async forceUpdate() {
    if (!this.userId) return;
    
    console.log(`🔄 Force updating friends`);
    await this.checkForUpdates();
  }

  // Get cached data
  getCachedData() {
    return this.cache;
  }

  // Clear cache
  clearCache() {
    this.cache = null;
  }

  // Cleanup
  cleanup() {
    this.stopPolling();
    this.listeners.clear();
    this.cache = null;
    this.userId = null;
  }
}

export default new FriendsDataService(); 