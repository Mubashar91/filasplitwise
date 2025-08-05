import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { NavigationProp } from '../types/navigation';

const SignUpScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSignUp = async () => {
    console.log('1. Sign up button clicked');
    
    // Basic validation
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return;
    }

    console.log('2. All validations passed, preparing API call');
    
    try {
      setIsLoading(true);
      console.log('3. Calling register function from AuthContext...');
      
      const success = await register(name, email, password);
      console.log('4. Registration successful:', success);
      
      if (success) {
        console.log('5. Registration completed, navigation will be handled automatically');
      } else {
        Alert.alert('Registration Failed', 'Failed to create account. Please try again.');
      }
      
    } catch (error: any) {
      console.error('5. Registration error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      
      const errorMessage = error.response?.data?.message || 'Failed to create account. Please try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity 
          onPress={handleBack} 
          accessibilityLabel="Back" 
          disabled={isLoading}
        >
          <MaterialIcons 
            name="arrow-back" 
            size={28} 
            color={isLoading ? '#a0a0a0' : '#222'} 
          />
        </TouchableOpacity>
      </View>
      
      <Text style={styles.title}>Sign up for Splitwise</Text>
      
      <Text style={styles.label}>Full Name</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        style={styles.input}
        placeholder=""
        autoCapitalize="words"
        editable={!isLoading}
      />
      
      <Text style={styles.label}>Email address</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        style={styles.input}
        keyboardType="email-address"
        autoCapitalize="none"
        editable={!isLoading}
      />
      
      <Text style={styles.label}>Password</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        style={styles.input}
        secureTextEntry
        editable={!isLoading}
      />
      
      <Text style={styles.label}>Confirm Password</Text>
      <TextInput
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        style={styles.input}
        secureTextEntry
        editable={!isLoading}
      />
      
      <TouchableOpacity 
        style={[styles.signupButton, isLoading && styles.signupButtonDisabled]} 
        onPress={handleSignUp}
        disabled={isLoading}
      >
        <Text style={styles.signupButtonText}>
          {isLoading ? 'Creating Account...' : 'Sign up'}
        </Text>
      </TouchableOpacity>
      
      {/* Login button */}
      <TouchableOpacity onPress={handleLogin} style={{ marginTop: 24, alignItems: 'center' }}>
        <Text style={{ color: '#219a6f', fontWeight: 'bold', fontSize: 16 }}>
          Already have an account? Log in
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 32,
    marginLeft: 0,
  },
  label: {
    fontSize: 15,
    color: '#757575',
    fontWeight: 'bold',
    marginBottom: 4,
    marginTop: 16,
  },
  input: {
    borderBottomWidth: 2,
    borderBottomColor: '#219a6f',
    fontSize: 18,
    paddingVertical: 8,
    marginBottom: 8,
    color: '#222',
  },
  signupButton: {
    backgroundColor: '#219a6f',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 16,
    elevation: 2,
  },
  signupButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  loginLink: {
    color: '#219a6f',
    fontSize: 17,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 8,
    textDecorationLine: 'underline',
  },
  disabledButton: {
    backgroundColor: '#a0a0a0',
  },
  disabledLink: {
    color: '#a0a0a0',
  },
  signupButtonDisabled: {
    backgroundColor: '#a0a0a0',
  },
});

export default SignUpScreen;