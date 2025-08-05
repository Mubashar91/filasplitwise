import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getFriends } from '../../Api/api/friend';

interface Friend {
  id: string;
  name: string;
  avatarColor: string;
}

const AddGroupMembersScreen = ({ onBack, onDone }: {
  onBack?: () => void,
  onDone?: (selected: Friend[]) => void,
}) => {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFriends = async () => {
      try {
        const userId = '687e3fc63906e6eb502e072b'; // TODO: Replace with real userId
        const data = await getFriends(userId);
        // Map backend data to Friend interface
        const mapped = data.map((f: any) => ({
          id: f._id,
          name: f.name,
          avatarColor: '#b0bec5', // You can randomize or use a color util if you want
        }));
        setFriends(mapped);
      } catch (error) {
        setFriends([]);
      } finally {
        setLoading(false);
      }
    };
    fetchFriends();
  }, []);

  const filteredFriends = friends.filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase())
  );

  const toggleSelect = (id: string) => {
    setSelected(sel => sel.includes(id) ? sel.filter(sid => sid !== id) : [...sel, id]);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#219a6f" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={28} color="#222" />
        </TouchableOpacity>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Enter name, email, or phone #"
          style={styles.searchInput}
          placeholderTextColor="#757575"
        />
      </View>
      {/* Add new contact row */}
      <TouchableOpacity style={styles.addContactRow} accessibilityLabel="Add a new contact to Splitwise">
        <View style={styles.addContactAvatar}>
          <MaterialIcons name="person-add" size={28} color="#219a6f" />
        </View>
        <Text style={styles.addContactText}>Add a new contact to Splitwise</Text>
      </TouchableOpacity>
      {/* Divider */}
      <View style={styles.divider} />
      {/* Section label */}
      <Text style={[styles.sectionLabel, { fontWeight: 'bold', color: '#222' }]}>Friends on Splitwise</Text>
      {/* Friends list */}
      <FlatList
        data={filteredFriends}
        keyExtractor={item => item.id}
        renderItem={({ item }) => {
          const isSelected = selected.includes(item.id);
          return (
            <TouchableOpacity
              style={[styles.friendRow, isSelected && styles.friendRowSelected]}
              onPress={() => toggleSelect(item.id)}
              accessibilityLabel={`Select friend ${item.name}`}
            >
              <View style={[styles.friendAvatar, { backgroundColor: item.avatarColor }]}> 
                <Text style={styles.avatarLetter}>{item.name.charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={styles.friendName}>{item.name}</Text>
              {isSelected && (
                <MaterialIcons name="check-circle" size={22} color="#219a6f" style={{ marginLeft: 8 }} />
              )}
            </TouchableOpacity>
          );
        }}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
      />
      {/* Done button */}
      <TouchableOpacity style={styles.doneButton} onPress={() => onDone && onDone(friends.filter(f => selected.includes(f.id)))} accessibilityLabel="Done selecting group members">
        <Text style={styles.doneButtonText}>Done</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 16,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 18,
    borderBottomWidth: 1.5,
    borderBottomColor: '#219a6f',
    color: '#222',
    paddingVertical: 6,
  },
  addContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 8,
  },
  addContactAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e0f2f1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  addContactText: {
    fontSize: 17,
    color: '#222',
    fontWeight: '400',
  },
  sectionLabel: {
    fontSize: 15,
    color: '#757575',
    fontWeight: 'bold',
    marginLeft: 20,
    marginBottom: 8,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f2f2f2',
  },
  friendAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#b0bec5',
    marginRight: 16,
  },
  friendName: {
    fontSize: 17,
    color: '#222',
    fontWeight: '400',
    flex: 1,
  },
  doneButton: {
    backgroundColor: '#219a6f',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    margin: 20,
    elevation: 2,
  },
  doneButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginHorizontal: 16,
    marginVertical: 8,
  },
  avatarLetter: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
    textAlign: 'center',
  },
  friendRowSelected: {
    backgroundColor: '#f2fef7',
  },
});

export default AddGroupMembersScreen; 