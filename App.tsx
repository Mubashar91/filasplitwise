import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import GroupsScreen from './src/screens/GroupsScreen';
import FriendsScreen from './src/screens/FriendsScreen';
import ActivityScreen from './src/screens/ActivityScreen';
import AccountScreen from './src/screens/AccountScreen';
import BottomTabBar from './src/screens/BottomTabBar';
import AddExpenseButton from './src/components/AddExpenseButton';
import AddExpense from './src/components/AddExpense';
import AppLoading from './src/components/AppLoading';
import WelcomeScreen from './src/screens/WelcomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import SignUpScreen from './src/screens/SignUpScreen';
import AddGroupMembersScreen from './src/screens/AddGroupMembersScreen';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { RootStackParamList } from './src/types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();



// Main App Component with Bottom Tabs
const MainApp = () => {
  const [activeTab, setActiveTab] = useState<'Groups' | 'Friends' | 'Activity' | 'Account'>('Groups');
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [currentUser, setCurrentUser] = useState<{id: string; name?: string; email?: string} | null>(null);
  const [_friends, _setFriends] = useState<any[]>([]);
  const [_groups, _setGroups] = useState<any[]>([]);
  const [_showAddFriend, _setShowAddFriend] = useState(false);
  const [_showCreateGroupForm, _setShowCreateGroupForm] = useState(false);

  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          console.log('Loaded user data:', user);
          setCurrentUser(user);
        }
      } catch (error) {
        console.error('Error loading user data:', error);
      }
    };
    loadUserData();
  }, []);

  // useEffect for fetching friends and groups commented out due to API import issues
  // useEffect(() => {
  //   const fetchFriendsAndGroups = async () => {
  //     if (showAddExpense && currentUser?.id) {
  //       try {
  //         // Fetch friends and groups logic here
  //       } catch (err) {
  //         _setFriends([]);
  //         _setGroups([]);
  //       }
  //     }
  //   };
  //   fetchFriendsAndGroups();
  // }, [showAddExpense, currentUser]);

  const renderScreen = () => {
    switch (activeTab) {
      case 'Groups':
        return <GroupsScreen />;
      case 'Friends':
        return <FriendsScreen userId={currentUser?.id || currentUser?._id || ''} />;
      case 'Activity':
        return <ActivityScreen />;
      case 'Account':
        return <AccountScreen />;
      default:
        return <GroupsScreen />;
    }
  };

  return (
      <View style={styles.container}>
        <View style={styles.content}>
          {renderScreen()}
        </View>
        <BottomTabBar 
          activeTab={activeTab} 
          onTabPress={(tab) => setActiveTab(tab)} 
        />
      {activeTab !== 'Account' && !showAddExpense && !_showAddFriend && !_showCreateGroupForm && (
          <AddExpenseButton onPress={() => setShowAddExpense(true)} />
        )}
        {showAddExpense && (
        <View style={styles.addExpenseOverlay}>
          <AddExpense 
            onBack={() => setShowAddExpense(false)} 
            onExpenseAdded={() => {}} 
          />
          </View>
        )}
      </View>
  );
};

const AppContent = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <AppLoading message="Loading..." />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator 
        screenOptions={{
          headerShown: false,
          gestureEnabled: true,
        }}
      >
        {isAuthenticated ? (
          // Authenticated stack
          <>
            <Stack.Screen 
              name="MainApp" 
              component={MainApp}
              options={{ title: 'MainApp' }}
            />
            <Stack.Screen 
              name="AddGroupMembers" 
              component={AddGroupMembersScreen}
              options={{ title: 'AddGroupMembers' }}
            />
          </>
        ) : (
          // Unauthenticated stack
          <>
            <Stack.Screen 
              name="Welcome" 
              component={WelcomeScreen}
              options={{ title: 'Welcome' }}
            />
            <Stack.Screen 
              name="Login" 
              component={LoginScreen}
              options={{ title: 'Login' }}
            />
            <Stack.Screen 
              name="SignUp" 
              component={SignUpScreen}
              options={{ title: 'SignUp' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    flex: 1,
    marginBottom: 0,
  },
  addExpenseOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 200,
    backgroundColor: '#fff',
  },
});

export default App;