import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, StatusBar } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AddExpense from '../components/AddExpense';

const activities = [
  {
    id: '1',
    type: 'group',
    icon: 'home',
    description: 'You created the group',
    bold: 'Gggg',
    time: 'Yesterday, 10:38 AM',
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
  },
  {
    id: '3',
    type: 'group',
    icon: 'view-list',
    description: 'You created the group',
    bold: 'Yyyy',
    time: '3 days ago, 8:01 PM',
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
  },
];

const ActivityScreen = () => {
  const [showAddExpense, setShowAddExpense] = useState(false);
  
  const handleExpenseAdded = (expense: any) => {
    console.log('New expense added from activity screen:', expense);
    setShowAddExpense(false);
    // Here you would typically update your state or make an API call
  };
  const renderItem = ({ item }: { item: typeof activities[0] }) => (
    <View style={styles.activityItem}>
      <View style={[styles.iconContainer, item.type === 'expense' && styles.expenseIconBg]}>
        <MaterialIcons name={item.icon} size={32} color={item.type === 'expense' ? '#219a6f' : '#003049'} />
      </View>
      <View style={styles.activityTextContainer}>
        <Text style={styles.activityText}>
          <Text style={styles.activityDescription}>{item.description} </Text>
          <Text style={styles.activityBold}>
            “{item.bold}”
          </Text>
          {item.group && <Text style={styles.activityDescription}> in “{item.group}”</Text>}
          .
        </Text>
        <Text style={styles.activityTime}>{item.time}</Text>
        {item.statusText && (
          <Text
            style={
              item.status === 'get'
                ? styles.getBackText
                : item.status === 'owe'
                ? styles.oweText
                : styles.neutralText
            }
          >
            {item.statusText}
          </Text>
        )}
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
      <FlatList
        data={activities}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={[styles.feedContainer, { paddingBottom: 80 }]}
        showsVerticalScrollIndicator={false}
      />
      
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