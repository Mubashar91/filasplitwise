import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#fff',
  },

  scrollContent: {
    paddingBottom: 40,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    margin: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionLabel: {
    fontSize: 14,
    color: '#666',
    marginLeft: 24,
    marginTop: 16,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  rowIcon: {
    marginRight: 16,
  },
  rowText: {
    fontSize: 16,
    color: '#222',
    flex: 1,
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginTop: 16,
  },
  logoutText: {
    fontSize: 16,
    color: '#219a6f',
    fontWeight: '500',
  },
  footer: {
    marginTop: 32,
    marginBottom: 40,
    alignItems: 'center',
  },
  footerText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 14,
    lineHeight: 20,
  },
  bunnies: {
    color: '#ff6b6b',
    fontWeight: 'bold',
  },
  privacy: {
    marginTop: 12,
    color: '#219a6f',
    fontSize: 14,
  },
  version: {
    marginTop: 4,
    color: '#999',
    fontSize: 12,
  },


});

const AccountScreen = () => {
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Settings */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.row}>
            <MaterialIcons name="notifications-none" size={30} color="#222" style={styles.rowIcon} />
            <Text style={styles.rowText}>Device and push notification settings</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.row}>
            <MaterialIcons name="lock-outline" size={30} color="#222" style={styles.rowIcon} />
            <Text style={styles.rowText}>Passcode</Text>
          </TouchableOpacity>
        </View>
        
        {/* Feedback */}
        <Text style={styles.sectionLabel}>Feedback</Text>
        <View style={styles.section}>
          <TouchableOpacity style={styles.row}>
            <MaterialIcons name="star-border" size={30} color="#222" style={styles.rowIcon} />
            <Text style={styles.rowText}>Rate Splitwise</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.row}>
            <MaterialIcons name="support-agent" size={30} color="#222" style={styles.rowIcon} />
            <Text style={styles.rowText}>Contact Splitwise support</Text>
          </TouchableOpacity>
        </View>
        
        {/* Log out */}
        <TouchableOpacity style={styles.logoutRow}>
          <MaterialIcons name="logout" size={30} color="#219a6f" style={styles.rowIcon} />
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>
        
        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Made with  in Providence, RI, USA{"\n"}
            Copyright 2025 Splitwise, Inc.{"\n"}
          </Text>
          <Text style={styles.privacy}>Privacy Policy</Text>
          <Text style={styles.version}>v24.7.1/780</Text>
        </View>
      </ScrollView>
    </View>
  );
};

export default AccountScreen;
