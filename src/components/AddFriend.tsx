import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addFriend } from '../../Api/api/friend';

const AddFriend = ({ onBack, onDone }: { onBack: () => void, onDone: (newFriend: any) => void }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Get the current user's ID when the component mounts
  useEffect(() => {
    const fetchUserId = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        console.log('User data from storage:', userData); // Debug log
        if (userData) {
          const user = JSON.parse(userData);
          const userId = user.id || user._id; // Handle both id and _id
          console.log('Extracted user ID:', userId); // Debug log
          if (!userId) {
            console.error('No user ID found in user data:', user);
          }
          setCurrentUserId(userId);
        } else {
          console.error('No user data found in AsyncStorage');
        }
      } catch (error) {
        console.error('Error fetching user ID:', error);
      }
    };

    fetchUserId();
  }, []);

  const handleAddFriend = async () => {
    setIsLoading(true);

    if (!name || !email) {
      Alert.alert('Error', 'Please enter a name and email.');
      setIsLoading(false);
      return;
    }

    // Simple email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      Alert.alert('Error', 'Please enter a valid email address.');
      setIsLoading(false);
      return;
    }

    if (!currentUserId) {
      console.error('No current user ID available');
      Alert.alert('Error', 'Unable to identify your account. Please try logging out and back in.');
      setIsLoading(false);
      return;
    }

    try {
      const newFriendData = {
        userId: currentUserId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || '',
      };

      const response = await addFriend(newFriendData);
      
      if (response?.success) {
        Alert.alert('Success', response.message || 'Friend added successfully!');
        onDone(response.friend);
      } else {
        // Handle case where the API returns success: false
        Alert.alert('Notice', response?.message || 'This friend is already in your list.');
      }
    } catch (error: any) {
      console.error('Error adding friend:', error);
      
      let errorMessage = 'Failed to add friend. Please try again.';
      
      if (error.response) {
        // The request was made and the server responded with a status code
        errorMessage = error.response.data?.message || errorMessage;
      } else if (error.request) {
        // The request was made but no response was received
        errorMessage = 'Network error. Please check your connection.';
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <View style={styles.overlay}>
      <View style={styles.cardContainer}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} style={styles.iconBtn} accessibilityLabel="Back">
            <MaterialIcons name="arrow-back" size={28} color="#222" />
          </TouchableOpacity>
          <Text style={styles.title}>Add Friend</Text>
          <View style={{ width: 36 }} />
        </View>
        {/* Inputs */}
        <View style={styles.formContent}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.input}
            placeholder="Enter name"
            autoFocus
          />
          <Text style={styles.label}>Email address</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            style={styles.input}
            placeholder="Enter email"
            keyboardType="email-address"
          />
          <Text style={styles.label}>Phone number (optional)</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            style={styles.input}
            placeholder="Enter phone number"
            keyboardType="phone-pad"
          />
          <Text style={styles.helperText}>
            A new friend will be added to your contacts.
          </Text>
        </View>
        {/* Add Friend Button */}
        <TouchableOpacity
          onPress={handleAddFriend}
          style={[styles.addButton, isLoading && { opacity: 0.7 }]}
          disabled={isLoading}
          accessibilityLabel="Add Friend"
        >
          <MaterialIcons name="person-add" size={22} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.addButtonText}>{isLoading ? 'Adding...' : 'Add Friend'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.08)',
    zIndex: 300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContainer: {
    width: '92%',
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingVertical: 28,
    paddingHorizontal: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    alignItems: 'stretch',
    maxWidth: 400,
  },
  formContent: {
    marginTop: 8,
    marginBottom: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  iconBtn: {
    padding: 8,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: 'bold',
    color: '#222',
    letterSpacing: 0.2,
  },
  label: {
    marginTop: 0,
    marginBottom: 2,
    fontSize: 15,
    color: '#757575',
    fontWeight: 'bold',
  },
  input: {
    marginHorizontal: 0,
    borderBottomWidth: 1.5,
    borderBottomColor: '#bbb',
    fontSize: 18,
    paddingVertical: 10,
    marginBottom: 18,
    color: '#222',
    backgroundColor: '#f8f8f8',
    borderRadius: 6,
    paddingHorizontal: 10,
  },
  helperText: {
    marginTop: 18,
    color: '#757575',
    fontSize: 15,
    textAlign: 'center',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#219a6f',
    borderRadius: 10,
    paddingVertical: 14,
    marginTop: 8,
    marginHorizontal: 0,
    shadowColor: '#219a6f',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 17,
    letterSpacing: 0.2,
  },
});

export default AddFriend; 