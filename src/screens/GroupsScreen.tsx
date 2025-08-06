import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, ActivityIndicator, Image, Animated } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserGroups, deleteGroup } from '../../Api/api/group';
import { expenseAPI } from '../utils/api';
import CreateGroupForm from '../components/CreateGroupForm';
import AddGroupMembersScreen from './AddGroupMembersScreen';
import GroupDetailsScreen from './Groups/GroupDetailsScreen';
import { useFocusEffect } from '@react-navigation/native';
import groupsDataService from '../services/groupsDataService';

interface Group {
  _id: string;
  name: string;
  type: string;
  image?: string;
  members: any[];
  createdBy?: string;
}

const GroupsScreen = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateGroupForm, setShowCreateGroupForm] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [pendingGroup, setPendingGroup] = useState<Group | null>(null);
  const [userId, setUserId] = useState<string>('');
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [groupBalances, setGroupBalances] = useState<{ [groupId: string]: number }>({});
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);
  const fadeAnim = useMemo(() => new Animated.Value(0), []);
  const slideAnim = useMemo(() => new Animated.Value(50), []);

  const fetchUserAndGroups = async () => {
    console.log('Fetching groups from backend...');
    try {
      // Get the current user's ID from AsyncStorage
      const userData = await AsyncStorage.getItem('userData');
      if (!userData) {
        console.log('No user data found in AsyncStorage');
        setLoading(false);
        return;
      }

      const user = JSON.parse(userData);
      const currentUserId = user.id || user._id;
      console.log('Current user ID:', currentUserId);
      setUserId(currentUserId);

      if (currentUserId) {
        const result = await getUserGroups(currentUserId);
        console.log('getUserGroups result:', result);
        if (result.success) {
          // Use all groups returned from backend (no additional filtering needed)
          const userGroups = result.data;
          console.log('Setting groups:', userGroups);
          setGroups(userGroups);
          console.log('Groups state updated:', userGroups);

          // Fetch balances for all groups
          const balancesObj: { [groupId: string]: number } = {};
          await Promise.all(userGroups.map(async (group: Group) => {
            try {
              const response = await expenseAPI.getGroupBalances(group._id, currentUserId);
              const data = response.data;
              console.log(`Balance response for group ${group._id}:`, data);
              
              if (data.success && Array.isArray(data.balances)) {
                // Try to find the user's balance in the balances array
                const userBalance = data.balances.find((b: any) => 
                  String(b.userId) === String(currentUserId) || 
                  String(b.id) === String(currentUserId)
                );
                balancesObj[group._id] = userBalance ? userBalance.balance : 0;
                console.log(`Found balance for group ${group._id}:`, userBalance);
              } else if (data.success && Array.isArray(data.data)) {
                // Fallback to data array
                const userBalance = data.data.find((b: any) => 
                  String(b.userId) === String(currentUserId) || 
                  String(b.id) === String(currentUserId)
                );
                balancesObj[group._id] = userBalance ? userBalance.balance : 0;
                console.log(`Found balance (fallback) for group ${group._id}:`, userBalance);
              } else {
                balancesObj[group._id] = 0;
                console.log(`No balance data found for group ${group._id}`);
              }
            } catch (e) {
              console.error(`Error fetching balance for group ${group._id}:`, e);
              balancesObj[group._id] = 0;
            }
          }));
          console.log('Final groupBalances:', balancesObj);
          setGroupBalances(balancesObj);
        }
      }
    } catch (error) {
      console.error('Error fetching groups:', error);
    } finally {
      setLoading(false);
    }
  };

  // Smart data updates - automatic updates when groups or balances change
  useEffect(() => {
    // Get user ID and start smart polling
    const initializeSmartPolling = async () => {
      const userData = await AsyncStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        const currentUserId = user.id || user._id;
        setUserId(currentUserId);
        
        if (currentUserId) {
          // Start smart polling for groups
          groupsDataService.startSmartPolling(currentUserId);
        }
      }
    };

    initializeSmartPolling();

    // Subscribe to groups data updates
    const unsubscribe = groupsDataService.subscribe((data) => {
      if (data) {
        console.log('⚡ Groups data update received');
        setGroups(data.groups);
        setGroupBalances(data.balances);
        setLoading(false);
      }
    });

    // Initial data fetch
    fetchUserAndGroups();

    return () => {
      unsubscribe();
      groupsDataService.stopPolling();
    };
  }, []);

  // Keep useFocusEffect for manual refresh when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('GroupsScreen focused, checking for updates...');
      if (userId) {
        groupsDataService.forceUpdate();
      }
    }, [userId])
  );

  // Animation effect when groups data loads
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

  const handleGroupCreated = async (newGroup: Group) => {
    setShowCreateGroupForm(false);
    console.log('💰 Group created, triggering smart update...');
    
    // Force immediate update using smart data service
    if (userId) {
      await groupsDataService.forceUpdate();
    }
  };

  const handleMembersAdded = (members: any[]) => {
    if (pendingGroup) {
      setGroups(prev => 
        prev.map(g => 
          g._id === pendingGroup._id ? { ...g, members } : g
        )
      );
      setShowAddMembers(false);
      setPendingGroup(null);

      // Re-fetch balances for all groups after adding members
      const balancesObj: { [groupId: string]: number } = {};
      groups.forEach(group => {
        if (group._id === pendingGroup._id) {
          group.members = members; // Update local state
        }
      });
      Promise.all(groups.map(async (group: Group) => {
        try {
          const response = await expenseAPI.getGroupBalances(group._id, userId);
          const data = response.data;
          if (data.success && Array.isArray(data.data)) {
            const userBalance = data.data.find((b: any) => b.id === userId);
            balancesObj[group._id] = userBalance ? userBalance.balance : 0;
          }
        } catch (e) {
          balancesObj[group._id] = 0;
        }
      })).then(() => {
        setGroupBalances(balancesObj);
      });
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    setDeletingGroupId(groupId);
    try {
      await deleteGroup(groupId);
      console.log('🗑️ Group deleted, triggering smart update...');
      
      // Force immediate update using smart data service
      if (userId) {
        await groupsDataService.forceUpdate();
      }
    } catch (error) {
      console.error('Failed to delete group', error);
    } finally {
      setDeletingGroupId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#219a6f" />
      </View>
    );
  }

  if (selectedGroup) {
    return (
      <GroupDetailsScreen group={selectedGroup} onBack={() => setSelectedGroup(null)} />
    );
  }

  if (showCreateGroupForm) {
    return (
      <CreateGroupForm 
        onDone={handleGroupCreated} 
        onCancel={() => setShowCreateGroupForm(false)} 
      />
    );
  }

  if (showAddMembers && pendingGroup) {
    return (
      <AddGroupMembersScreen 
        onBack={() => setShowAddMembers(false)} 
        onDone={handleMembersAdded} 
      />
    );
  }

  console.log('Current userId:', userId);
  console.log('groupBalances', groupBalances);
  // Only render group list if userId is set
  if (!userId) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#219a6f" /></View>;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fa" />

      {/* Header Section */}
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
            Your Groups
          </Text>
          <Text style={{ fontSize: 14, color: '#666', marginTop: 2 }}>
            {groups.length} {groups.length === 1 ? 'group' : 'groups'} • Manage expenses together
          </Text>
        </View>
      </Animated.View>

      {/* Groups List */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {groups.length === 0 ? (
          <Animated.View 
            style={[
              styles.emptyState,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }
            ]}
          >
            <MaterialIcons name="group-outline" size={64} color="#ccc" style={{ marginBottom: 16 }} />
            <Text style={styles.noGroupsText}>No groups yet</Text>
            <Text style={{ fontSize: 14, color: '#999', textAlign: 'center', marginTop: 8 }}>
              Create a group to start splitting expenses with friends
            </Text>
          </Animated.View>
        ) : (
          groups.map((group) => {
            const balance = groupBalances[group._id] || 0;
            console.log(`Group ${group.name} (${group._id}) balance:`, balance);
            return (
              <Animated.View
                key={group._id}
                style={{
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                }}
              >
                <View style={styles.groupItem}>
                  <TouchableOpacity 
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} 
                    onPress={() => setSelectedGroup(group)} 
                    activeOpacity={0.7}
                  >
                    <View style={styles.groupIcon}>
                      {group.image ? (
                        <Image source={{ uri: group.image }} style={styles.groupImage} />
                      ) : (
                        <MaterialIcons 
                          name={
                            group.type === 'Trip' ? 'flight' : 
                            group.type === 'Home' ? 'home' : 
                            group.type === 'Couple' ? 'favorite-border' : 
                            'view-list'
                          } 
                          size={28} 
                          color="#fff" 
                        />
                      )}
                    </View>
                    <View style={styles.groupInfo}>
                      <Text style={styles.groupName}>{group.name}</Text>
                      <Text style={styles.groupType}>{group.type}</Text>
                      <Text style={styles.membersCount}>
                        {group.members?.length || 0} {group.members?.length === 1 ? 'member' : 'members'}
                      </Text>
                    </View>
                    <View style={styles.balanceContainer}>
                      <Text style={[
                        styles.balanceText,
                        { 
                          color: balance > 0 ? '#219a6f' : 
                                balance < 0 ? '#e53935' : '#888'
                        }
                      ]}>
                        {balance > 0 ? 'You are owed' : 
                         balance < 0 ? 'You owe' : 'Settled'}
                      </Text>
                      <Text style={[
                        styles.balanceAmount,
                        { 
                          color: balance > 0 ? '#219a6f' : 
                                balance < 0 ? '#e53935' : '#888'
                        }
                      ]}>
                        ${Math.abs(balance).toFixed(2)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDeleteGroup(group._id)}
                    disabled={deletingGroupId === group._id}
                    activeOpacity={0.7}
                  >
                    {deletingGroupId === group._id ? (
                      <ActivityIndicator size="small" color="#e53935" />
                    ) : (
                      <MaterialIcons name="delete-outline" size={22} color="#e53935" />
                    )}
                  </TouchableOpacity>
                </View>
              </Animated.View>
            );
          })
        )}

        {/* Add Group Button */}
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          <TouchableOpacity 
            style={styles.addButton} 
            onPress={() => setShowCreateGroupForm(true)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="group-add" size={22} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.addButtonText}>Create new group</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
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
  overallText: {
    fontSize: 18,
    color: '#333',
    fontWeight: '600',
  },
  list: {
    flex: 1,
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  noGroupsText: {
    fontSize: 18,
    color: '#666',
    fontWeight: '500',
    textAlign: 'center',
  },
  groupItem: {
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
  groupIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#3b5b75',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    overflow: 'hidden',
  },
  groupImage: {
    width: '100%',
    height: '100%',
  },
  groupInfo: {
    flex: 1,
    marginRight: 12,
  },
  groupName: {
    fontSize: 17,
    color: '#333',
    fontWeight: '600',
    marginBottom: 2,
  },
  groupType: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  membersCount: {
    fontSize: 13,
    color: '#219a6f',
    fontWeight: '500',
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
    fontSize: 16,
    fontWeight: '700',
  },
  addButton: {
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
  addButtonText: {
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
  deleteBtnText: {
    color: '#e74c3c',
    fontSize: 15,
    fontWeight: 'bold',
  },
});

export default GroupsScreen;