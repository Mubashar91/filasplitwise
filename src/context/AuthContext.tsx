import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { userAPI } from '../utils/api';

interface UserData {
  id: string;
  name: string;
  email: string;
}

interface AuthContextType {
  user: UserData | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check if user is logged in on app start
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const parsedUser = JSON.parse(userData);
          setUser(parsedUser);
        }
      } catch (error) {
        console.error('Error checking auth status:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuthStatus();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      console.log('Attempting login with:', email);
      
      // Auto-register for testing (remove in production)
      if (email === 'cha@gmail.com' && password === 'password123') {
        console.log('Auto-registering user for testing...');
        try {
          await userAPI.register({
            name: 'Test User',
            email: email,
            password: password,
          });
          console.log('Registration successful');
        } catch (regError: any) {
          console.log('User might already exist, continuing with login...');
        }
      }

      const response = await userAPI.login({
        email,
        password,
      });

      console.log('Login response:', response.data);

      if (response.data.id && response.data.email) {
        const userData: UserData = {
          id: response.data.id,
          name: response.data.name,
          email: response.data.email,
        };

        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        setUser(userData);
        console.log('User state updated, isAuthenticated should now be true');
        return true;
      } else {
        console.log('Invalid response format');
        return false;
      }
    } catch (error: any) {
      console.error('Login error:', error.response?.data || error.message);
      return false;
    }
  };

  const register = async (name: string, email: string, password: string): Promise<boolean> => {
    try {
      const response = await userAPI.register({
        name,
        email,
        password,
      });

      if (response.data.id) {
        const userData: UserData = {
          id: response.data.id,
          name: response.data.name,
          email: response.data.email,
        };

        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        setUser(userData);
        return true;
      }
      return false;
    } catch (error: any) {
      console.error('Registration error:', error.response?.data || error.message);
      return false;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem('userData');
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    logout,
    register,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}; 