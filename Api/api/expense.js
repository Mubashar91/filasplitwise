import api from '../axios';

// Create a new expense (group or friend)
export const createExpense = async (expenseData) => {
  try {
    const response = await api.post('/expenses', expenseData);
    return {
      success: response.data.success !== false,
      ...response.data
    };
  } catch (error) {
    console.error('Error creating expense:', error.response ? error.response.data : error.message);
    if (error.response) {
      const { data, status } = error.response;
      if (status === 400 && data.message) {
        throw {
          response: {
            data: {
              message: data.message || 'Invalid request data',
              ...data
            }
          }
        };
      }
      throw {
        response: {
          data: {
            message: data.message || 'Server error occurred',
            ...data
          }
        }
      };
    } else if (error.request) {
      throw {
        response: {
          data: {
            message: 'Network error. Please check your internet connection.'
          }
        }
      };
    } else {
      throw {
        response: {
          data: {
            message: error.message || 'An error occurred'
          }
        }
      };
    }
  }
};

// Get all expenses for a group
export const getExpensesByGroup = async (groupId) => {
  try {
    const response = await api.get(`/expenses/${groupId}`);
    return response.data.data;
  } catch (error) {
    console.error('Error fetching group expenses:', error.response ? error.response.data : error.message);
    throw error;
  }
};

// (Optional) Get all expenses for a friend-to-friend (if you add such an endpoint)
export const getExpensesByFriend = async (friendId) => {
  try {
    const response = await api.get(`/expenses/friend/${friendId}`);
    return response.data.data;
  } catch (error) {
    console.error('Error fetching friend expenses:', error.response ? error.response.data : error.message);
    throw error;
  }
}; 