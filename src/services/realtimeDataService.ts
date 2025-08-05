import AsyncStorage from '@react-native-async-storage/async-storage';
import { userAPI, groupAPI, expenseAPI } from '../utils/api';
import { API_CONFIG } from '../../config';

interface RealtimeUpdate {
  type: 'expense' | 'member' | 'balance';
  groupId: string;
  data: any;
  timestamp: string;
}

class RealtimeDataService {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private cache: Map<string, any> = new Map();
  private subscribedGroups: Set<string> = new Set();

  constructor() {
    this.initializeWebSocket();
  }

  private initializeWebSocket() {
    try {
      // Connect to WebSocket server
      const wsUrl = API_CONFIG.BASE_URL.replace('http', 'ws').replace('/api', '/ws');
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('🔌 WebSocket connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        
        // Resubscribe to groups after reconnection
        this.subscribedGroups.forEach(groupId => {
          this.subscribeToGroup(groupId);
        });
      };

      this.ws.onmessage = (event) => {
        try {
          const update: RealtimeUpdate = JSON.parse(event.data);
          this.handleRealtimeUpdate(update);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      this.ws.onclose = () => {
        console.log('🔌 WebSocket disconnected');
        this.isConnected = false;
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.isConnected = false;
      };

    } catch (error) {
      console.error('Failed to initialize WebSocket:', error);
      this.fallbackToPolling();
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnection attempts reached, falling back to polling');
      this.fallbackToPolling();
      return;
    }

    this.reconnectAttempts++;
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000); // Max 30 seconds

    console.log(`🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${this.reconnectDelay}ms`);
    
    setTimeout(() => {
      this.initializeWebSocket();
    }, this.reconnectDelay);
  }

  private fallbackToPolling() {
    console.log('🔄 Falling back to polling for real-time updates');
    // Start polling every 10 seconds as fallback
    setInterval(() => {
      this.subscribedGroups.forEach(groupId => {
        this.pollGroupData(groupId);
      });
    }, 10000);
  }

  private subscribeToGroup(groupId: string) {
    if (!this.isConnected || !this.ws) return;

    const message = {
      type: 'subscribe',
      groupId: groupId
    };

    this.ws.send(JSON.stringify(message));
    this.subscribedGroups.add(groupId);
    console.log(`👥 Subscribed to group ${groupId}`);
  }

  private unsubscribeFromGroup(groupId: string) {
    if (!this.isConnected || !this.ws) return;

    const message = {
      type: 'unsubscribe',
      groupId: groupId
    };

    this.ws.send(JSON.stringify(message));
    this.subscribedGroups.delete(groupId);
    console.log(`👋 Unsubscribed from group ${groupId}`);
  }

  private handleRealtimeUpdate(update: RealtimeUpdate) {
    console.log(`📊 Real-time update received:`, update);
    
    const groupKey = `group-${update.groupId}`;
    
    // Update cache with new data
    const currentData = this.cache.get(groupKey) || {};
    const updatedData = {
      ...currentData,
      [update.type]: update.data,
      lastUpdate: update.timestamp
    };
    
    this.cache.set(groupKey, updatedData);
    
    // Notify listeners
    this.notifyListeners(groupKey, updatedData);
  }

  // Subscribe to group updates
  subscribeToGroupUpdates(groupId: string, callback: (data: any) => void) {
    const groupKey = `group-${groupId}`;
    
    if (!this.listeners.has(groupKey)) {
      this.listeners.set(groupKey, new Set());
    }
    this.listeners.get(groupKey)!.add(callback);
    
    // Subscribe to WebSocket updates
    this.subscribeToGroup(groupId);
    
    // Return cached data immediately if available
    const cachedData = this.cache.get(groupKey);
    if (cachedData) {
      callback(cachedData);
    }
    
    return () => {
      this.unsubscribeFromGroupUpdates(groupId, callback);
    };
  }

  // Unsubscribe from group updates
  unsubscribeFromGroupUpdates(groupId: string, callback: (data: any) => void) {
    const groupKey = `group-${groupId}`;
    const listeners = this.listeners.get(groupKey);
    
    if (listeners) {
      listeners.delete(callback);
      
      // If no more listeners, unsubscribe from WebSocket
      if (listeners.size === 0) {
        this.unsubscribeFromGroup(groupId);
        this.listeners.delete(groupKey);
        this.cache.delete(groupKey);
      }
    }
  }

  // Notify listeners of data changes
  private notifyListeners(groupKey: string, data: any) {
    const listeners = this.listeners.get(groupKey);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${groupKey} listener:`, error);
        }
      });
    }
  }

  // Poll group data (fallback method)
  private async pollGroupData(groupId: string) {
    try {
      const userData = await AsyncStorage.getItem('userData');
      if (!userData) return;

      const user = JSON.parse(userData);
      const userId = user.id || user._id;

      const [membersRes, balancesRes, transactionsRes] = await Promise.allSettled([
        groupAPI.getGroupMembers(groupId),
        expenseAPI.getGroupBalances(groupId, userId),
        expenseAPI.getExpensesByGroup(groupId, userId)
      ]);

      const groupData = {
        members: this.extractMembers(membersRes),
        balances: this.extractBalances(balancesRes),
        transactions: this.extractTransactions(transactionsRes),
        lastUpdate: new Date().toISOString()
      };

      const groupKey = `group-${groupId}`;
      const currentData = this.cache.get(groupKey);
      
      // Only update if data has changed
      if (this.hasDataChanged(currentData, groupData)) {
        this.cache.set(groupKey, groupData);
        this.notifyListeners(groupKey, groupData);
      }
    } catch (error) {
      console.error(`Error polling group ${groupId}:`, error);
    }
  }

  // Helper methods for data extraction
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

  private hasDataChanged(oldData: any, newData: any): boolean {
    if (!oldData) return true;
    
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

  // Get connection status
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      subscribedGroups: Array.from(this.subscribedGroups)
    };
  }

  // Force immediate update for a group
  async forceUpdate(groupId: string) {
    console.log(`🔄 Force updating group ${groupId}`);
    await this.pollGroupData(groupId);
  }

  // Cleanup
  cleanup() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.listeners.clear();
    this.cache.clear();
    this.subscribedGroups.clear();
  }
}

export default new RealtimeDataService(); 