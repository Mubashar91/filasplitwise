import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserGroups } from '../../Api/api/group';
import { expenseAPI } from '../utils/api';

interface GroupData {
  groups: any[];
  balances: { [groupId: string]: number };
  lastSync: number;
}

class GroupsDataService {
  private cache: GroupData | null = null;
  private listeners: Set<(data: GroupData) => void> = new Set();
  private pollingInterval: NodeJS.Timeout | null = null;
  private isFetching = false;
  private userId: string | null = null;

  constructor() {
    console.log('🚀 Groups Data Service initialized');
  }

  // Start smart polling for groups
  startSmartPolling(userId: string) {
    this.userId = userId;
    this.stopPolling();

    // Start polling every 8 seconds for groups (slightly less frequent than individual groups)
    this.pollingInterval = setInterval(async () => {
      if (this.isFetching) return;
      
      this.isFetching = true;
      try {
        await this.checkForUpdates();
      } catch (error) {
        console.error('❌ Groups polling failed:', error);
      } finally {
        this.isFetching = false;
      }
    }, 8000); // 8 seconds

    console.log(`🔄 Started smart polling for groups (user: ${userId})`);
  }

  // Stop polling
  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      console.log('⏹️ Stopped groups polling');
    }
  }

  // Check for updates and only notify if data changed
  private async checkForUpdates() {
    if (!this.userId) return;

    try {
      // Fetch groups
      const result = await getUserGroups(this.userId);
      if (!result.success) return;

      // Filter groups to show only those created by the current user
      const userGroups = result.data.filter((group: any) => 
        group.userId === this.userId || 
        (group.createdBy && group.createdBy === this.userId)
      );

      // Fetch balances for all groups
      const balancesObj: { [groupId: string]: number } = {};
      await Promise.all(userGroups.map(async (group: any) => {
        try {
          const response = await expenseAPI.getGroupBalances(group._id, this.userId!);
          const data = response.data;
          
          if (data.success && Array.isArray(data.balances)) {
            const userBalance = data.balances.find((b: any) => 
              String(b.userId) === String(this.userId) || 
              String(b.id) === String(this.userId)
            );
            balancesObj[group._id] = userBalance ? userBalance.balance : 0;
          } else if (data.success && Array.isArray(data.data)) {
            const userBalance = data.data.find((b: any) => 
              String(b.userId) === String(this.userId) || 
              String(b.id) === String(this.userId)
            );
            balancesObj[group._id] = userBalance ? userBalance.balance : 0;
          } else {
            balancesObj[group._id] = 0;
          }
        } catch (e) {
          console.error(`Error fetching balance for group ${group._id}:`, e);
          balancesObj[group._id] = 0;
        }
      }));

      const freshData: GroupData = {
        groups: userGroups,
        balances: balancesObj,
        lastSync: Date.now()
      };

      // Check if data has actually changed
      if (this.hasDataChanged(freshData)) {
        console.log(`📊 Groups data changed, updating listeners`);
        this.cache = freshData;
        this.notifyListeners(freshData);
      } else {
        console.log(`📊 No groups data change, skipping update`);
      }
    } catch (error) {
      console.error('Error checking groups updates:', error);
    }
  }

  // Check if data has actually changed
  private hasDataChanged(newData: GroupData): boolean {
    if (!this.cache) return true;
    
    // Check if groups count changed
    if (this.cache.groups.length !== newData.groups.length) {
      console.log(`👥 Groups count changed: ${this.cache.groups.length} → ${newData.groups.length}`);
      return true;
    }
    
    // Check if any balances changed
    for (const groupId in newData.balances) {
      const oldBalance = this.cache.balances[groupId] || 0;
      const newBalance = newData.balances[groupId] || 0;
      if (oldBalance !== newBalance) {
        console.log(`💰 Balance changed for group ${groupId}: ${oldBalance} → ${newBalance}`);
        return true;
      }
    }
    
    // Deep comparison of groups data
    const oldString = JSON.stringify({
      groups: this.cache.groups.map(g => ({ _id: g._id, name: g.name, type: g.type, members: g.members })),
      balances: this.cache.balances
    });
    
    const newString = JSON.stringify({
      groups: newData.groups.map(g => ({ _id: g._id, name: g.name, type: g.type, members: g.members })),
      balances: newData.balances
    });
    
    return oldString !== newString;
  }

  // Subscribe to data changes
  subscribe(callback: (data: GroupData) => void) {
    this.listeners.add(callback);
    
    // Return cached data immediately if available
    if (this.cache) {
      callback(this.cache);
    }
    
    return () => this.unsubscribe(callback);
  }

  // Unsubscribe from data changes
  unsubscribe(callback: (data: GroupData) => void) {
    this.listeners.delete(callback);
  }

  // Notify listeners of data changes
  private notifyListeners(data: GroupData) {
    this.listeners.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('Error in groups listener:', error);
      }
    });
  }

  // Force immediate update
  async forceUpdate() {
    if (!this.userId) return;
    
    console.log(`🔄 Force updating groups`);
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

export default new GroupsDataService(); 