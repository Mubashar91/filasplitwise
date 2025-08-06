import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, StatusBar, ActivityIndicator, Animated } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AddExpense from '../components/AddExpense';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activityAPI } from '../utils/api';

const ActivityScreen = () => {
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string>('');
  
  // Animation values
  const fadeAnim = useMemo(() => new Animated.Value(0), []);
  const slideAnim = useMemo(() => new Animated.Value(30), []);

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
        console.error('Error fetching activities:', e);
        setActivities([]);
      } finally {
        setLoading(false);
      }
    };
    fetchUserIdAndActivities();
  }, []);

  // Animation effect when activities load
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

  const handleExpenseAdded = (_expense: any) => {
    setShowAddExpense(false);
    // Optionally, refetch activities
    if (userId) {
      activityAPI.getUserActivity(userId)
        .then(response => setActivities(response.data.data || []));
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'group':
        return { name: 'group', color: '#3b5b75', bgColor: '#e8f4fd' };
      case 'friend':
        return { name: 'person', color: '#219a6f', bgColor: '#e8f5e8' };
      case 'expense':
        return { name: 'receipt', color: '#f9a825', bgColor: '#fff8e1' };
      case 'payment':
        return { name: 'payment', color: '#4caf50', bgColor: '#e8f5e8' };
      default:
        return { name: 'notifications', color: '#666', bgColor: '#f5f5f5' };
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const activityDate = new Date(dateString);
    const diffInMs = now.getTime() - activityDate.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return activityDate.toLocaleDateString();
  };

  const renderItem = ({ item, index }: { item: any; index: number }) => {
    const icon = getActivityIcon(item.type);
    
    return (
      <Animated.View
        style={[
          styles.activityItem,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }
        ]}
      >
        <View style={[styles.iconContainer, { backgroundColor: icon.bgColor }]}>
          <MaterialIcons name={icon.name} size={24} color={icon.color} />
        </View>
        <View style={styles.activityTextContainer}>
          <Text style={styles.activityText}>{item.description}</Text>
          <Text style={styles.activityTime}>{formatTimeAgo(item.createdAt)}</Text>
        </View>
      </Animated.View>
    );
  };

  const renderEmptyState = () => (
    <Animated.View 
      style={[
        styles.emptyState,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }
      ]}
    >
      <View style={styles.emptyIconContainer}>
        <MaterialIcons name="notifications-none" size={64} color="#ccc" />
      </View>
      <Text style={styles.emptyTitle}>No activity yet</Text>
      <Text style={styles.emptySubtitle}>
        Your recent activities will appear here
      </Text>
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fa" />

      {/* Header Section */}
      <Animated.View 
        style={[
          styles.header,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }
        ]}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Activity</Text>
          <Text style={styles.headerSubtitle}>
            {activities.length} {activities.length === 1 ? 'activity' : 'activities'} • Recent updates
          </Text>
        </View>
        <TouchableOpacity style={styles.searchButton}>
          <MaterialIcons name="search" size={24} color="#666" />
        </TouchableOpacity>
      </Animated.View>

      {/* Activity Feed */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#219a6f" />
          <Text style={styles.loadingText}>Loading activities...</Text>
        </View>
      ) : (
        <FlatList
          data={activities}
          renderItem={renderItem}
          keyExtractor={item => item._id || item.id}
          contentContainerStyle={[
            styles.feedContainer, 
            activities.length === 0 && styles.emptyFeedContainer
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={renderEmptyState}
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
  container: { 
    flex: 1, 
    backgroundColor: '#f8f9fa' 
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 24,
    paddingVertical: 20,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  feedContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 100,
  },
  emptyFeedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyIconContainer: {
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    lineHeight: 22,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    marginBottom: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  activityTextContainer: {
    flex: 1,
  },
  activityText: {
    fontSize: 16,
    color: '#333',
    lineHeight: 22,
    marginBottom: 4,
  },
  activityTime: {
    color: '#888',
    fontSize: 13,
    fontWeight: '500',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 1000,
  },
});

export default ActivityScreen; 