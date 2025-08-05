import api from '../axios';

export const createGroup = async (groupData) => {
  const response = await api.post('/groups', groupData);
  return response.data;
};

export const getUserGroups = async (userId) => {
  const response = await api.get(`/groups/${userId}`);
  return response.data;
};

export const deleteGroup = async (groupId) => {
  const response = await api.delete(`/groups/${groupId}`);
  return response.data;
};

export const addGroupMember = async (groupId, userId) => {
  const response = await api.put(`/groups/${groupId}/add`, { userId });
  return response.data;
};

export const removeGroupMember = async (groupId, userId) => {
  const response = await api.put(`/groups/${groupId}/remove`, { userId });
  return response.data;
}; 