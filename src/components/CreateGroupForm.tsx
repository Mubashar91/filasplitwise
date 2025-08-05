import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFriends } from '../../Api/api/friend';
import { createGroup } from '../../Api/api/group'; // Make sure this import exists

interface Friend {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  friendUserId: string; // Added this field based on usage in toggleFriendSelection
}

interface CreateGroupFormProps {
  onDone: (group: any) => void;
  onCancel: () => void;
}

const CreateGroupForm: React.FC<CreateGroupFormProps> = ({ onDone, onCancel }) => {
  const [groupName, setGroupName] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [groupImage] = useState('');
  const [loading, setLoading] = useState(false);
  const [friends, setFriends] = useState<Friend[]>([]);
  // Use _id for selection
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);

  useEffect(() => {
    const fetchFriends = async () => {
      setLoadingFriends(true);
      try {
        console.log('Fetching user data from AsyncStorage...');
        const userData = await AsyncStorage.getItem('userData');
        console.log('User data from storage:', userData);
        
        if (userData) {
          const user = JSON.parse(userData);
          const userId = user.id || user._id;
          console.log('Current user ID:', userId);
          
          if (userId) {
            console.log('Calling getFriends API...');
            const response = await getFriends(userId);
            console.log('Friends API response:', response);
            
            // The API returns the friends array directly in the response
            if (Array.isArray(response)) {
              console.log('Friends data:', response);
              setFriends(response);
            } else if (response && Array.isArray(response.data)) {
              // Handle case where friends are in response.data
              console.log('Friends data (nested in response.data):', response.data);
              setFriends(response.data);
            } else {
              console.error('Unexpected response format:', response);
              Alert.alert('Error', 'Received unexpected data format for friends.');
              setFriends([]);
            }
          }
        } else {
          console.warn('No user data found in AsyncStorage');
          Alert.alert('Error', 'User session expired. Please log in again.');
        }
      } catch (error) {
        console.error('Error in fetchFriends:', error);
        Alert.alert('Error', 'An error occurred while loading friends.');
      } finally {
        setLoadingFriends(false);
      }
    };

    fetchFriends();
  }, []);

  const toggleFriendSelection = (friendId: string) => {
    setSelectedFriends(prev =>
      prev.includes(friendId)
        ? prev.filter(id => id !== friendId)
        : [...prev, friendId]
    );
  };

  const handleDone = async () => {
    if (!groupName) {
      Alert.alert('Error', 'Please enter a group name.');
      return;
    }
    if (!selectedType) {
      Alert.alert('Error', 'Please select a group type.');
      return;
    }
    if (selectedFriends.length === 0) {
      Alert.alert('Error', 'Please select at least one friend.');
      return;
    }

    setLoading(true);
    try {
      const userData = await AsyncStorage.getItem('userData');
      const user = userData ? JSON.parse(userData) : null;
      const userId = user?.id || user?._id;

      // Build members array: use friendUserId if exists, else friend._id
      const members = selectedFriends;

      const groupData = {
        name: groupName,
        type: selectedType,
        image: groupImage,
        userId,
        members: members // Don't add userId here - backend will handle it
      };
      console.log('Creating group with data:', groupData);
      console.log('Selected friends count:', selectedFriends.length);
      console.log('Selected friends IDs:', selectedFriends);
      console.log('Members array being sent:', members);
      const result = await createGroup(groupData);
      if (result.success) {
        onDone(result.data);
      } else {
        Alert.alert('Error', result.message || 'Failed to create group.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to create group. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Group type options
  const groupTypes = [
    { id: 'Trip', icon: 'flight', label: 'Trip' },
    { id: 'Home', icon: 'home', label: 'Home' },
    { id: 'Couple', icon: 'favorite', label: 'Couple' },
    { id: 'Other', icon: 'groups', label: 'Other' },
  ];

  return (
    <KeyboardAvoidingView
      style={styles.overlay}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
    >
      <View style={styles.cardContainer}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onCancel} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={26} color="#219a6f" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Create Group</Text>
          <View style={{ width: 32 }} />
        </View>
        <ScrollView
          contentContainerStyle={{ paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.formGroup}>
            <Text style={styles.label}>Group Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter group name"
              value={groupName}
              onChangeText={setGroupName}
              placeholderTextColor="#999"
              returnKeyType="done"
              autoFocus
            />
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Group Type</Text>
            <View style={styles.typeContainer}>
              {groupTypes.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.typeButton,
                    selectedType === type.id && styles.selectedType
                  ]}
                  onPress={() => setSelectedType(type.id)}
                  activeOpacity={0.8}
                >
                  <MaterialIcons
                    name={type.icon as any}
                    size={24}
                    color={selectedType === type.id ? '#fff' : '#219a6f'}
                  />
                  <Text style={[
                    styles.typeLabel,
                    { color: selectedType === type.id ? '#fff' : '#219a6f' }
                  ]}>
                    {type.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Friends</Text>
            {loadingFriends ? (
              <ActivityIndicator style={styles.loader} color="#219a6f" />
            ) : friends.length > 0 ? (
              <ScrollView style={styles.friendsList} contentContainerStyle={{ paddingBottom: 16 }}>
                {friends.map((friend) => (
                  <TouchableOpacity
                    key={friend._id}
                    style={[
                      styles.friendItem,
                      selectedFriends.includes(friend._id) && styles.selectedFriend
                    ]}
                    onPress={() => toggleFriendSelection(friend._id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.friendAvatar}>
                      <Text style={styles.avatarText}>
                        {friend.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.friendInfo}>
                      <Text style={styles.friendName}>{friend.name}</Text>
                      <Text style={styles.friendEmail}>{friend.email}</Text>
                    </View>
                    {selectedFriends.includes(friend._id) && (
                      <MaterialIcons name="check-circle" size={24} color="#219a6f" />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.noFriendsContainer}>
                <MaterialIcons name="group-off" size={50} color="#ddd" />
                <Text style={styles.noFriendsText}>No friends found</Text>
                <Text style={styles.noFriendsSubtext}>Add friends first to create a group</Text>
              </View>
            )}
          </View>
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onCancel}
              disabled={loading}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.createButton,
                (!groupName || selectedFriends.length === 0) && styles.disabledButton
              ]}
              onPress={handleDone}
              disabled={!groupName || selectedFriends.length === 0 || loading}
              activeOpacity={0.7}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.createButtonText}>Create Group</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.10)',
    zIndex: 300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContainer: {
    width: '96%',
    backgroundColor: '#fff',
    borderRadius: 22,
    paddingVertical: 28,
    paddingHorizontal: 22,
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    alignItems: 'stretch',
    maxWidth: 440,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#219a6f',
    flex: 1,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  backButton: {
    padding: 8,
    borderRadius: 8,
  },
  formGroup: {
    paddingVertical: 10,
    paddingHorizontal: 0,
    borderBottomWidth: 0,
    marginBottom: 12,
  },
  label: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 8,
    color: '#222',
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#bbb',
    borderRadius: 10,
    padding: 14,
    fontSize: 17,
    backgroundColor: '#f4f7f6',
    marginBottom: 2,
    color: '#222',
  },
  typeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    marginBottom: 2,
  },
  typeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#219a6f',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 10,
    marginBottom: 10,
    backgroundColor: '#fff',
    shadowColor: '#219a6f',
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  selectedType: {
    backgroundColor: '#219a6f',
    borderColor: '#219a6f',
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  typeLabel: {
    marginLeft: 6,
    fontSize: 15,
    fontWeight: '600',
  },
  section: {
    paddingVertical: 10,
    paddingHorizontal: 0,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
    color: '#219a6f',
  },
  friendsList: {
    maxHeight: 220,
    marginBottom: 8,
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    borderRadius: 10,
    marginBottom: 2,
    backgroundColor: '#f8f8f8',
    paddingHorizontal: 8,
    shadowColor: '#219a6f',
    shadowOpacity: 0.04,
    shadowRadius: 1,
    elevation: 1,
  },
  friendAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#219a6f',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },
  friendEmail: {
    fontSize: 13,
    color: '#666',
    marginTop: 1,
  },
  selectedFriend: {
    backgroundColor: '#e6f7f1',
    borderColor: '#219a6f',
    borderWidth: 2,
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 2,
  },
  noFriendsContainer: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  noFriendsText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
    marginTop: 12,
  },
  noFriendsSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    padding: 0,
    marginTop: 24,
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 12,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  createButton: {
    flex: 2,
    padding: 16,
    backgroundColor: '#219a6f',
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#219a6f',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  disabledButton: {
    opacity: 0.6,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.2,
  },
  loader: {
    marginVertical: 20,
  },
});

export default CreateGroupForm;