import AsyncStorage from '@react-native-async-storage/async-storage';
import { userAPI, groupAPI, expenseAPI } from '../utils/api';

interface DataCache {
  data: any;
  timestamp: number;
  version: number;
  lastExpenseCount: number;
}

class SmartDataService {
  private cache: Map<string, DataCache> = new Map();
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private pollingIntervals: Map<string, NodeJS.Timeout> = new Map();
  private isFetching: Map<string, boolean> = new Map();
  private lastExpenseCounts: Map<string, number> = new Map();

  constructor() {
    console.log('🚀 Smart Data Service initialized');
  }

  // Start smart polling for a group
  startSmartPolling(groupId: string, userId: string) {
    // Stop existing polling if any
    this.stopPolling(groupId);

    // Start polling every 5 seconds (much faster than 2 minutes)
    const interval = setInterval(async () => {
      if (this.isFetching.get(groupId)) return; // Don't fetch if already fetching
      
      this.isFetching.set(groupId, true);
      try {
        await this.checkForUpdates(groupId, userId);
      } catch (error) {
        console.error(`❌ Smart polling failed for group ${groupId}:`, error);
      } finally {
        this.isFetching.set(groupId, false);
      }
    }, 5000); // 5 seconds

    this.pollingIntervals.set(groupId, interval);
    console.log(`🔄 Started smart polling for group ${groupId}`);
  }

  // Stop polling for a group
  stopPolling(groupId: string) {
    const interval = this.pollingIntervals.get(groupId);
    if (interval) {
      clearInterval(interval);
      this.pollingIntervals.delete(groupId);
      console.log(`⏹️ Stopped polling for group ${groupId}`);
    }
  }

  // Check for updates and only notify if data changed
  private async checkForUpdates(groupId: string, userId: string) {
    try {
      const [membersRes, balancesRes, transactionsRes] = await Promise.allSettled([
        groupAPI.getGroupMembers(groupId),
        expenseAPI.getGroupBalances(groupId, userId),
        expenseAPI.getExpensesByGroup(groupId, userId)
      ]);

      const freshData = {
        members: this.extractMembers(membersRes),
        balances: this.extractBalances(balancesRes),
        transactions: this.extractTransactions(transactionsRes),
        lastSync: Date.now()
      };

      // Check if data has actually changed
      if (this.hasDataChanged(groupId, freshData)) {
        console.log(`📊 Data changed for group ${groupId}, updating listeners`);
        
        // Update cache
        this.cache.set(groupId, {
          data: freshData,
          timestamp: Date.now(),
          version: (this.cache.get(groupId)?.version || 0) + 1,
          lastExpenseCount: freshData.transactions.length
        });

        // Notify listeners
        this.notifyListeners(groupId, freshData);
      } else {
        console.log(`📊 No data change for group ${groupId}, skipping update`);
      }
    } catch (error) {
      console.error(`Error checking updates for group ${groupId}:`, error);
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

  // Check if data has actually changed
  private hasDataChanged(groupId: string, newData: any): boolean {
    const cachedData = this.cache.get(groupId);
    if (!cachedData) return true;
    
    // Check if expense count changed (most common change)
    const oldExpenseCount = cachedData.lastExpenseCount || 0;
    const newExpenseCount = newData.transactions.length;
    
    if (oldExpenseCount !== newExpenseCount) {
      console.log(`💰 Expense count changed: ${oldExpenseCount} → ${newExpenseCount}`);
      return true;
    }
    
    // Deep comparison of all data
    const oldString = JSON.stringify({
      members: cachedData.data.members,
      balances: cachedData.data.balances,
      transactions: cachedData.data.transactions
    });
    
    const newString = JSON.stringify({
      members: newData.members,
      balances: newData.balances,
      transactions: newData.transactions
    });
    
    return oldString !== newString;
  }

  // Subscribe to data changes
  subscribe(groupId: string, callback: (data: any) => void) {
    if (!this.listeners.has(groupId)) {
      this.listeners.set(groupId, new Set());
    }
    this.listeners.get(groupId)!.add(callback);
    
    // Return cached data immediately if available
    const cachedData = this.cache.get(groupId);
    if (cachedData) {
      callback(cachedData.data);
    }
    
    return () => this.unsubscribe(groupId, callback);
  }

  // Unsubscribe from data changes
  unsubscribe(groupId: string, callback: (data: any) => void) {
    const listeners = this.listeners.get(groupId);
    if (listeners) {
      listeners.delete(callback);
      
      // If no more listeners, stop polling
      if (listeners.size === 0) {
        this.stopPolling(groupId);
        this.listeners.delete(groupId);
        this.cache.delete(groupId);
      }
    }
  }

  // Notify listeners of data changes
  private notifyListeners(groupId: string, data: any) {
    const listeners = this.listeners.get(groupId);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${groupId} listener:`, error);
        }
      });
    }
  }

  // Force immediate update for a group
  async forceUpdate(groupId: string, userId: string) {
    console.log(`🔄 Force updating group ${groupId}`);
    await this.checkForUpdates(groupId, userId);
  }

  // Get cached data
  getCachedData(groupId: string) {
    return this.cache.get(groupId)?.data;
  }

  // Clear cache for a specific group
  clearCache(groupId: string) {
    this.cache.delete(groupId);
  }

  // Clear all cache
  clearAllCache() {
    this.cache.clear();
  }

  // Cleanup all polling
  cleanup() {
    this.pollingIntervals.forEach((interval, groupId) => {
      clearInterval(interval);
    });
    this.pollingIntervals.clear();
    this.listeners.clear();
    this.cache.clear();
    this.isFetching.clear();
  }
}

export default new SmartDataService(); 