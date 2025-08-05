import API from '../../Api/axios';
import { API_CONFIG } from '../../config';

// User API functions
export const userAPI = {
  register: (userData: any) => API.post('/users/register', userData),
  login: (credentials: any) => API.post('/users/login', credentials),
  getUser: (userId: string) => API.get(`/users/${userId}`),
};

// Group API functions
export const groupAPI = {
  getGroupMembers: (groupId: string) => API.get(`/groups/group/${groupId}/members`),
  getGroups: () => API.get('/groups'),
  createGroup: (groupData: any) => API.post('/groups', groupData),
  addMembersToGroup: (groupId: string, members: any[]) => API.post(`/groups/${groupId}/members`, { members }),
  removeMemberFromGroup: (groupId: string, memberId: string) => API.put(`/groups/${groupId}/remove`, { userId: memberId }),
};
  
// Expense API functions
export const expenseAPI = {
  getGroupExpenses: (groupId: string) => API.get(`/expenses/${groupId}`),
  getExpensesByGroup: (groupId: string, userId: string) => {
    const url = `/expenses/${groupId}?userId=${userId}`;
    console.log('🔍 Calling getExpensesByGroup with URL:', url);
    return API.get(url);
  },
  getGroupBalances: (groupId: string, userId: string) => API.get(`/expenses/group/${groupId}/balances?userId=${userId}`),
  getFriendExpenses: (userId: string, friendId: string) => API.get(`/expenses/friend/${userId}/${friendId}`),
  createExpense: (expenseData: any) => API.post('/expenses', expenseData),
};

// Activity API functions
export const activityAPI = {
  getUserActivity: (userId: string) => API.get(`/activity/${userId}`),
  getGroupActivity: (groupId: string) => API.get(`/activity/group/${groupId}`),
};

// Friend API functions
export const friendAPI = {
  getFriends: (userId: string) => API.get(`/friends/${userId}`),
  addFriend: (friendData: any) => API.post('/friends', friendData),
};

// Export the base API instance for custom requests
export { API };
export { API_CONFIG };
