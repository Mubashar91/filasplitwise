import AsyncStorage from '@react-native-async-storage/async-storage';
import { userAPI, groupAPI, expenseAPI } from '../utils/api';

interface DataCache {
  data: any;
  timestamp: number;
  version: number;
}

class BackgroundDataService {
  private cache: Map<string, DataCache> = new Map();
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private backgroundIntervals: Map<string, NodeJS.Timeout> = new Map();
  private isFetching: Map<string, boolean> = new Map();

  constructor() {
    this.initializeBackgroundSync();
  }

  // Initialize background sync for all active groups
  private async initializeBackgroundSync() {
    try {
      const userData = await AsyncStorage.getItem('userData');
      if (!userData) return;

      const user = JSON.parse(userData);
      const userId = user.id || user._id;

      // Get user's groups and start background sync for each
      const groupsResponse = await groupAPI.getUserGroups(userId);
      const groups = groupsResponse.data || [];

      groups.forEach((group: any) => {
        this.startBackgroundSync(`group-${group._id}`, () => this.fetchGroupData(group._id, userId));
      });

      console.log('🔄 Background sync initialized for', groups.length, 'groups');
    } catch (error) {
      console.error('❌ Failed to initialize background sync:', error);
    }
  }

  // Start background sync for a specific key
  startBackgroundSync(key: string, fetchFunction: () => Promise<any>) {
    // Stop existing sync if any
    this.stopBackgroundSync(key);

    // Start new background sync every 2 minutes (much less frequent than 20 seconds)
    const interval = setInterval(async () => {
      if (this.isFetching.get(key)) return; // Don't fetch if already fetching
      
      this.isFetching.set(key, true);
      try {
        const freshData = await fetchFunction();
        this.updateDataIfChanged(key, freshData);
      } catch (error) {
        console.error(`❌ Background fetch failed for ${key}:`, error);
      } finally {
        this.isFetching.set(key, false);
      }
    }, 2 * 60 * 1000); // 2 minutes

    this.backgroundIntervals.set(key, interval);
    console.log(`🔄 Started background sync for ${key}`);
  }

  // Stop background sync for a specific key
  stopBackgroundSync(key: string) {
    const interval = this.backgroundIntervals.get(key);
    if (interval) {
      clearInterval(interval);
      this.backgroundIntervals.delete(key);
      console.log(`⏹️ Stopped background sync for ${key}`);
    }
  }

  // Fetch group data
  private async fetchGroupData(groupId: string, userId: string) {
    try {
      const [membersRes, balancesRes, transactionsRes] = await Promise.allSettled([
        groupAPI.getGroupMembers(groupId),
        expenseAPI.getGroupBalances(groupId, userId),
        expenseAPI.getExpensesByGroup(groupId, userId)
      ]);

      return {
        members: this.extractMembers(membersRes),
        balances: this.extractBalances(balancesRes),
        transactions: this.extractTransactions(transactionsRes),
        lastSync: Date.now()
      };
    } catch (error) {
      console.error('Error fetching group data:', error);
      throw error;
    }
  }

  // Extract members from API response
  private extractMembers(membersRes: PromiseSettledResult<any>) {
    if (membersRes.status === 'fulfilled') {
      const membersData = membersRes.value.data;
      if (membersData.data && Array.isArray(membersData.data)) {
        return membersData.data;
      } else if (membersData.members && Array.isArray(membersData.members)) {
        return membersData.members;
      } else if (Array.isArray(membersData)) {
        return membersData;
      }
    }
    return [];
  }

  // Extract balances from API response
  private extractBalances(balancesRes: PromiseSettledResult<any>) {
    if (balancesRes.status === 'fulfilled') {
      const balancesData = balancesRes.value.data;
      if (balancesData.data && Array.isArray(balancesData.data)) {
        return balancesData.data;
      } else if (Array.isArray(balancesData)) {
        return balancesData;
      }
    }
    return [];
  }

  // Extract transactions from API response
  private extractTransactions(transactionsRes: PromiseSettledResult<any>) {
    if (transactionsRes.status === 'fulfilled') {
      const transactionsData = transactionsRes.value;
      if (transactionsData.data && transactionsData.data.data && Array.isArray(transactionsData.data.data)) {
        return transactionsData.data.data;
      } else if (transactionsData.data && Array.isArray(transactionsData.data)) {
        return transactionsData.data;
      } else if (Array.isArray(transactionsData)) {
        return transactionsData;
      }
    }
    return [];
  }

  // Update data only if it has changed
  private updateDataIfChanged(key: string, newData: any) {
    const cachedData = this.cache.get(key);
    
    // Check if data has actually changed
    if (this.hasDataChanged(cachedData?.data, newData)) {
      console.log(`📊 Data changed for ${key}, updating listeners`);
      
      // Update cache
      this.cache.set(key, {
        data: newData,
        timestamp: Date.now(),
        version: (cachedData?.version || 0) + 1
      });

      // Notify listeners
      this.notifyListeners(key, newData);
    } else {
      console.log(`📊 No data change for ${key}, skipping update`);
    }
  }

  // Check if data has actually changed
  private hasDataChanged(oldData: any, newData: any): boolean {
    if (!oldData) return true;
    
    // Deep comparison of relevant fields
    const oldString = JSON.stringify({
      members: oldData.members,
      balances: oldData.balances,
      transactions: oldData.transactions
    });
    
    const newString = JSON.stringify({
      members: newData.members,
      balances: newData.balances,
      transactions: newData.transactions
    });
    
    return oldString !== newString;
  }

  // Subscribe to data changes
  subscribe(key: string, callback: (data: any) => void) {
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    this.listeners.get(key)!.add(callback);
    
    // Return cached data immediately if available
    const cachedData = this.cache.get(key);
    if (cachedData) {
      callback(cachedData.data);
    }
    
    return () => this.unsubscribe(key, callback);
  }

  // Unsubscribe from data changes
  unsubscribe(key: string, callback: (data: any) => void) {
    const eventListeners = this.listeners.get(key);
    if (eventListeners) {
      eventListeners.delete(callback);
    }
  }

  // Notify listeners of data changes
  private notifyListeners(key: string, data: any) {
    const eventListeners = this.listeners.get(key);
    if (eventListeners) {
      eventListeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${key} listener:`, error);
        }
      });
    }
  }

  // Force fetch data for a specific key
  async forceFetch(key: string, fetchFunction: () => Promise<any>) {
    console.log(`🔄 Force fetching data for ${key}`);
    
    if (this.isFetching.get(key)) {
      console.log(`⏳ Already fetching data for ${key}, skipping`);
      return;
    }
    
    this.isFetching.set(key, true);
    try {
      const freshData = await fetchFunction();
      this.updateDataIfChanged(key, freshData);
    } catch (error) {
      console.error(`❌ Force fetch failed for ${key}:`, error);
    } finally {
      this.isFetching.set(key, false);
    }
  }

  // Get cached data
  getCachedData(key: string) {
    return this.cache.get(key)?.data;
  }

  // Clear cache for a specific key
  clearCache(key: string) {
    this.cache.delete(key);
  }

  // Clear all cache
  clearAllCache() {
    this.cache.clear();
  }

  // Cleanup all background syncs
  cleanup() {
    this.backgroundIntervals.forEach((interval, key) => {
      clearInterval(interval);
    });
    this.backgroundIntervals.clear();
    this.listeners.clear();
    this.cache.clear();
    this.isFetching.clear();
  }
}

export default new BackgroundDataService(); 