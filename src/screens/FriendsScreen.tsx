import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, ActivityIndicator } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AddExpense from '../components/AddExpense';
import AddFriend from '../components/AddFriend';
import { getFriends, deleteFriend } from '../../Api/api/friend';
import { expenseAPI } from '../utils/api';
import { useFocusEffect } from '@react-navigation/native';
import friendsDataService from '../services/friendsDataService';

interface FriendsScreenProps {
  userId: string;
}

const FriendsScreen: React.FC<FriendsScreenProps> = ({ userId }) => {
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);

  interface Friend {
    id: string;
    name: string;
    avatar: { backgroundColor: string };
    balance: number;
    status: 'no expenses' | 'you owe' | 'owes you';
    netBalance?: number;
  }

  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [friendDetail, setFriendDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Smart data updates - automatic updates when friends data changes
  useEffect(() => {
    if (!userId) return;

    // Start smart polling for friends
    friendsDataService.startSmartPolling(userId);

    // Subscribe to friends data updates
    const unsubscribe = friendsDataService.subscribe((data) => {
      if (data) {
        console.log('⚡ Friends data update received');
        setFriends(data.friends);
        setLoading(false);
      }
    });

    // Initial data fetch
    fetchFriends();

    return () => {
      unsubscribe();
      friendsDataService.stopPolling();
    };
  }, [userId]);

  const fetchFriends = useCallback(async () => {
    try {
      if (!userId) {
        console.error('No user ID provided');
        setLoading(false);
        return;
      }
      const fetchedFriends = await getFriends(userId);
      // For each friend, fetch their net balance from the backend
      const friendsWithBalance = await Promise.all(
        fetchedFriends.map(async (friend: any) => {
          let netBalance = 0;
          try {
            const response = await expenseAPI.getFriendExpenses(userId, friend._id);
            // Ensure netBalance is positive when friend owes you, negative when you owe friend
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
    } catch (error) {
      console.error('Failed to fetch friends', error);
      setFriends([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // Keep useFocusEffect for manual refresh when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('FriendsScreen focused, checking for updates...');
      if (userId) {
        friendsDataService.forceUpdate();
      }
    }, [userId])
  );

  const handleFriendAdded = (newFriend: any) => {
    console.log('💰 Friend added, triggering smart update...');
    
    // Force immediate update using smart data service
    if (userId) {
      friendsDataService.forceUpdate();
    }
    setShowAddFriend(false);
  };

  const handleFriendPress = async (friend: Friend) => {
    setSelectedFriend(friend);
    setDetailLoading(true);
    try {
      const response = await expenseAPI.getFriendExpenses(userId, friend.id);
      console.log('Friend detail response:', response.data); // Debug log
      
      // Ensure the response has the expected structure
      const safeData = {
        ...response.data,
        expenses: response.data.expenses || [],
        netBalance: response.data.netBalance || 0,
        status: response.data.status || 'settled'
      };
      
      setFriendDetail(safeData);
    } catch (err) {
      console.error('Error fetching friend details:', err);
      setFriendDetail({ 
        error: 'Failed to fetch details',
        expenses: [],
        netBalance: 0,
        status: 'error'
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeleteFriend = async (friendId: string) => {
    setDeletingId(friendId);
    try {
      await deleteFriend(friendId);
      console.log('🗑️ Friend deleted, triggering smart update...');
      
      // Force immediate update using smart data service
      if (userId) {
        await friendsDataService.forceUpdate();
      }
    } catch (error) {
      console.error('Failed to delete friend', error);
    } finally {
      setDeletingId(null);
    }
  };

  const closeDetail = () => {
    setSelectedFriend(null);
    setFriendDetail(null);
  };

  const renderFriend = (friend: Friend) => (
    <View key={friend.id} style={styles.friendItem}>
      <TouchableOpacity
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
        onPress={() => handleFriendPress(friend)}
        activeOpacity={0.7}
      >
        <View style={[styles.avatar, friend.avatar]} />
        <Text style={styles.friendName}>{friend.name}</Text>
        <View style={styles.balanceContainer}>
          <Text style={[
            styles.balanceText,
            { 
              color: (friend.netBalance ?? 0) > 0 ? '#219a6f' : 
                    (friend.netBalance ?? 0) < 0 ? '#e53935' : '#888'
            }
          ]}>
            {(friend.netBalance ?? 0) > 0 ? 'Owes you ' : 
             (friend.netBalance ?? 0) < 0 ? 'You owe ' : ''}
          </Text>
          <Text style={[
            styles.balanceAmount,
            { 
              color: (friend.netBalance ?? 0) > 0 ? '#219a6f' : 
                    (friend.netBalance ?? 0) < 0 ? '#e53935' : '#888'
            }
          ]}>
            {Math.abs(friend.netBalance ?? 0).toFixed(2)}
          </Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() => handleDeleteFriend(friend.id)}
        disabled={deletingId === friend.id}
      >
        {deletingId === friend.id ? (
          <ActivityIndicator size="small" color="#e53935" />
        ) : (
          <MaterialIcons name="delete" size={22} color="#e53935" />
        )}
      </TouchableOpacity>
    </View>
  );

  const overallNetBalance = friends.reduce((sum, f) => sum + (f.netBalance ?? 0), 0);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#219a6f" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />


      {/* Overall Balance Row */}
      <View style={styles.balanceRow}>
        <Text style={styles.overallText}>
          Overall, {overallNetBalance > 0 ? 'you are owed' : overallNetBalance < 0 ? 'you owe' : 'all settled'}
        </Text>
        {overallNetBalance !== 0 && (
          <Text style={[
            styles.overallAmount,
            { color: overallNetBalance > 0 ? '#219a6f' : '#e53935' }
          ]}>
            ${Math.abs(overallNetBalance).toFixed(2)}
          </Text>
        )}
      </View>

      {/* Friends List */}
      <ScrollView style={styles.friendsList} showsVerticalScrollIndicator={false}>
        {friends.length === 0 ? (
          <Text style={styles.noExpenses}>No friends found.</Text>
        ) : (
          friends.map(renderFriend)
        )}
        
        {/* Add more friends button */}
        <TouchableOpacity 
          style={styles.addFriendsButton} 
          onPress={() => setShowAddFriend(true)}
        >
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
              fetchFriends();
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

      {/* Friend Detail Modal */}
      {selectedFriend && (
        <View style={styles.detailModalOverlay}>
          <View style={styles.detailModalCard}>
            <TouchableOpacity onPress={closeDetail} style={styles.detailCloseBtn}>
              <MaterialIcons name="close" size={28} color="#222" />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <View style={[styles.avatar, { marginBottom: 8, width: 60, height: 60 }, selectedFriend.avatar]} />
              <Text style={styles.detailTitle}>{selectedFriend.name}</Text>
              {friendDetail && !detailLoading && (
                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: (friendDetail.netBalance || 0) > 0 ? '#219a6f' : 
                        (friendDetail.netBalance || 0) < 0 ? '#e53935' : '#888',
                  marginBottom: 4,
                  textAlign: 'center',
                }}>
                  {(friendDetail.netBalance || 0) > 0
                    ? `Owes you $${(friendDetail.netBalance || 0).toFixed(2)}`
                    : (friendDetail.netBalance || 0) < 0
                    ? `You owe $${Math.abs(friendDetail.netBalance || 0).toFixed(2)}`
                    : 'Settled up'}
                </Text>
              )}
            </View>
            <View style={{ width: '100%', borderBottomWidth: 1, borderBottomColor: '#eee', marginBottom: 10 }} />
            <Text style={{ fontWeight: 'bold', marginBottom: 6, fontSize: 16 }}>All Transactions</Text>
            {detailLoading ? (
              <ActivityIndicator size="large" color="#219a6f" />
            ) : friendDetail && !friendDetail.error ? (
              <ScrollView style={{ maxHeight: 220, width: '100%' }}>
                {!friendDetail.expenses || friendDetail.expenses.length === 0 ? (
                  <Text style={{ color: '#888', textAlign: 'center' }}>No expenses yet</Text>
                ) : (
                  friendDetail.expenses.map((exp: any) => (
                    <View key={exp._id || Math.random()} style={styles.expenseItem}>
                      <Text style={{ fontWeight: 'bold', fontSize: 15 }}>{exp.description || 'No description'}</Text>
                      <Text style={{ fontSize: 13, color: '#555' }}>
                        Amount: <Text style={{ color: '#222', fontWeight: 'bold' }}>${(exp.amount || 0).toFixed(2)}</Text>
                      </Text>
                      <Text style={{ fontSize: 13, color: '#555' }}>
                        Paid by: <Text style={{ color: '#222' }}>{exp.paidBy?.name || 'Unknown'}</Text>
                      </Text>
                      <Text style={{ fontSize: 13, color: '#555', marginTop: 2 }}>
                        Share per person: <Text style={{ color: '#222', fontWeight: 'bold' }}>${(exp.sharePerPerson || (exp.amount || 0) / 2).toFixed(2)}</Text>
                      </Text>
                    </View>
                  ))
                )}
              </ScrollView>
            ) : (
              <Text style={{ color: '#e53935', textAlign: 'center' }}>{friendDetail?.error || 'Failed to load details'}</Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  addExpenseButton: {
    flexDirection: 'row',
    backgroundColor: '#219a6f',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    elevation: 2,
  },
  addExpenseText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    marginLeft: 8,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#f7f7f7',
    marginHorizontal: 16,
    borderRadius: 10,
    marginTop: 8,
  },
  overallText: {
    fontSize: 16,
    color: '#222',
    fontWeight: '400',
  },
  overallAmount: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 4,
  },
  friendsList: {
    flex: 1,
    paddingTop: 8,
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 16,
    backgroundColor: '#bbb',
  },
  friendName: {
    fontSize: 16,
    color: '#222',
    fontWeight: '400',
    flex: 1,
  },
  balanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  balanceText: {
    fontSize: 14,
  },
  balanceAmount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  noExpenses: {
    fontSize: 14,
    color: '#8E8E93',
    textAlign: 'center',
    paddingVertical: 20,
  },
  addFriendsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#219a6f',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    margin: 20,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  addFriendsText: {
    color: '#219a6f',
    fontSize: 16,
    fontWeight: 'bold',
  },
  deleteBtn: {
    padding: 8,
    marginLeft: 8,
  },
  detailModalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.12)',
    zIndex: 2000,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailModalCard: {
    width: '92%',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 22,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    alignItems: 'center',
    maxHeight: 440,
  },
  detailCloseBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  expenseItem: {
    marginBottom: 12,
    padding: 10,
    backgroundColor: '#f7f7f7',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
});

export default FriendsScreen;