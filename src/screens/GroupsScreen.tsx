import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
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
  userId: string;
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

  const fetchUserAndGroups = async () => {
    console.log('Fetching groups from backend...');
    try {
      // Get the current user's ID from AsyncStorage
      const userData = await AsyncStorage.getItem('userData');
      if (!userData) {
        setLoading(false);
        return;
      }

      const user = JSON.parse(userData);
      const currentUserId = user.id || user._id;
      setUserId(currentUserId);

      if (currentUserId) {
        const result = await getUserGroups(currentUserId);
        if (result.success) {
          // Filter groups to show only those created by the current user
          const userGroups = result.data.filter((group: Group) => 
            group.userId === currentUserId || 
            (group.createdBy && group.createdBy === currentUserId)
          );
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
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
   

      {/* Overall Balance Row */}
      <View style={styles.balanceRow}>
        <Text style={styles.overallText}>Your Groups</Text>
      </View>

      {/* Groups List */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {groups.length === 0 ? (
          <Text style={styles.noGroupsText}>No groups yet. Start a new group!</Text>
        ) : (
          groups.map((group) => {
            const balance = groupBalances[group._id] || 0;
            console.log(`Group ${group.name} (${group._id}) balance:`, balance);
            return (
              <View key={group._id} style={styles.groupItem}>
                <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => setSelectedGroup(group)} activeOpacity={0.7}>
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
                        size={36} 
                        color="#fff" 
                      />
                    )}
                  </View>
                  <View style={styles.groupInfo}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    <Text style={styles.groupType}>{group.type}</Text>
                  </View>
                  <View style={{ minWidth: 80, alignItems: 'flex-end' }}>
                    <Text style={{
                      fontWeight: 'bold',
                      color: balance > 0 ? '#219a6f' : balance < 0 ? '#e53935' : '#888',
                      fontSize: 14,
                    }}>
                      {balance > 0 ? `owed ${balance.toFixed(2)}` : balance < 0 ? `owes ${Math.abs(balance).toFixed(2)}` : 'settled'}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDeleteGroup(group._id)}
                  disabled={deletingGroupId === group._id}
                >
                  <Text style={styles.deleteBtnText}>{deletingGroupId === group._id ? 'Deleting...' : 'Delete'}</Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}

        {/* Add Group Button */}
        <TouchableOpacity 
          style={styles.addButton} 
          onPress={() => setShowCreateGroupForm(true)}
        >
          <MaterialIcons name="group-add" size={22} color="#219a6f" style={{ marginRight: 8 }} />
          <Text style={styles.addButtonText}>Create new group</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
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
  list: {
    flex: 1,
    backgroundColor: '#fff',
  },
  noGroupsText: {
    textAlign: 'center',
    color: '#8E8E93',
    marginTop: 24,
    fontSize: 16,
  },
  groupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  groupIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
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
  },
  groupName: {
    fontSize: 16,
    color: '#222',
    fontWeight: '500',
  },
  groupType: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 2,
  },
  membersText: {
    fontSize: 13,
    color: '#219a6f',
    marginTop: 4,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#219a6f',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    marginHorizontal: 32,
    marginTop: 16,
    marginBottom: 20,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  addButtonText: {
    color: '#219a6f',
    fontSize: 16,
    fontWeight: 'bold',
  },
  deleteBtn: {
    marginLeft: 8,
    alignSelf: 'center',
  },
  deleteBtnText: {
    color: '#e74c3c',
    fontSize: 15,
    fontWeight: 'bold',
  },
});

export default GroupsScreen;