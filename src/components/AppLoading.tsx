import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';

const AppLoading = ({ message = 'Loading...' }: { message?: string }) => (
  <View style={styles.container}>
    <ActivityIndicator size="large" color="#219a6f" />
    <Text style={styles.text}>{message}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  text: {
    marginTop: 16,
    fontSize: 18,
    color: '#219a6f',
    fontWeight: 'bold',
  },
});

export default AppLoading; 