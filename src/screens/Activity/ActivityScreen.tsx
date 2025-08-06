import React, { useState, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  StatusBar, 
  Animated,
  Dimensions,
  RefreshControl,
  TextInput,
  ScrollView,
  Alert
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AddExpense from '../components/AddExpense';

const { width } = Dimensions.get('window');

const activities = [
  {
    id: '1',
    type: 'group',
    icon: 'home',
    description: 'You created the group',
    bold: 'Gggg',
    time: 'Yesterday, 10:38 AM',
    avatarColor: '#4CAF50',
    amount: null,
    category: 'group',
  },
  {
    id: '2',
    type: 'expense',
    icon: 'receipt',
    description: 'You added',
    bold: 'Bcbcbchc',
    group: 'Yyyy',
    time: '3 days ago, 8:02 PM',
    status: 'neutral',
    statusText: 'You do not owe anything',
    avatarColor: '#2196F3',
    amount: 150.00,
    category: 'food',
  },
  {
    id: '3',
    type: 'group',
    icon: 'view-list',
    description: 'You created the group',
    bold: 'Yyyy',
    time: '3 days ago, 8:01 PM',
    avatarColor: '#FF9800',
    amount: null,
    category: 'group',
  },
  {
    id: '4',
    type: 'expense',
    icon: 'restaurant',
    description: 'You added',
    bold: 'Dinner',
    time: '5 days ago, 5:15 PM',
    status: 'get',
    statusText: 'You get back $250.00',
    avatarColor: '#9C27B0',
    amount: 500.00,
    category: 'food',
  },
  {
    id: '5',
    type: 'expense',
    icon: 'receipt',
    description: 'Muhammad M. added',
    bold: 'rrrr',
    time: '5 days ago, 5:14 PM',
    status: 'owe',
    statusText: 'You owe $17.00',
    avatarColor: '#F44336',
    amount: 85.00,
    category: 'transport',
  },
  {
    id: '6',
    type: 'expense',
    icon: 'local-gas-station',
    description: 'You added',
    bold: 'Gas',
    time: '1 week ago, 2:30 PM',
    status: 'neutral',
    statusText: 'You do not owe anything',
    avatarColor: '#607D8B',
    amount: 45.00,
    category: 'transport',
  },
];

const categories = {
  food: { icon: 'restaurant', color: '#FF5722' },
  transport: { icon: 'directions-car', color: '#2196F3' },
  entertainment: { icon: 'movie', color: '#9C27B0' },
  shopping: { icon: 'shopping-cart', color: '#FF9800' },
  group: { icon: 'group', color: '#4CAF50' },
};

const ActivityScreen = () => {
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showStats, setShowStats] = useState(false);
  
  // Animation values
  const fadeAnim = useMemo(() => new Animated.Value(0), []);
  const slideAnim = useMemo(() => new Animated.Value(50), []);
  const scaleAnim = useMemo(() => new Animated.Value(0.8), []);
  const searchAnim = useMemo(() => new Animated.Value(0), []);
  const statsAnim = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    // Animate in the screen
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
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Filter and search activities
  const filteredActivities = useMemo(() => {
    let filtered = activities;
    
    // Apply category filter
    if (selectedFilter !== 'all') {
      filtered = filtered.filter(item => item.category === selectedFilter);
    }
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(item => 
        item.bold.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        (item.group && item.group.toLowerCase().includes(query))
      );
    }
    
    return filtered;
  }, [selectedFilter, searchQuery]);

  // Group activities by date
  const groupedActivities = useMemo(() => {
    const groups: { [key: string]: typeof activities } = {};
    
    filteredActivities.forEach(activity => {
      const date = activity.time.split(',')[0]; // Extract date part
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(activity);
    });
    
    return Object.entries(groups).map(([date, items]) => ({
      date,
      items,
    }));
  }, [filteredActivities]);

  // Calculate statistics
  const stats = useMemo(() => {
    const totalExpenses = activities
      .filter(item => item.type === 'expense' && item.amount)
      .reduce((sum, item) => sum + (item.amount || 0), 0);
    
    const totalOwed = activities
      .filter(item => item.status === 'owe')
      .reduce((sum, item) => sum + (item.amount || 0), 0);
    
    const totalGetBack = activities
      .filter(item => item.status === 'get')
      .reduce((sum, item) => sum + (item.amount || 0), 0);
    
    return { totalExpenses, totalOwed, totalGetBack };
  }, []);

  const handleExpenseAdded = (expense: any) => {
    console.log('New expense added from activity screen:', expense);
    setShowAddExpense(false);
    Alert.alert('Success', 'Expense added successfully!');
  };

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  };

  const toggleSearch = () => {
    setShowSearch(!showSearch);
    Animated.timing(searchAnim, {
      toValue: showSearch ? 0 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const toggleStats = () => {
    setShowStats(!showStats);
    Animated.timing(statsAnim, {
      toValue: showStats ? 0 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'get':
        return 'trending-up';
      case 'owe':
        return 'trending-down';
      default:
        return 'remove';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'get':
        return '#4CAF50';
      case 'owe':
        return '#F44336';
      default:
        return '#9E9E9E';
    }
  };

  const renderActivityItem = ({ item, index }: { item: typeof activities[0], index: number }) => {
    const itemSlideAnim = new Animated.Value(50);
    const itemFadeAnim = new Animated.Value(0);

    React.useEffect(() => {
      Animated.parallel([
        Animated.timing(itemSlideAnim, {
          toValue: 0,
          duration: 400,
          delay: index * 50,
          useNativeDriver: true,
        }),
        Animated.timing(itemFadeAnim, {
          toValue: 1,
          duration: 400,
          delay: index * 50,
          useNativeDriver: true,
        }),
      ]).start();
    }, [index, itemSlideAnim, itemFadeAnim]);

    return (
      <Animated.View 
        style={[
          styles.activityItem,
          {
            opacity: itemFadeAnim,
            transform: [{ translateY: itemSlideAnim }],
          }
        ]}
      >
        <View style={[styles.iconContainer, { backgroundColor: item.avatarColor + '15' }]}>
          <MaterialIcons 
            name={item.icon} 
            size={24} 
            color={item.avatarColor} 
          />
        </View>
        
        <View style={styles.activityContent}>
          <View style={styles.activityHeader}>
            <Text style={styles.activityText}>
              <Text style={styles.activityDescription}>{item.description} </Text>
              <Text style={styles.activityBold}>
                "{item.bold}"
              </Text>
              {item.group && <Text style={styles.activityDescription}> in "{item.group}"</Text>}
            </Text>
            <Text style={styles.activityTime}>{item.time}</Text>
          </View>
          
          {item.statusText && (
            <View style={styles.statusContainer}>
              <MaterialIcons 
                name={getStatusIcon(item.status)} 
                size={16} 
                color={getStatusColor(item.status)} 
                style={styles.statusIcon}
              />
              <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
                {item.statusText}
              </Text>
            </View>
          )}
        </View>

        {item.amount && (
          <View style={styles.amountContainer}>
            <Text style={styles.amountText}>
              ${item.amount.toFixed(2)}
            </Text>
          </View>
        )}
      </Animated.View>
    );
  };

  const renderDateGroup = ({ item }: { item: { date: string; items: typeof activities } }) => (
    <View style={styles.dateGroup}>
      <Text style={styles.dateHeader}>{item.date}</Text>
      {item.items.map((activity, index) => (
        <View key={activity.id}>
          {renderActivityItem({ item: activity, index })}
        </View>
      ))}
    </View>
  );

  const renderFilterButton = (filter: string, label: string, icon: string) => (
    <TouchableOpacity
      style={[
        styles.filterButton,
        selectedFilter === filter && styles.filterButtonActive
      ]}
      onPress={() => setSelectedFilter(filter)}
      activeOpacity={0.7}
    >
      <MaterialIcons 
        name={icon} 
        size={18} 
        color={selectedFilter === filter ? '#fff' : '#666'} 
      />
      <Text style={[
        styles.filterButtonText,
        selectedFilter === filter && styles.filterButtonTextActive
      ]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const renderStatsCard = () => (
    <Animated.View 
      style={[
        styles.statsContainer,
        {
          opacity: statsAnim,
          transform: [{ scale: statsAnim }],
        }
      ]}
    >
      <View style={styles.statsHeader}>
        <Text style={styles.statsTitle}>Activity Summary</Text>
        <TouchableOpacity onPress={toggleStats}>
          <MaterialIcons name="close" size={24} color="#666" />
        </TouchableOpacity>
      </View>
      
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <MaterialIcons name="receipt" size={24} color="#2196F3" />
          <Text style={styles.statValue}>${stats.totalExpenses.toFixed(2)}</Text>
          <Text style={styles.statLabel}>Total Spent</Text>
        </View>
        
        <View style={styles.statCard}>
          <MaterialIcons name="trending-down" size={24} color="#F44336" />
          <Text style={styles.statValue}>${stats.totalOwed.toFixed(2)}</Text>
          <Text style={styles.statLabel}>You Owe</Text>
        </View>
        
        <View style={styles.statCard}>
          <MaterialIcons name="trending-up" size={24} color="#4CAF50" />
          <Text style={styles.statValue}>${stats.totalGetBack.toFixed(2)}</Text>
          <Text style={styles.statLabel}>You Get Back</Text>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <Animated.View 
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [
            { translateY: slideAnim },
            { scale: scaleAnim }
          ]
        }
      ]}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Enhanced Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarContent}>
          <Text style={styles.topBarTitle}>Activity</Text>
          <Text style={styles.topBarSubtitle}>Your recent transactions</Text>
        </View>
        <View style={styles.topBarActions}>
          <TouchableOpacity style={styles.actionButton} onPress={toggleSearch}>
            <MaterialIcons name="search" size={24} color="#666" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={toggleStats}>
            <MaterialIcons name="analytics" size={24} color="#666" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <MaterialIcons name="more-vert" size={24} color="#666" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <Animated.View 
        style={[
          styles.searchContainer,
          {
            opacity: searchAnim,
            height: searchAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 60],
            }),
          }
        ]}
      >
        <View style={styles.searchInputContainer}>
          <MaterialIcons name="search" size={20} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search activities..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#999"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialIcons name="close" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>

      {/* Statistics Card */}
      {showStats && renderStatsCard()}

      {/* Filter Tabs */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.filterScrollContainer}
        contentContainerStyle={styles.filterContainer}
      >
        {renderFilterButton('all', 'All', 'list')}
        {renderFilterButton('food', 'Food', 'restaurant')}
        {renderFilterButton('transport', 'Transport', 'directions-car')}
        {renderFilterButton('entertainment', 'Entertainment', 'movie')}
        {renderFilterButton('shopping', 'Shopping', 'shopping-cart')}
        {renderFilterButton('group', 'Groups', 'group')}
      </ScrollView>

      {/* Activity Feed */}
      <FlatList
        data={groupedActivities}
        renderItem={renderDateGroup}
        keyExtractor={(item) => item.date}
        contentContainerStyle={styles.feedContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#219a6f"
            colors={["#219a6f"]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialIcons name="history" size={64} color="#ccc" />
            <Text style={styles.emptyStateTitle}>
              {searchQuery ? 'No matching activities' : 'No Activity Yet'}
            </Text>
            <Text style={styles.emptyStateSubtitle}>
              {searchQuery 
                ? 'Try adjusting your search terms'
                : 'Your recent transactions and group activities will appear here'
              }
            </Text>
          </View>
        }
      />
      
      {/* Enhanced Add Expense Button */}
      <TouchableOpacity 
        style={styles.addExpenseButton}
        onPress={() => setShowAddExpense(true)}
        activeOpacity={0.8}
      >
        <View style={styles.addExpenseIcon}>
          <MaterialIcons name="add" size={28} color="#fff" />
        </View>
        <Text style={styles.addExpenseText}>Add Expense</Text>
      </TouchableOpacity>
      
      {/* Add Expense Modal */}
      {showAddExpense && (
        <View style={styles.modalOverlay}>
          <AddExpense 
            onBack={() => setShowAddExpense(false)}
            onExpenseAdded={handleExpenseAdded}
          />
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  topBar: {
    backgroundColor: '#fff',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  topBarContent: {
    flex: 1,
  },
  topBarTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  topBarSubtitle: {
    fontSize: 16,
    color: '#666',
    fontWeight: '400',
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    overflow: 'hidden',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1a1a1a',
  },
  statsContainer: {
    backgroundColor: '#fff',
    margin: 20,
    borderRadius: 16,
    padding: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  statsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  filterScrollContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    marginRight: 12,
    gap: 6,
  },
  filterButtonActive: {
    backgroundColor: '#219a6f',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  feedContainer: {
    padding: 20,
    paddingBottom: 100,
  },
  dateGroup: {
    marginBottom: 24,
  },
  dateHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  activityItem: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  activityContent: {
    flex: 1,
  },
  activityHeader: {
    marginBottom: 8,
  },
  activityText: {
    fontSize: 16,
    lineHeight: 22,
    color: '#1a1a1a',
  },
  activityDescription: {
    color: '#666',
    fontWeight: '400',
  },
  activityBold: {
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  activityTime: {
    color: '#999',
    fontSize: 13,
    marginTop: 4,
    fontWeight: '400',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  statusIcon: {
    marginRight: 6,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  amountContainer: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    minWidth: 80,
  },
  amountText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 40,
  },
  addExpenseButton: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    flexDirection: 'row',
    backgroundColor: '#219a6f',
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  addExpenseIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  addExpenseText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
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