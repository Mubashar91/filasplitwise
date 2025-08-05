import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, StatusBar, ActivityIndicator } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AddExpense from '../components/AddExpense';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activityAPI } from '../utils/api';

const ActivityScreen = () => {
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string>('');

  useEffect(() => {
    const fetchUserIdAndActivities = async () => {
      setLoading(true);
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (!userData) {
          setLoading(false);
          return;
        }
        const user = JSON.parse(userData);
        const realUserId = user.id || user._id;
        setUserId(realUserId);
        // Fetch all activities for this user
        const response = await activityAPI.getUserActivity(realUserId);
        setActivities(response.data.data || []);
      } catch (e) {
        setActivities([]);
      } finally {
        setLoading(false);
      }
    };
    fetchUserIdAndActivities();
  }, []);

  const handleExpenseAdded = (_expense: any) => {
    setShowAddExpense(false);
    // Optionally, refetch activities
    if (userId) {
      activityAPI.getUserActivity(userId)
        .then(response => setActivities(response.data.data || []));
    }
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.activityItem}>
      <View style={[styles.iconContainer, styles.expenseIconBg]}>
        <MaterialIcons name={
          item.type === 'group' ? 'group' :
          item.type === 'friend' ? 'person' :
          'receipt'} size={32} color={item.type === 'group' ? '#003049' : item.type === 'friend' ? '#219a6f' : '#f9a825'} />
      </View>
      <View style={styles.activityTextContainer}>
        <Text style={styles.activityText}>{item.description}</Text>
        <Text style={styles.activityTime}>{new Date(item.createdAt).toLocaleString()}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Activity</Text>
        <View style={styles.topBarRight}>
          <TouchableOpacity>
            <MaterialIcons name="search" size={26} color="#333" style={{ marginRight: 16 }} />
          </TouchableOpacity>
        </View>
      </View>
      {/* Activity Feed */}
      {loading ? (
        <ActivityIndicator size="large" color="#219a6f" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={activities}
          renderItem={renderItem}
          keyExtractor={item => item._id || item.id}
          contentContainerStyle={[styles.feedContainer, { paddingBottom: 80 }]}
          showsVerticalScrollIndicator={false}
        />
      )}
      {/* Add Expense Modal */}
      {showAddExpense && (
        <View style={styles.modalOverlay}>
          <AddExpense 
            onBack={() => setShowAddExpense(false)}
            onExpenseAdded={handleExpenseAdded}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // Add new styles
  // AddExpenseButton component handles its own styling
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.08)',
    zIndex: 1000,
  },
  container: { flex: 1, backgroundColor: '#fff' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  topBarTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  devModeBadge: {
    backgroundColor: '#f00',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devModeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
    letterSpacing: 1,
  },
  feedContainer: {
    padding: 16,
    paddingBottom: 100, // for button spacing
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 28,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#e6f2ed',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  expenseIconBg: {
    backgroundColor: '#e6f2ed',
  },
  activityTextContainer: {
    flex: 1,
  },
  activityText: {
    fontSize: 16,
    color: '#222',
  },
  activityDescription: {
    color: '#222',
    fontWeight: '400',
  },
  activityBold: {
    fontWeight: 'bold',
    color: '#222',
  },
  activityTime: {
    color: '#888',
    fontSize: 13,
    marginTop: 2,
  },
  getBackText: {
    color: '#219a6f',
    fontWeight: 'bold',
    fontSize: 15,
    marginTop: 2,
  },
  oweText: {
    color: '#e74c3c',
    fontWeight: 'bold',
    fontSize: 15,
    marginTop: 2,
  },
  neutralText: {
    color: '#888',
    fontWeight: 'bold',
    fontSize: 15,
    marginTop: 2,
  },
  addExpenseButton: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    flexDirection: 'row',
    backgroundColor: '#219a6f',
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 12,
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
});

export default ActivityScreen; 