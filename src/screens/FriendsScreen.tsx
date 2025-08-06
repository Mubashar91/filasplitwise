import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, ActivityIndicator, Animated } from 'react-native';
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
  console.log('FriendsScreen rendered with userId:', userId);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const fadeAnim = useMemo(() => new Animated.Value(0), []);
  const slideAnim = useMemo(() => new Animated.Value(50), []);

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

  // Animation effect when friends data loads
  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [loading, fadeAnim, slideAnim]);

  const fetchFriends = useCallback(async () => {
    console.log('fetchFriends called with userId:', userId);
    try {
      if (!userId) {
        console.error('No user ID provided');
        setLoading(false);
        return;
      }
      console.log('Calling getFriends API...');
      const fetchedFriends = await getFriends(userId);
      console.log('getFriends result:', fetchedFriends);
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

  const handleFriendAdded = (_newFriend: any) => {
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
        <View style={[styles.avatar, friend.avatar]}>
          <Text style={styles.avatarText}>
            {friend.name.charAt(0).toUpperCase()}
          </Text>
          {/* Status indicator */}
          <View style={[
            styles.statusIndicator,
            { 
              backgroundColor: (friend.netBalance ?? 0) > 0 ? '#219a6f' : 
                              (friend.netBalance ?? 0) < 0 ? '#e53935' : '#ccc'
            }
          ]} />
        </View>
        <View style={styles.friendInfo}>
          <Text style={styles.friendName}>{friend.name}</Text>
          <Text style={styles.friendStatus}>
            {(friend.netBalance ?? 0) > 0 ? 'Owes you' : 
             (friend.netBalance ?? 0) < 0 ? 'You owe' : 'Settled up'}
          </Text>
        </View>
        <View style={styles.balanceContainer}>
          <Text style={[
            styles.balanceAmount,
            { 
              color: (friend.netBalance ?? 0) > 0 ? '#219a6f' : 
                    (friend.netBalance ?? 0) < 0 ? '#e53935' : '#888'
            }
          ]}>
            ${Math.abs(friend.netBalance ?? 0).toFixed(2)}
          </Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() => handleDeleteFriend(friend.id)}
        disabled={deletingId === friend.id}
        activeOpacity={0.7}
      >
        {deletingId === friend.id ? (
          <ActivityIndicator size="small" color="#e53935" />
        ) : (
          <MaterialIcons name="delete-outline" size={22} color="#e53935" />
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
      <Animated.View 
        style={[
          styles.balanceRow,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.overallText}>
            Overall Balance
          </Text>
          <Text style={{ fontSize: 14, color: '#666', marginTop: 2 }}>
            {overallNetBalance > 0 ? 'You are owed' : overallNetBalance < 0 ? 'You owe' : 'All settled up'}
          </Text>
        </View>
        {overallNetBalance !== 0 && (
          <View style={styles.balanceBadge}>
            <Text style={[
              styles.overallAmount,
              { color: overallNetBalance > 0 ? '#219a6f' : '#e53935' }
            ]}>
              ${Math.abs(overallNetBalance).toFixed(2)}
            </Text>
          </View>
        )}
      </Animated.View>

      {/* Friends List */}
      <ScrollView style={styles.friendsList} showsVerticalScrollIndicator={false}>
        {friends.length === 0 ? (
          <Animated.View 
            style={[
              styles.emptyState,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }
            ]}
          >
            <MaterialIcons name="people-outline" size={64} color="#ccc" style={{ marginBottom: 16 }} />
            <Text style={styles.noExpenses}>No friends found</Text>
            <Text style={{ fontSize: 14, color: '#999', textAlign: 'center', marginTop: 8 }}>
              Add friends to start splitting expenses
            </Text>
          </Animated.View>
        ) : (
          friends.map((friend, _index) => (
            <Animated.View
              key={friend.id}
              style={{
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }}
            >
              {renderFriend(friend)}
            </Animated.View>
          ))
        )}
        
        {/* Add more friends button */}
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          <TouchableOpacity 
            style={styles.addFriendsButton} 
            onPress={() => setShowAddFriend(true)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="person-add" size={22} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.addFriendsText}>Add more friends</Text>
          </TouchableOpacity>
        </Animated.View>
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
          <Animated.View 
            style={[
              styles.detailModalCard,
              {
                opacity: fadeAnim,
                transform: [{ scale: fadeAnim }],
              }
            ]}
          >
            <TouchableOpacity onPress={closeDetail} style={styles.detailCloseBtn}>
              <MaterialIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              <View style={[styles.avatar, { marginBottom: 12, width: 64, height: 64 }, selectedFriend.avatar]}>
                <Text style={[styles.avatarText, { fontSize: 28 }]}>
                  {selectedFriend.name.charAt(0).toUpperCase()}
                </Text>
                <View style={[
                  styles.statusIndicator,
                  { 
                    backgroundColor: (selectedFriend.netBalance ?? 0) > 0 ? '#219a6f' : 
                                    (selectedFriend.netBalance ?? 0) < 0 ? '#e53935' : '#ccc',
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                  }
                ]} />
              </View>
              <Text style={styles.detailTitle}>{selectedFriend.name}</Text>
              {friendDetail && !detailLoading && (
                <View style={styles.detailBalanceContainer}>
                  <Text style={{
                    fontSize: 20,
                    fontWeight: '700',
                    color: (friendDetail.netBalance || 0) > 0 ? '#219a6f' : 
                          (friendDetail.netBalance || 0) < 0 ? '#e53935' : '#888',
                    textAlign: 'center',
                  }}>
                    {(friendDetail.netBalance || 0) > 0
                      ? `Owes you $${(friendDetail.netBalance || 0).toFixed(2)}`
                      : (friendDetail.netBalance || 0) < 0
                      ? `You owe $${Math.abs(friendDetail.netBalance || 0).toFixed(2)}`
                      : 'Settled up'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.detailDivider} />
            <Text style={styles.detailSectionTitle}>All Transactions</Text>
            {detailLoading ? (
              <ActivityIndicator size="large" color="#219a6f" />
            ) : friendDetail && !friendDetail.error ? (
              <ScrollView style={{ maxHeight: 220, width: '100%' }}>
                {!friendDetail.expenses || friendDetail.expenses.length === 0 ? (
                  <Text style={{ color: '#888', textAlign: 'center' }}>No expenses yet</Text>
                ) : (
                  friendDetail.expenses.map((exp: any) => (
                    <View key={exp._id || Math.random()} style={styles.expenseItem}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <Text style={{ fontWeight: '600', fontSize: 16, color: '#333' }}>{exp.description || 'No description'}</Text>
                        <Text style={{ fontWeight: '700', fontSize: 16, color: '#219a6f' }}>${(exp.amount || 0).toFixed(2)}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ fontSize: 14, color: '#666' }}>Paid by:</Text>
                        <Text style={{ fontSize: 14, color: '#333', fontWeight: '500' }}>{exp.paidBy?.name || 'Unknown'}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 14, color: '#666' }}>Share per person:</Text>
                        <Text style={{ fontSize: 14, color: '#333', fontWeight: '500' }}>${(exp.sharePerPerson || (exp.amount || 0) / 2).toFixed(2)}</Text>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            ) : (
              <Text style={{ color: '#e53935', textAlign: 'center' }}>{friendDetail?.error || 'Failed to load details'}</Text>
            )}
          </Animated.View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.15)',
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
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 20,
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  balanceBadge: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  overallText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  overallAmount: {
    fontSize: 18,
    fontWeight: '700',
    marginLeft: 4,
  },
  friendsList: {
    flex: 1,
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    marginBottom: 12,
    borderRadius: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginRight: 16,
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  statusIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#fff',
  },
  friendInfo: {
    flex: 1,
    marginRight: 12,
  },
  friendName: {
    fontSize: 17,
    color: '#333',
    fontWeight: '600',
    marginBottom: 2,
  },
  friendStatus: {
    fontSize: 13,
    color: '#666',
    fontWeight: '400',
  },
  balanceContainer: {
    flexDirection: 'column',
    alignItems: 'flex-end',
    minWidth: 80,
  },
  balanceText: {
    fontSize: 13,
    marginBottom: 2,
  },
  balanceAmount: {
    fontSize: 17,
    fontWeight: '700',
  },
  noExpenses: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    paddingVertical: 40,
    fontStyle: 'italic',
  },
  addFriendsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#219a6f',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 24,
    margin: 20,
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  addFriendsText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteBtn: {
    padding: 10,
    marginLeft: 8,
    backgroundColor: '#ffebee',
    borderRadius: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  detailModalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.25)',
    zIndex: 2000,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailModalCard: {
    width: '90%',
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    elevation: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    alignItems: 'center',
    maxHeight: 480,
  },
  detailCloseBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 10,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    padding: 4,
  },
  detailTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
    color: '#333',
  },
  detailBalanceContainer: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 8,
  },
  detailDivider: {
    width: '100%',
    height: 1,
    backgroundColor: '#e9ecef',
    marginBottom: 16,
  },
  detailSectionTitle: {
    fontWeight: '600',
    marginBottom: 12,
    fontSize: 16,
    color: '#333',
  },
  expenseItem: {
    marginBottom: 16,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#219a6f',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#219a6f',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
});

export default FriendsScreen;