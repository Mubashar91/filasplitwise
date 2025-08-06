import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Image, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl, Alert, AppState } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { userAPI, groupAPI, expenseAPI } from '../../utils/api';
import smartDataService from '../../services/smartDataService';

interface GroupDetailsScreenProps {
  group: {
    _id: string;
    name: string;
    type: string;
    image?: string;
    members: any[];
  };
  onBack: () => void;
}

interface Member {
  _id: string;
  id: string;
  name: string;
  email: string;
  userName?: string;
}

interface Transaction {
  _id: string;
  description: string;
  amount: number;
  paidBy: {
    _id: string;
    name: string;
    email: string;
  };
  splits: Array<{
    userId: {
      _id: string;
      name: string;
      email: string;
    };
    amount: number;
  }>;
  createdAt: string;
}

interface Balance {
  userId: string;
  id?: string; // Add optional id field
  name: string;
  email: string;
  balance: number;
  status: 'owed' | 'owes' | 'settled';
}

const GroupDetailsScreen: React.FC<GroupDetailsScreenProps> = ({ group, onBack: _onBack }) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [userId, setUserId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [showMemberDetail, setShowMemberDetail] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshTime, setLastRefreshTime] = useState<Date>(new Date());
  const [appState, setAppState] = useState(AppState.currentState);

  // Helper function to fetch user details
  const fetchUserDetails = async (userId: string): Promise<{ name: string; email: string }> => {
    try {
      const response = await userAPI.getUser(userId);
      if (response.data && response.data.success) {
        return {
          name: response.data.data.name || 'Unknown',
          email: response.data.data.email || ''
        };
      }
    } catch (error) {
      console.log(`Failed to fetch user details for ${userId}:`, error);
    }
    return { name: 'Unknown', email: '' };
  };

  // Main data fetching function
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Get user ID first
      const userData = await AsyncStorage.getItem('userData');
      let currentUserId = '';
      console.log('🔍 UserData from AsyncStorage:', userData);
      
      if (userData) {
        const user = JSON.parse(userData);
        currentUserId = user.id || user._id;
        console.log('🔍 Parsed user data:', user);
        console.log('🔍 Current user ID:', currentUserId);
        setUserId(currentUserId);
      } else {
        console.log('❌ No userData found in AsyncStorage');
      }

      // Fetch all data in parallel
      console.log('🔍 Making API calls with:', {
        groupId: group._id,
        currentUserId,
        hasUserId: !!currentUserId
      });
      
      const [membersRes, balancesRes, transactionsRes] = await Promise.allSettled([
        groupAPI.getGroupMembers(group._id),
        expenseAPI.getGroupBalances(group._id, currentUserId),
        expenseAPI.getExpensesByGroup(group._id, currentUserId)
      ]);

        // Handle members
        if (membersRes.status === 'fulfilled') {
          const membersData = membersRes.value.data;
          console.log('Members API response:', membersData);
          
          // Extract members from different possible response structures
          let extractedMembers: Member[] = [];
          
          if (membersData.data && Array.isArray(membersData.data)) {
            extractedMembers = membersData.data;
          } else if (membersData.members && Array.isArray(membersData.members)) {
            extractedMembers = membersData.members;
          } else if (membersData.memberMeta && Array.isArray(membersData.memberMeta)) {
            extractedMembers = membersData.memberMeta;
          } else if (Array.isArray(membersData)) {
            extractedMembers = membersData;
          }
          
          // If no members from API, try to use group.members as fallback
          if (extractedMembers.length === 0 && group.members && Array.isArray(group.members)) {
            console.log('Using group.members as fallback:', group.members);
            // Create placeholder members from group.members array
            extractedMembers = group.members.map((memberId: string, index: number) => ({
              _id: memberId,
              id: memberId,
              name: `Member ${index + 1}`,
              email: '',
              userName: `Member ${index + 1}`
            }));
          }
          
          // Ensure each member has required fields
          const processedMembers = extractedMembers.map(member => ({
            _id: member._id || member.id || '',
            id: member.id || member._id || '',
            name: member.name || member.userName || member.email || 'Unknown',
            email: member.email || '',
            userName: member.userName || member.name || ''
          }));
          
          console.log('Raw members before deduplication:', processedMembers.map(m => ({ id: m.id, name: m.name })));
          
          // Only deduplicate if we actually have duplicates
          let uniqueMembers = processedMembers;
          if (processedMembers.length > 1) {
            const seenIds = new Set();
            uniqueMembers = processedMembers.filter(member => {
              const id = member.id;
              if (seenIds.has(id)) {
                console.log('Removing duplicate member:', member.name, 'with ID:', id);
                return false;
              }
              seenIds.add(id);
              return true;
            });
          }
          
          console.log('Unique members after deduplication:', uniqueMembers.map(m => ({ id: m.id, name: m.name })));
          
          setMembers(uniqueMembers);
          console.log('✅ Members loaded:', uniqueMembers.length, 'members');
        } else {
          console.log('❌ Failed to fetch members:', membersRes.reason);
          // Fallback to group.members if API fails
          if (group.members && Array.isArray(group.members)) {
            // Fetch user details for each member ID
            const memberPromises = group.members.map(async (memberId: string) => {
              const userDetails = await fetchUserDetails(memberId);
              return {
                _id: memberId,
                id: memberId,
                name: userDetails.name,
                email: userDetails.email,
                userName: userDetails.name
              };
            });
            
            const fallbackMembers = await Promise.all(memberPromises);
            setMembers(fallbackMembers);
            console.log('✅ Using fallback members with details:', fallbackMembers.length, 'members');
          } else {
            setMembers([]);
          }
        }

        // Handle balances
        if (balancesRes.status === 'fulfilled') {
          const balancesData = balancesRes.value.data;
          if (balancesData.data && Array.isArray(balancesData.data)) {
            setBalances(balancesData.data);
          } else if (Array.isArray(balancesData)) {
            setBalances(balancesData);
          } else {
            setBalances([]);
          }
        } else {
          console.log('❌ Failed to fetch balances:', balancesRes.reason);
          setBalances([]);
        }

        // Handle transactions/expenses
        if (transactionsRes.status === 'fulfilled') {
          const transactionsData = transactionsRes.value;
          console.log('✅ Group Expenses API response:', transactionsData);
          console.log('🔍 Raw transactions data:', JSON.stringify(transactionsData, null, 2));
          console.log('🔍 Response status:', transactionsData.status);
          console.log('🔍 Response data type:', typeof transactionsData.data);
          console.log('🔍 Response data length:', transactionsData.data?.data?.length);
          
          // The API response is wrapped in axios response object
          // Real data is in transactionsData.data.data
          let rawTransactions: any[] = [];
          
          if (transactionsData.data && transactionsData.data.data && Array.isArray(transactionsData.data.data)) {
            rawTransactions = transactionsData.data.data;
            console.log('✅ Group expenses loaded from data.data.data:', rawTransactions.length, 'transactions');
            console.log('🔍 First transaction sample:', rawTransactions[0]);
          } else if (transactionsData.data && Array.isArray(transactionsData.data)) {
            rawTransactions = transactionsData.data;
            console.log('✅ Group expenses loaded from data.data:', rawTransactions.length, 'transactions');
            console.log('🔍 First transaction sample:', rawTransactions[0]);
          } else if (Array.isArray(transactionsData)) {
            rawTransactions = transactionsData;
            console.log('✅ Group expenses loaded from direct array:', rawTransactions.length, 'transactions');
            console.log('🔍 First transaction sample:', rawTransactions[0]);
          } else {
            console.log('❌ No valid group expense data found:', transactionsData);
            console.log('🔍 Data type:', typeof transactionsData);
            console.log('🔍 Data keys:', Object.keys(transactionsData || {}));
            setTransactions([]);
            return;
          }

          // Enrich transaction data with user details if needed
          const enrichedTransactions = await Promise.all(
            rawTransactions.map(async (transaction) => {
              let enrichedTransaction = { ...transaction };
              
                             // If paidBy doesn't have name, try to get from members list only
               if (transaction.paidBy && (!transaction.paidBy.name || transaction.paidBy.name === 'Unknown')) {
                 const paidById = transaction.paidBy._id || transaction.paidBy.id || transaction.paidBy;
                 if (paidById && typeof paidById === 'string') {
                   // Try to find in members list
                   const member = members.find(m => m.id === paidById || m._id === paidById);
                   if (member) {
                     enrichedTransaction.paidBy = {
                       _id: paidById,
                       name: member.name || member.userName || member.email || 'Unknown',
                       email: member.email || ''
                     };
                   }
                   // No API fallback - just use what we have
                 }
               }
              
                             // Enrich splits with user details if needed
               if (transaction.splits && Array.isArray(transaction.splits)) {
                 enrichedTransaction.splits = await Promise.all(
                   transaction.splits.map(async (split) => {
                     let enrichedSplit = { ...split };
                     
                                           // Handle different split data structures - use members list only
                      if (typeof split.userId === 'string') {
                        // If userId is just a string ID, try to get from members list
                        const member = members.find(m => m.id === split.userId || m._id === split.userId);
                        if (member) {
                          enrichedSplit.userId = {
                            _id: split.userId,
                            name: member.name || member.userName || member.email || 'Unknown',
                            email: member.email || ''
                          };
                        }
                        // No API fallback - just use what we have
                      } else if (split.userId && typeof split.userId === 'object') {
                        // If userId is an object but missing name, try to get from members list
                        if (!split.userId.name || split.userId.name === 'Unknown') {
                          const userId = split.userId._id || split.userId.id;
                          if (userId && typeof userId === 'string') {
                            const member = members.find(m => m.id === userId || m._id === userId);
                            if (member) {
                              enrichedSplit.userId = {
                                _id: userId,
                                name: member.name || member.userName || member.email || 'Unknown',
                                email: member.email || ''
                              };
                            }
                            // No API fallback - just use what we have
                          }
                        }
                      }
                     
                     return enrichedSplit;
                   })
                 );
               }
              
              return enrichedTransaction;
            })
          );
          
          setTransactions(enrichedTransactions);
          console.log('✅ Enriched transactions set:', enrichedTransactions.length, 'transactions');
        } else {
          console.log('❌ Failed to fetch group expenses:', transactionsRes.reason);
          console.log('🔍 Error details:', transactionsRes.reason?.response?.data);
          setTransactions([]);
        }

      } catch (err: any) {
        console.error('Error fetching group data:', err);
        setError('Failed to load group data');
        setMembers([]);
        setBalances([]);
        setTransactions([]);
      } finally {
        setLoading(false);
      }
    }, [group._id, group.members]);

  // Delete member from group
  const deleteMember = useCallback(async (memberId: string, memberName: string) => {
    Alert.alert(
      'Remove Member',
      `Are you sure you want to remove "${memberName}" from this group?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              console.log('🗑️ Removing member:', memberId, 'from group:', group._id);
              
              // Call API to remove member
              const response = await groupAPI.removeMemberFromGroup(group._id, memberId);
              
              if (response.data && response.data.success) {
                console.log('✅ Member removed successfully');
                
                // Refresh the data to show updated member list
                await fetchData();
                
                Alert.alert(
                  'Success',
                  `${memberName} has been removed from the group.`,
                  [{ text: 'OK' }]
                );
              } else {
                throw new Error('Failed to remove member');
              }
            } catch (error) {
              console.error('❌ Error removing member:', error);
              Alert.alert(
                'Error',
                'Failed to remove member. Please try again.',
                [{ text: 'OK' }]
              );
            }
          },
        },
      ]
    );
  }, [group._id, fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    
    // Force immediate update using smart data service
    if (userId) {
      await smartDataService.forceUpdate(group._id, userId);
    } else {
      await fetchData();
    }
    
    setRefreshing(false);
    setLastRefreshTime(new Date());
  }, [fetchData, group._id, userId]);

  // Auto-refresh when component mounts and when group changes
  useEffect(() => {
    console.log('🔄 Component mounted/group changed - refreshing data...');
    fetchData();
  }, [group._id, fetchData]);

  // Smart data updates - fast polling with change detection
  useEffect(() => {
    // Get user ID for polling
    const getUserAndStartPolling = async () => {
      const userData = await AsyncStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        const currentUserId = user.id || user._id;
        setUserId(currentUserId);
        
        // Start smart polling for this group
        smartDataService.startSmartPolling(group._id, currentUserId);
      }
    };

    getUserAndStartPolling();

    // Subscribe to data updates
    const unsubscribe = smartDataService.subscribe(group._id, (data: any) => {
      if (data) {
        console.log('⚡ Smart data update received');
        setMembers(data.members || []);
        setBalances(data.balances || []);
        setTransactions(data.transactions || []);
        setLastRefreshTime(new Date());
        setLoading(false);
      }
    });

    // Initial data fetch
    fetchData();

    return () => {
      unsubscribe();
      smartDataService.stopPolling(group._id);
    };
  }, [group._id, fetchData]);

  // Focus-based refresh - refresh when app comes back to foreground
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (appState.match(/inactive|background/) && nextAppState === 'active') {
        // App has come to the foreground
        console.log('🔄 App returned to foreground - refreshing data...');
        const timeSinceLastRefresh = Date.now() - lastRefreshTime.getTime();
        const MIN_REFRESH_INTERVAL = 5000; // Don't refresh if last refresh was less than 5 seconds ago
        
        if (timeSinceLastRefresh > MIN_REFRESH_INTERVAL && !loading && !refreshing) {
          fetchData();
          setLastRefreshTime(new Date());
        }
      }
      setAppState(nextAppState as any);
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, [appState, lastRefreshTime, fetchData, loading, refreshing]);

  // Get user's balance (commented out as not currently used)
  // const userBalance = balances.find(b => b.userId === userId || b.id === userId);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f6f8fa' }}>
        <ActivityIndicator size="large" color="#219a6f" />
        <Text style={{ marginTop: 16, color: '#666' }}>Loading group details...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f6f8fa' }}>
        <MaterialIcons name="error" size={48} color="#e53935" />
        <Text style={{ marginTop: 16, color: '#666', textAlign: 'center' }}>{error}</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={{ flex: 1, backgroundColor: '#f6f8fa' }} 
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#219a6f']} />
      }
    >
      {/* Header with Group Icon and Name Card */}
      <View style={{ 
        paddingBottom: 36, 
        borderBottomLeftRadius: 32, 
        borderBottomRightRadius: 32, 
        marginBottom: 0,
        backgroundColor: '#fff'
      }}>
        {/* Enhanced Refresh Button with Last Refresh Time */}
        <View style={{ 
          position: 'absolute', 
          top: 32, 
          right: 20, 
          zIndex: 10,
          alignItems: 'center'
        }}>
          <TouchableOpacity 
            onPress={onRefresh}
            disabled={refreshing}
            style={{
              backgroundColor: '#219a6f',
              borderRadius: 20,
              padding: 8,
              elevation: 3,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.1,
              shadowRadius: 4,
            }}
          >
            <MaterialIcons 
              name="refresh" 
              size={20} 
              color="#fff" 
              style={{ 
                transform: [{ rotate: refreshing ? '360deg' : '0deg' }] 
              }} 
            />
          </TouchableOpacity>
          <Text style={{ 
            fontSize: 10, 
            color: '#666', 
            marginTop: 4,
            textAlign: 'center'
          }}>
            {lastRefreshTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
        
        <View style={{ alignItems: 'center', marginTop: 32 }}>
          <View style={{ 
            backgroundColor: '#fff', 
            borderRadius: 24, 
            padding: 18, 
            elevation: 6, 
            shadowColor: '#000', 
            shadowOpacity: 0.12, 
            shadowRadius: 8, 
            shadowOffset: { width: 0, height: 2 } 
          }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ 
                width: 80, 
                height: 80, 
                borderRadius: 40, 
                backgroundColor: '#3b5b75', 
                justifyContent: 'center', 
                alignItems: 'center', 
                marginBottom: 10, 
                borderWidth: 3, 
                borderColor: '#fff', 
                elevation: 2 
              }}>
                {group.image ? (
                  <Image source={{ uri: group.image }} style={{ width: '100%', height: '100%', borderRadius: 40 }} />
                ) : (
                  <MaterialIcons
                    name={
                      group.type === 'Trip' ? 'flight' :
                      group.type === 'Home' ? 'home' :
                      group.type === 'Couple' ? 'favorite-border' :
                      'view-list'
                    }
                    size={44}
                    color="#fff"
                  />
                )}
              </View>
              <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#222', marginBottom: 2 }}>{group.name}</Text>
              <Text style={{ fontSize: 15, color: '#219a6f', marginBottom: 2 }}>{group.type}</Text>
              <Text style={{ fontSize: 13, color: '#666' }}>{members.length} members</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Balance Card */}
      <View style={{
        marginTop: -28,
        marginBottom: 18,
        padding: 18,
        backgroundColor: '#fff',
        borderRadius: 18,
        borderWidth: 1,
        borderColor: '#e0f2f1',
        marginHorizontal: 24,
        elevation: 4,
        shadowColor: '#219a6f',
        shadowOpacity: 0.10,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
      }}>
        <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#219a6f', marginBottom: 8, textAlign: 'center' }}>Balances</Text>
        {balances.length > 0 ? (
          balances.map(balance => {
            const color = balance.balance > 0 ? '#219a6f' : balance.balance < 0 ? '#e53935' : '#888';
            return (
              <View key={balance.userId || balance.id} style={{ 
                flexDirection: 'row', 
                alignItems: 'center', 
                marginBottom: 4, 
                justifyContent: 'space-between',
                paddingHorizontal: 8
              }}>
                <Text style={{ color: '#222', fontSize: 14, flex: 1 }}>
                  {balance.name || 'Unknown'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <MaterialIcons
                    name={balance.balance > 0 ? 'trending-up' : balance.balance < 0 ? 'trending-down' : 'check-circle'}
                    size={16}
                    color={color}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={{ color, fontWeight: 'bold', fontSize: 14 }}>
                    {balance.balance > 0 ? 'owed' : balance.balance < 0 ? 'owes' : 'settled'} ${Math.abs(balance.balance).toFixed(2)}
                  </Text>
                </View>
              </View>
            );
          })
        ) : (
          <Text style={{ color: '#8E8E93', textAlign: 'center' }}>No balances to show.</Text>
        )}
      </View>

      {/* Expense Summary Card */}
      <View style={{
        marginTop: 8,
        marginBottom: 18,
        padding: 20,
        backgroundColor: '#fff',
        borderRadius: 18,
        borderWidth: 1,
        borderColor: '#e0f2f1',
        marginHorizontal: 16,
        elevation: 4,
        shadowColor: '#219a6f',
        shadowOpacity: 0.10,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#219a6f', textAlign: 'center' }}>Expense Summary</Text>
          {refreshing && (
            <ActivityIndicator size="small" color="#219a6f" style={{ marginLeft: 8 }} />
          )}
        </View>
        
        {/* Main Stats Row */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#222', marginBottom: 4 }}>
              ${transactions.reduce((sum, t) => sum + (t.amount || 0), 0).toFixed(0)}
            </Text>
            <Text style={{ fontSize: 12, color: '#666', textAlign: 'center' }} numberOfLines={2}>Total Expenses</Text>
          </View>
          
          <View style={{ width: 1, backgroundColor: '#e0f2f1', marginHorizontal: 8 }} />
          
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#219a6f', marginBottom: 4 }}>
              {transactions.length}
            </Text>
            <Text style={{ fontSize: 12, color: '#666', textAlign: 'center' }} numberOfLines={2}>Transactions</Text>
          </View>
          
          <View style={{ width: 1, backgroundColor: '#e0f2f1', marginHorizontal: 8 }} />
          
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#666', marginBottom: 4 }}>
              ${members.length > 0 ? (transactions.reduce((sum, t) => sum + (t.amount || 0), 0) / members.length).toFixed(0) : '0'}
            </Text>
            <Text style={{ fontSize: 12, color: '#666', textAlign: 'center' }} numberOfLines={2}>Avg per Person</Text>
          </View>
        </View>
        
        {/* Additional Stats Row */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#444', marginBottom: 2 }}>
              {members.length}
            </Text>
            <Text style={{ fontSize: 11, color: '#888', textAlign: 'center' }}>Members</Text>
          </View>
          
          <View style={{ width: 1, backgroundColor: '#e0f2f1', marginHorizontal: 8 }} />
          
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#444', marginBottom: 2 }}>
              ${transactions.length > 0 ? (transactions.reduce((sum, t) => sum + (t.amount || 0), 0) / transactions.length).toFixed(0) : '0'}
            </Text>
            <Text style={{ fontSize: 11, color: '#888', textAlign: 'center' }}>Avg per Transaction</Text>
          </View>
          
          <View style={{ width: 1, backgroundColor: '#e0f2f1', marginHorizontal: 8 }} />
          
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#444', marginBottom: 2 }}>
              {transactions.length > 0 ? new Date(transactions[0]?.createdAt || Date.now()).toLocaleDateString() : 'N/A'}
            </Text>
            <Text style={{ fontSize: 11, color: '#888', textAlign: 'center' }}>Latest Transaction</Text>
          </View>
        </View>
        

      </View>

      {/* Members Grid Section */}
      <View style={{ marginTop: 8, paddingHorizontal: 10 }}>
        <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#219a6f', marginBottom: 8, marginLeft: 4 }}>Members</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' }}>
          {members.length > 0 ? (
            members.map((member, index) => {
              const memberKey = `${member.id}-${index}`; // Use index to ensure uniqueness
              return (
                <View 
                  key={memberKey} 
                  style={{
                    width: '44%',
                    backgroundColor: '#fff',
                    borderRadius: 14,
                    padding: 14,
                    margin: '3%',
                    alignItems: 'center',
                    marginBottom: 12,
                    elevation: 2,
                    shadowColor: '#219a6f',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.10,
                    shadowRadius: 3,
                    borderWidth: 1,
                    borderColor: '#e0f2f1',
                    position: 'relative',
                  }}
                >
                  {/* Delete Button */}
                  <TouchableOpacity
                    onPress={() => deleteMember(member.id, member.name)}
                    style={{
                      position: 'absolute',
                      top: -8,
                      right: -8,
                      backgroundColor: '#e53935',
                      borderRadius: 12,
                      width: 24,
                      height: 24,
                      justifyContent: 'center',
                      alignItems: 'center',
                      elevation: 3,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.2,
                      shadowRadius: 2,
                      zIndex: 10,
                    }}
                  >
                    <MaterialIcons name="close" size={16} color="#fff" />
                  </TouchableOpacity>
                  
                  {/* Member Content */}
                  <TouchableOpacity
                    style={{ alignItems: 'center', width: '100%' }}
                    onPress={() => {
                      setSelectedMember(member);
                      setShowMemberDetail(true);
                    }}
                  >
                  <View style={{ 
                    width: 44, 
                    height: 44, 
                    borderRadius: 22, 
                    backgroundColor: '#219a6f', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    marginBottom: 6 
                  }}>
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 20 }}>
                      {member.name ? member.name.charAt(0).toUpperCase() : '?'}
                    </Text>
                  </View>
                  <Text style={{ 
                    fontSize: 15, 
                    fontWeight: '600', 
                    color: '#222', 
                    marginBottom: 2, 
                    textAlign: 'center' 
                  }} numberOfLines={1}>
                    {member.name || member.email || 'Unknown'}
                  </Text>
                  {member.email && (
                    <Text style={{ 
                      fontSize: 13, 
                      color: '#666', 
                      textAlign: 'center' 
                    }} numberOfLines={1}>
                      {member.email}
                    </Text>
                  )}
                  </TouchableOpacity>
                </View>
              );
            })
          ) : (
            <Text style={{ color: '#8E8E93', textAlign: 'center', marginTop: 20 }}>No members in this group.</Text>
          )}
        </View>
      </View>

      {/* Recent Activity Section */}
      <View style={{ marginTop: 24, paddingHorizontal: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, marginLeft: 4 }}>
          <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#219a6f' }}>Transaction History</Text>
          {transactions.length > 8 && (
            <Text style={{ fontSize: 13, color: '#219a6f' }}>{transactions.length} total</Text>
          )}
        </View>
        {transactions.length === 0 ? (
          <Text style={{ color: '#8E8E93', textAlign: 'center' }}>No activity yet.</Text>
        ) : (
          transactions.slice(0, 8).map((transaction) => (
            <View key={transaction._id} style={{
              marginBottom: 14,
              padding: 16,
              backgroundColor: '#fff',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#e0f2f1',
              elevation: 2,
              shadowColor: '#219a6f',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.10,
              shadowRadius: 3,
            }}>
              {/* Expense Header */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <MaterialIcons 
                  name="receipt" 
                  size={20} 
                  color="#219a6f" 
                  style={{ marginRight: 8 }} 
                />
                <Text style={{ fontWeight: 'bold', fontSize: 16, color: '#222', flex: 1 }}>
                  {transaction.description || 'No description'}
                </Text>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#219a6f' }}>
                  ${(transaction.amount || 0).toFixed(2)}
                </Text>
              </View>

              {/* Expense Details */}
              <View style={{ marginBottom: 8 }}>
                <Text style={{ fontSize: 14, color: '#555', marginBottom: 2 }}>
                  Paid by: <Text style={{ color: '#222', fontWeight: '600' }}>
                    {transaction.paidBy?.name || 'Unknown'}
                  </Text>
                </Text>
                
                {/* Split Information */}
                {transaction.splits && transaction.splits.length > 0 && (
                  <View style={{ marginTop: 6 }}>
                    <Text style={{ fontSize: 14, color: '#555', marginBottom: 4, fontWeight: '500' }}>
                      Split Details:
                    </Text>

                    {transaction.splits.map((split, idx) => {
                      // Handle different data structures for userId
                      let splitUserId: string;
                      let splitUserName: string;
                      
                      if (typeof split.userId === 'string') {
                        splitUserId = split.userId;
                        splitUserName = 'Unknown'; // Will be enriched later
                      } else if (split.userId && typeof split.userId === 'object') {
                        splitUserId = split.userId._id || split.userId.id || '';
                        splitUserName = split.userId.name || split.userId.userName || 'Unknown';
                      } else {
                        splitUserId = '';
                        splitUserName = 'Unknown';
                      }
                      
                      // Try to find user name from members list first (faster than API call)
                      if (splitUserName === 'Unknown' && splitUserId) {
                        const member = members.find(m => m.id === splitUserId || m._id === splitUserId);
                        if (member) {
                          splitUserName = member.name || member.userName || member.email || 'Unknown';
                        }

                      }
                      
                      const isPayer = splitUserId === transaction.paidBy?._id || splitUserId === transaction.paidBy?.id;
                      const amount = split.amount || 0;
                      
                      // Calculate the correct amount to display
                      let displayAmount = amount;
                      let displayText = '';
                      let textColor = '#222';
                      
                      if (isPayer) {
                        // For the payer, show how much they paid minus their share
                        const netContribution = transaction.amount - amount;
                        displayAmount = netContribution;
                        displayText = netContribution > 0 ? 'paid extra' : 'paid';
                        textColor = '#219a6f';
                      } else {
                        // For others, show how much they owe
                        displayAmount = amount;
                        displayText = 'owes';
                        textColor = '#e53935';
                      }
                      
                      return (
                        <View key={idx} style={{ 
                          flexDirection: 'row', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          paddingVertical: 2,
                          paddingHorizontal: 8,
                          backgroundColor: isPayer ? '#f0f8ff' : '#fff5f5',
                          borderRadius: 6,
                          marginBottom: 2
                        }}>
                          <Text style={{ 
                            fontSize: 13, 
                            color: '#222',
                            fontWeight: '500'
                          }}>
                            {splitUserName}
                          </Text>
                          <Text style={{ 
                            fontSize: 13, 
                            color: textColor, 
                            fontWeight: 'bold'
                          }}>
                            {displayText} ${Math.abs(displayAmount).toFixed(2)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Date */}
              <View style={{ 
                borderTopWidth: 1, 
                borderTopColor: '#f0f0f0', 
                paddingTop: 8,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <Text style={{ fontSize: 12, color: '#aaa' }}>
                  {transaction.createdAt ? new Date(transaction.createdAt).toLocaleDateString() : ''}
                </Text>
                <Text style={{ fontSize: 12, color: '#aaa' }}>
                  {transaction.createdAt ? new Date(transaction.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                </Text>
              </View>
            </View>
          ))
        )}
        
        {/* Show More Button if there are more transactions */}
        {transactions.length > 8 && (
          <TouchableOpacity style={{
            padding: 12,
            backgroundColor: '#f8f9fa',
            borderRadius: 8,
            alignItems: 'center',
            marginTop: 8,
            borderWidth: 1,
            borderColor: '#e0f2f1'
          }}>
            <Text style={{ color: '#219a6f', fontWeight: '600', fontSize: 14 }}>
              View All {transactions.length} Transactions
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Member Detail Modal */}
      {showMemberDetail && selectedMember && (
        <View style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          zIndex: 1000,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}>
          <View style={{
            backgroundColor: '#fff',
            borderRadius: 16,
            padding: 24,
            width: '100%',
            maxHeight: '80%',
            elevation: 8,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.25,
            shadowRadius: 8,
          }}>
            <TouchableOpacity 
              onPress={() => setShowMemberDetail(false)} 
              style={{
                position: 'absolute',
                top: 16,
                right: 16,
                zIndex: 1,
              }}
            >
              <MaterialIcons name="close" size={28} color="#222" />
            </TouchableOpacity>
            
            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              <View style={{ 
                width: 60, 
                height: 60, 
                borderRadius: 30, 
                backgroundColor: '#219a6f', 
                alignItems: 'center', 
                justifyContent: 'center', 
                marginBottom: 12 
              }}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 24 }}>
                  {selectedMember.name ? selectedMember.name.charAt(0).toUpperCase() : '?'}
                </Text>
              </View>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#222', marginBottom: 4 }}>
                {selectedMember.name || 'Unknown'}
              </Text>
              {selectedMember.email && (
                <Text style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>
                  {selectedMember.email}
                </Text>
              )}
              
              {/* Member's Balance */}
              {(() => {
                const memberBalance = balances.find(b => b.userId === selectedMember.id || b.id === selectedMember.id);
                const balanceAmount = memberBalance ? memberBalance.balance : 0;
                const balanceColor = balanceAmount > 0 ? '#219a6f' : balanceAmount < 0 ? '#e53935' : '#888';
                
                return (
                  <Text style={{
                    fontSize: 18,
                    fontWeight: 'bold',
                    color: balanceColor,
                    marginBottom: 8,
                    textAlign: 'center',
                  }}>
                    {balanceAmount > 0
                      ? `Owed $${balanceAmount.toFixed(2)}`
                      : balanceAmount < 0
                      ? `Owes $${Math.abs(balanceAmount).toFixed(2)}`
                      : 'Settled up'}
                  </Text>
                );
              })()}
            </View>
            
            <View style={{ width: '100%', borderBottomWidth: 1, borderBottomColor: '#eee', marginBottom: 12 }} />
            
            <Text style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 16, color: '#222' }}>
              Member's Transactions
            </Text>
            
            <ScrollView style={{ maxHeight: 300 }}>
              {(() => {
                const memberTransactions = transactions.filter(t => 
                  t.paidBy?._id === selectedMember.id || 
                  t.splits?.some(s => s.userId?._id === selectedMember.id)
                );
                
                if (memberTransactions.length === 0) {
                  return (
                    <Text style={{ color: '#888', textAlign: 'center', fontStyle: 'italic' }}>
                      No transactions for this member yet
                    </Text>
                  );
                }
                
                return memberTransactions.slice(0, 5).map((transaction) => (
                  <View key={transaction._id} style={{
                    padding: 12,
                    backgroundColor: '#f8f9fa',
                    borderRadius: 8,
                    marginBottom: 8,
                    borderWidth: 1,
                    borderColor: '#e0f2f1',
                  }}>
                    <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#222', marginBottom: 4 }}>
                      {transaction.description || 'No description'}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#555', marginBottom: 2 }}>
                      Amount: <Text style={{ color: '#222', fontWeight: '600' }}>
                        ${(transaction.amount || 0).toFixed(2)}
                      </Text>
                    </Text>
                    <Text style={{ fontSize: 12, color: '#555', marginBottom: 2 }}>
                      Paid by: <Text style={{ color: '#222' }}>
                        {transaction.paidBy?.name || 'Unknown'}
                      </Text>
                    </Text>
                    {(() => {
                      const memberSplit = transaction.splits?.find(s => s.userId?._id === selectedMember.id);
                      if (memberSplit) {
                        const isPayer = transaction.paidBy?._id === selectedMember.id;
                        const amount = memberSplit.amount || 0;
                        let displayText = '';
                        let textColor = '#222';
                        
                        if (isPayer) {
                          const netContribution = transaction.amount - amount;
                          displayText = netContribution > 0 ? `Paid extra $${netContribution.toFixed(2)}` : 'Paid';
                          textColor = '#219a6f';
                        } else {
                          displayText = `Owes $${amount.toFixed(2)}`;
                          textColor = '#e53935';
                        }
                        
                        return (
                          <Text style={{ fontSize: 12, color: textColor, fontWeight: '600' }}>
                            {displayText}
                          </Text>
                        );
                      }
                      return null;
                    })()}
                    <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>
                      {transaction.createdAt ? new Date(transaction.createdAt).toLocaleDateString() : ''}
                    </Text>
                  </View>
                ));
              })()}
            </ScrollView>
            
            {(() => {
              const memberTransactions = transactions.filter(t => 
                t.paidBy?._id === selectedMember.id || 
                t.splits?.some(s => s.userId?._id === selectedMember.id)
              );
              
              if (memberTransactions.length > 5) {
                return (
                  <TouchableOpacity style={{
                    padding: 8,
                    backgroundColor: '#f0f8ff',
                    borderRadius: 6,
                    alignItems: 'center',
                    marginTop: 8,
                    borderWidth: 1,
                    borderColor: '#e0f2f1'
                  }}>
                    <Text style={{ color: '#219a6f', fontWeight: '600', fontSize: 12 }}>
                      View All {memberTransactions.length} Transactions
                    </Text>
                  </TouchableOpacity>
                );
              }
              return null;
            })()}
          </View>
        </View>
      )}
    </ScrollView>
  );
};

export default GroupDetailsScreen; 