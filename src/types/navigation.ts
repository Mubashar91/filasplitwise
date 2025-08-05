import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

// Define all navigation types in one place
export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  SignUp: undefined;
  MainApp: undefined;
  AddGroupMembers: { groupId: string; groupName: string };
  GroupDetails: { groupId: string };
  Friends: undefined;
  Groups: undefined;
  Activity: undefined;
  Account: undefined;
};

// Navigation prop type for useNavigation hook
export type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

// User data interface
export interface UserData {
  id: string;
  name: string;
  email: string;
} 