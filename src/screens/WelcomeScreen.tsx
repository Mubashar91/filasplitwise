import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { NavigationProp } from '../types/navigation';

const WelcomeScreen = () => {
  const navigation = useNavigation<NavigationProp>();

  const handleSignUp = () => {
    navigation.navigate('SignUp');
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  const handleGoogleSignIn = () => {
    // Google sign-in logic would go here
    // For now, just navigate to main app
    navigation.navigate('MainApp');
  };

  return (
  <View style={styles.container}>
    {/* Logo and App Name */}
    <View style={styles.logoContainer}>
      {/* Replace with your logo image if available */}
      <View style={styles.logoPlaceholder} />
      <Text style={styles.appName}>Splitwise</Text>
    </View>
    {/* Buttons */}
      <TouchableOpacity style={styles.signupButton} onPress={handleSignUp}>
      <Text style={styles.signupButtonText}>Sign up</Text>
    </TouchableOpacity>
      <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
      <Text style={styles.loginButtonText}>Log in</Text>
    </TouchableOpacity>
      <TouchableOpacity style={styles.googleButton} onPress={handleGoogleSignIn}>
      <Image source={{ uri: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Google_%22G%22_Logo.svg' }} style={styles.googleIcon} />
      <Text style={styles.googleButtonText}>Sign in with Google</Text>
    </TouchableOpacity>
    {/* Footer Links */}
    <View style={styles.footer}>
      <Text style={styles.footerLink}>Terms</Text>
      <Text style={styles.footerDivider}>|</Text>
      <Text style={styles.footerLink}>Privacy Policy</Text>
      <Text style={styles.footerDivider}>|</Text>
      <Text style={styles.footerLink}>Contact us</Text>
    </View>
  </View>
);
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoPlaceholder: {
    width: 120,
    height: 120,
    backgroundColor: '#b2dfdb',
    borderRadius: 16,
    marginBottom: 12,
  },
  appName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 8,
  },
  signupButton: {
    width: '100%',
    backgroundColor: '#219a6f',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
    elevation: 2,
  },
  signupButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  loginButton: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    elevation: 1,
  },
  loginButtonText: {
    color: '#222',
    fontSize: 18,
    fontWeight: 'bold',
  },
  googleButton: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#ddd',
    flexDirection: 'row',
    justifyContent: 'center',
    elevation: 1,
  },
  googleIcon: {
    width: 24,
    height: 24,
    marginRight: 12,
  },
  googleButtonText: {
    color: '#222',
    fontSize: 18,
    fontWeight: 'bold',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  footerLink: {
    color: '#219a6f',
    fontSize: 15,
    marginHorizontal: 4,
    textDecorationLine: 'underline',
  },
  footerDivider: {
    color: '#888',
    fontSize: 15,
    marginHorizontal: 2,
  },
});

export default WelcomeScreen; 