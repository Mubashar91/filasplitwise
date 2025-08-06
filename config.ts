// API Configuration
export const API_CONFIG = {
  baseURL: 'http://192.168.11.221:5000/api', // Change this to your actual API base URL
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
};

// App Configuration
export const APP_CONFIG = {
  name: 'SplitWays',
  version: '0.0.1',
  environment: __DEV__ ? 'development' : 'production',
};

export default API_CONFIG; 