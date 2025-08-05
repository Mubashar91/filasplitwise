import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import ExpenseForm from './ExpenseForm';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFriends } from '../../Api/api/friend';
import { getUserGroups } from '../../Api/api/group';
import { createExpense } from '../../Api/api/expense';
import { groupAPI } from '../utils/api';

interface PersonOrGroup {
  id: string;
  name: string;
  type: 'friend' | 'group';
  icon?: string;
  members?: Array<{ id: string; name: string }>;
}

interface AddExpenseProps {
  onBack: () => void;
  onExpenseAdded: (expense: any) => void;
}

const AddExpense: React.FC<AddExpenseProps> = ({ onBack, onExpenseAdded }) => {
  const [friends, setFriends] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<PersonOrGroup | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const fetchFriendsAndGroups = async () => {
      const userData = await AsyncStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        const userId = user.id || user._id;
        setUserId(userId || null);
        if (userId) {
          // Fetch friends
          const fetchedFriends = await getFriends(userId);
          setFriends(Array.isArray(fetchedFriends) ? fetchedFriends : (fetchedFriends.data || []));
          // Fetch groups
          const fetchedGroups = await getUserGroups(userId);
          setGroups(Array.isArray(fetchedGroups) ? fetchedGroups : (fetchedGroups.data || []));
        }
      }
    };
    fetchFriendsAndGroups();
  }, []);

  // Filter groups and friends based on search
  const filteredGroups = groups.filter(group => 
    group.name && group.name.toLowerCase().includes(search.toLowerCase())
  );
  
  const filteredFriends = friends.filter(friend => 
    friend.name && friend.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelectItem = async (item: any, type: 'friend' | 'group') => {
    if (type === 'group') {
      // Fetch group details from backend for member names
      try {
        const res = await groupAPI.getGroupMembers(item._id || item.id);
        // Prefer memberMeta for member list
        let members = [];
        if (Array.isArray(res.data.memberMeta) && res.data.memberMeta.length > 0) {
          members = res.data.memberMeta.map((m: any) => ({
            id: m.id || m._id,
            name: m.name || m.email || 'Unnamed'
          }));
        } else if (Array.isArray(res.data.members) || Array.isArray(res.data.friends)) {
          // Combine users and friends if memberMeta is missing
          const userMembers = (res.data.members || []).map((m: any) => ({
            id: m._id || m.id,
            name: m.name || m.email || 'Unnamed'
          }));
          const friendMembers = (res.data.friends || []).map((m: any) => ({
            id: m._id || m.id,
            name: m.name || m.email || 'Unnamed'
          }));
          members = [...userMembers, ...friendMembers];
        } else {
          // fallback to local group data if fetch fails
          members = (item.members || []).map((m: any) => ({ id: m._id || m.id, name: m.name || m.email || 'Unnamed' }));
        }
        const groupItem: PersonOrGroup = {
          id: item._id || item.id,
          name: item.name,
          type: 'group',
          members
        };
        console.log('Selected group for AddExpense:', groupItem);
        setSelectedItem(groupItem);
      } catch (e) {
        // fallback to local group data if fetch fails
        const fallbackMembers = (item.members || []).map((m: any) => ({ id: m._id || m.id, name: m.name || m.email || 'Unnamed' }));
        const groupItem: PersonOrGroup = {
          id: item._id || item.id,
          name: item.name,
          type: 'group',
          members: fallbackMembers
        };
        console.log('Selected group (fallback) for AddExpense:', groupItem);
        setSelectedItem(groupItem);
      }
    } else {
      setSelectedItem({
        id: item._id || item.id,
        name: item.name || item.email || 'Unnamed',
        type: 'friend'
      });
    }
  };

  const handleSubmitExpense = async (expenseData: any) => {
    try {
      console.log('Submitting expense:', expenseData);
      if (selectedItem?.type === 'group') {
        await createExpense({
          ...expenseData,
          groupId: selectedItem.id,
          splitType: expenseData.splitType || 'equally',
        });
      } else if (selectedItem?.type === 'friend') {
        await createExpense({
          ...expenseData,
          friendId: selectedItem.id,
          splitType: expenseData.splitType || 'equally',
        });
      }
    onExpenseAdded(expenseData);
    onBack(); // Close the modal after submission
    } catch (error) {
      console.error('Error submitting expense:', error);
      // Optionally show an error message to the user
    }
  };

  // If an item is selected, show the ExpenseForm
  if (selectedItem && userId) {
    console.log('ExpenseForm selectedItem:', selectedItem);
    return (
      <ExpenseForm 
        selectedItem={selectedItem}
        userId={userId}
        onBack={() => setSelectedItem(null)}
        onSubmit={handleSubmitExpense}
      />
    );
  }

  // Otherwise, show the selection screen
  return (
    <View style={[styles.container, { backgroundColor: '#f6f8fa' }]}> 
      {/* Header with back button and search bar */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onBack} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={28} color="#222" />
        </TouchableOpacity>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Add expense"
          style={styles.searchInput}
          placeholderTextColor="#999"
        />
      </View>

      {/* Groups Section */}
      {filteredGroups.length > 0 && (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, marginLeft: 20, marginBottom: 2 }}>
            <MaterialIcons name="group" size={20} color="#2196F3" style={{ marginRight: 6 }} />
            <Text style={[styles.sectionLabel, { marginTop: 0, color: '#2196F3' }]}>Groups</Text>
          </View>
          <FlatList
            data={filteredGroups}
            keyExtractor={(item, index) => `group-${item._id || item.id}-${index}`}
            contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 8 }}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            renderItem={({ item }) => (
              <TouchableOpacity onPress={() => handleSelectItem(item, 'group')} activeOpacity={0.85}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#fff',
                  borderRadius: 16,
                  paddingVertical: 16,
                  paddingHorizontal: 18,
                  elevation: 3,
                  shadowColor: '#2196F3',
                  shadowOpacity: 0.10,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  marginBottom: 2,
                }}>
                  <View style={styles.groupAvatar}>
                    {item.icon ? (
                      <MaterialIcons name={item.icon} size={24} color="#fff" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>{item.name ? item.name.charAt(0).toUpperCase() : 'G'}</Text>
                    )}
                  </View>
                  <Text style={{ fontSize: 18, color: '#222', fontWeight: 'bold' }}>{item.name}</Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </>
      )}

      {/* Friends Section */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, marginLeft: 20, marginBottom: 2 }}>
        <MaterialIcons name="person" size={20} color="#9E9E9E" style={{ marginRight: 6 }} />
        <Text style={[styles.sectionLabel, { marginTop: 0, color: '#9E9E9E' }]}>Friends</Text>
      </View>
      <FlatList
        data={filteredFriends}
        keyExtractor={(item, index) => `friend-${item._id || item.id}-${index}`}
        contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 8 }}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => handleSelectItem(item, 'friend')} activeOpacity={0.85}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#fff',
              borderRadius: 16,
              paddingVertical: 16,
              paddingHorizontal: 18,
              elevation: 2,
              shadowColor: '#9E9E9E',
              shadowOpacity: 0.10,
              shadowRadius: 6,
              shadowOffset: { width: 0, height: 2 },
              marginBottom: 2,
            }}>
              <View style={styles.friendAvatar}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>{item.name ? item.name.charAt(0).toUpperCase() : 'F'}</Text>
              </View>
              <Text style={{ fontSize: 18, color: '#222', fontWeight: 'bold' }}>{item.name || item.email || 'Unnamed'}</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No friends found</Text>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#fff' 
  },
  headerRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchInput: { 
    flex: 1, 
    marginLeft: 12, 
    fontSize: 18, 
    color: '#000',
    padding: 8,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  sectionLabel: { 
    marginTop: 16, 
    marginLeft: 20, 
    fontWeight: 'bold', 
    color: '#757575', 
    fontSize: 16 
  },
  listRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 12, 
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  groupAvatar: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: '#2196F3', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 12 
  },
  friendAvatar: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: '#9E9E9E', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 12 
  },
  listText: { 
    fontSize: 17, 
    color: '#222' 
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    marginTop: 20,
    fontSize: 16,
  },
});

export default AddExpense;