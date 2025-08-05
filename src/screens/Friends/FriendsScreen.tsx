import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, ActivityIndicator, TextInput, RefreshControl, AppState } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AddExpense from '../components/AddExpense';
import AddFriend from '../components/AddFriend';
import { getFriends } from '../../Api/api/friend';
import { expenseAPI } from '../utils/api';
import friendsDataService from '../services/friendsDataService';

const FriendsScreen = () => {
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const filterOptions = [
    'All friends',
    'Outstanding balances',
    'Friends you owe',
    'Friends who owe you'
  ];

  interface Friend {
    id: string; // Changed to string to accommodate MongoDB _id
    name: string;
    avatar: { backgroundColor: string };
    balance: number;
    status: 'no expenses' | 'you owe' | 'owes you';
    netBalance: number; // Added for net balance
  }

  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [lastRefreshTime, setLastRefreshTime] = useState<Date>(new Date());
  const [appState, setAppState] = useState(AppState.currentState);

  // Fetch friends and their balances
  const fetchFriends = useCallback(async () => {
    try {
      console.log('🔄 Fetching friends and balances...');
      // TODO: Replace with the actual logged-in user's ID
      const hardcodedUserId = '687e3fc63906e6eb502e072b';
      const fetchedFriends = await getFriends(hardcodedUserId);
      // For each friend, fetch their net balance from the backend
      const friendsWithBalance = await Promise.all(
        fetchedFriends.map(async (friend: any) => {
          let netBalance = 0;
          try {
            const response = await expenseAPI.getFriendExpenses(hardcodedUserId, friend._id);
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
      setFriends(friendsWithBalance);
      setLastRefreshTime(new Date());
      console.log('✅ Friends and balances updated successfully');
    } catch (error) {
      console.error('Failed to fetch friends', error);
      setFriends([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFriends();
    setRefreshing(false);
  }, [fetchFriends]);

  // Initial data fetch
  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  // Smart data updates - automatic updates when friends data changes
  useEffect(() => {
    // Get user ID and start smart polling
    const initializeSmartPolling = async () => {
      // TODO: Replace with the actual logged-in user's ID
      const hardcodedUserId = '687e3fc63906e6eb502e072b';
      
      // Start smart polling for friends
      friendsDataService.startSmartPolling(hardcodedUserId);
    };

    initializeSmartPolling();

    // Subscribe to friends data updates
    const unsubscribe = friendsDataService.subscribe((data) => {
      if (data) {
        console.log('⚡ Friends data update received');
        setFriends(data.friends);
        setLoading(false);
        setLastRefreshTime(new Date());
      }
    });

    // Initial data fetch
    fetchFriends();

    return () => {
      unsubscribe();
      friendsDataService.stopPolling();
    };
  }, []);

  // Focus-based refresh - refresh when app comes back to foreground
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (appState.match(/inactive|background/) && nextAppState === 'active') {
        // App has come to the foreground
        console.log('🔄 App returned to foreground - refreshing friends data...');
        const timeSinceLastRefresh = Date.now() - lastRefreshTime.getTime();
        const MIN_REFRESH_INTERVAL = 5000; // Don't refresh if last refresh was less than 5 seconds ago
        
        if (timeSinceLastRefresh > MIN_REFRESH_INTERVAL && !loading && !refreshing) {
          fetchFriends();
        }
      }
      setAppState(nextAppState);
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, [appState, lastRefreshTime, fetchFriends, loading, refreshing]);

  const handleFriendAdded = (newFriend: any) => {
    console.log('💰 Friend added, triggering smart update...');
    
    // Force immediate update using smart data service
    const hardcodedUserId = '687e3fc63906e6eb502e072b';
    friendsDataService.forceUpdate();
    setShowAddFriend(false);
  };

  const renderFriend = (friend: Friend) => (
    <View key={friend.id} style={styles.friendItem}>
      <View style={[styles.avatar, friend.avatar]} />
      <Text style={styles.friendName}>{friend.name}</Text>
      <View style={styles.friendStatusContainer}>
        <Text style={{
          color: friend.netBalance > 0 ? '#219a6f' : friend.netBalance < 0 ? '#e74c3c' : '#888',
          fontWeight: 'bold',
          fontSize: 16,
        }}>
          {friend.netBalance > 0
            ? `+${friend.netBalance.toFixed(2)}`
            : friend.netBalance < 0
            ? `-${Math.abs(friend.netBalance).toFixed(2)}`
            : '0.00'}
        </Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#219a6f" />
      </View>
    );
  }

  const overallNetBalance = friends.reduce((sum, friend) => sum + (friend.netBalance ?? 0), 0);

  // Filtered friends by search
  const filteredFriends = friends.filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={styles.iconBtn} onPress={() => { console.log('Search icon pressed'); setShowSearch(s => !s); }}>
          <MaterialIcons name="search" size={26} color="#222" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconBtn}>
          <MaterialIcons name="person-add" size={26} color="#222" />
        </TouchableOpacity>
      </View>
      {/* Search Bar - always visible when showSearch is true */}
      {showSearch && (
        <View style={{ backgroundColor: '#fff', zIndex: 10 }}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search friends"
            style={[styles.searchInput, { marginHorizontal: 16, marginBottom: 8 }]}
            placeholderTextColor="#999"
            autoFocus
          />
        </View>
      )}
      {/* Overall Balance Row with Refresh Indicator */}
      <View style={styles.balanceRow}>
        <Text style={styles.overallText}>Overall, {overallNetBalance > 0 ? 'you are owed' : overallNetBalance < 0 ? 'you owe' : 'all settled'}</Text>
        {overallNetBalance !== 0 && (
          <Text style={[
            styles.overallAmount,
            { color: overallNetBalance > 0 ? '#219a6f' : '#e74c3c' }
          ]}>
            ${Math.abs(overallNetBalance).toFixed(2)}
          </Text>
        )}
        <TouchableOpacity style={styles.iconBtn} onPress={onRefresh} disabled={refreshing}>
          <MaterialIcons 
            name="refresh" 
            size={26} 
            color="#222" 
            style={{ 
              transform: [{ rotate: refreshing ? '360deg' : '0deg' }] 
            }} 
          />
        </TouchableOpacity>
      </View>
      
      {/* Last Updated Indicator */}
      <View style={styles.lastUpdatedRow}>
        <Text style={styles.lastUpdatedText}>
          Last updated: {lastRefreshTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
        {refreshing && (
          <ActivityIndicator size="small" color="#219a6f" style={{ marginLeft: 8 }} />
        )}
      </View>
      {/* Friends List */}
      <ScrollView 
        style={styles.friendsList} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#219a6f']} />
        }
      >
        {filteredFriends.filter(f => (f.netBalance ?? 0) !== 0).length === 0 ? (
          <Text style={styles.noExpenses}>All settled up!</Text>
        ) : (
          filteredFriends.filter(f => (f.netBalance ?? 0) !== 0).map(renderFriend)
        )}
        {/* Add more friends button */}
        <TouchableOpacity style={styles.addFriendsButton} onPress={() => setShowAddFriend(true)}>
          <MaterialIcons name="person-add" size={22} color="#219a6f" style={{ marginRight: 8 }} />
          <Text style={styles.addFriendsText}>Add more friends</Text>
        </TouchableOpacity>
      </ScrollView>
      
      {/* Add Expense Modal */}
      {showAddExpense && (
        <View style={styles.modalOverlay}>
          <AddExpense 
            onBack={() => setShowAddExpense(false)}
            onExpenseAdded={() => {
              console.log('💰 Expense added - refreshing friends data...');
              fetchFriends(); // Re-fetch after adding expense!
              setShowAddExpense(false);
            }}
          />
        </View>
      )}

      {/* Add Friend Modal */}
      {showAddFriend && (
        <AddFriend
          onBack={() => setShowAddFriend(false)}
          onDone={handleFriendAdded}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // Removed addButton style as we're using AddExpenseButton component
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.08)',
    zIndex: 1000,
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  iconBtn: {
    marginLeft: 12,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
    backgroundColor: '#fff',
  },
  overallText: {
    fontSize: 18,
    color: '#222',
    fontWeight: '400',
  },
  overallAmount: {
    fontSize: 18,
    color: '#219a6f',
    fontWeight: '600',
    marginLeft: 2,
    marginRight: 8,
  },
  lastUpdatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  lastUpdatedText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  friendsList: {
    flex: 1,
    backgroundColor: '#fff',
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 16,
    backgroundColor: '#bbb',
  },
  friendName: {
    fontSize: 16,
    color: '#222',
    fontWeight: '400',
    flex: 1,
  },
  friendStatusContainer: {
    minWidth: 90,
    alignItems: 'flex-end',
  },
  noExpenses: {
    fontSize: 14,
    color: '#8E8E93',
  },
  owesYou: {
    fontSize: 13,
    color: '#219a6f',
    fontWeight: 'bold',
  },
  owesYouAmount: {
    fontSize: 16,
    color: '#219a6f',
    fontWeight: 'bold',
  },
  youOwe: {
    fontSize: 13,
    color: '#e74c3c',
    fontWeight: 'bold',
  },
  youOweAmount: {
    fontSize: 16,
    color: '#e74c3c',
    fontWeight: 'bold',
  },
  addFriendsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#219a6f',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    marginHorizontal: 32,
    marginTop: 16,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  addFriendsText: {
    color: '#219a6f',
    fontSize: 16,
    fontWeight: 'bold',
  },
  addExpenseButton: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    flexDirection: 'row',
    backgroundColor: '#219a6f',
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 14,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  addExpenseText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 17,
    marginLeft: 10,
  },
  searchInput: {
    height: 50,
    borderColor: '#eee',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 15,
    backgroundColor: '#f5f5f5',
    fontSize: 16,
    color: '#222',
  },
});

export default FriendsScreen;