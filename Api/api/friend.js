import api from '../axios';

export const addFriend = async (friendData) => {
  try {
    const response = await api.post('/friends', friendData);
    // Ensure we return the response data with success status
    return {
      success: response.data.success !== false, // Default to true if not specified
      ...response.data
    };
  } catch (error) {
    console.error('Error adding friend:', error.response ? error.response.data : error.message);
    
    // Enhanced error handling
    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      const { data, status } = error.response;
      
      if (status === 400 && data.message) {
        // Handle specific validation errors
        throw { 
          response: { 
            data: { 
              message: data.message || 'Invalid request data',
              ...data
            } 
          } 
        };
      }
      
      // For other server errors
      throw { 
        response: { 
          data: { 
            message: data.message || 'Server error occurred',
            ...data
          } 
        } 
      };
    } else if (error.request) {
      // The request was made but no response was received
      throw { 
        response: { 
          data: { 
            message: 'Network error. Please check your internet connection.' 
          } 
        } 
      };
    } else {
      // Something happened in setting up the request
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

export const getFriends = async (userId) => {
  try {
    // GET request to /api/friends/:userId
    const response = await api.get(`/friends/${userId}`);
    // The actual array of friends is in response.data.data
    return response.data.data;
  } catch (error) {
    console.error('Error fetching friends:', error.response ? error.response.data : error.message);
    throw error;
  }
}; 

export const deleteFriend = async (friendId) => {
  const response = await api.delete(`/friends/${friendId}`);
  return response.data;
}; 