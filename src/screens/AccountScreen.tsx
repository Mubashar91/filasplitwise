import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';

const AccountScreen = () => {
  const { user, logout } = useAuth();



  const handleLogout = async () => {
    console.log('Logout button pressed');
    
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
              // Navigation will be handled automatically by the AuthContext
            } catch (error) {
              console.error('Error during logout:', error);
              Alert.alert('Error', 'Failed to logout. Please try again.');
    }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Account</Text>
        <TouchableOpacity>
          <MaterialIcons name="search" size={28} color="#222" />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatar} />
            <TouchableOpacity style={styles.cameraIcon}>
              <MaterialIcons name="photo-camera" size={20} color="#222" />
            </TouchableOpacity>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.name || 'Your Name'}</Text>
            <Text style={styles.profileEmail}>{user?.email || 'your@email.com'}</Text>
          </View>
          <TouchableOpacity style={styles.editIcon}>
            <MaterialIcons name="edit" size={22} color="#222" />
          </TouchableOpacity>
        </View>
        {/* Action Rows */}
        <TouchableOpacity style={styles.row}>
          <MaterialIcons name="qr-code" size={26} color="#222" style={styles.rowIcon} />
          <Text style={styles.rowText}>Scan code</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.row}>
          <MaterialIcons name="diamond" size={26} color="#8e24aa" style={styles.rowIcon} />
          <Text style={styles.rowText}>Splitwise Pro</Text>
        </TouchableOpacity>
        {/* Preferences Section */}
        <Text style={styles.sectionLabel}>Preferences</Text>
        <TouchableOpacity style={styles.row}>
          <MaterialIcons name="mail-outline" size={26} color="#222" style={styles.rowIcon} />
          <Text style={styles.rowText}>Email settings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.row}>
          <MaterialIcons name="notifications-none" size={26} color="#222" style={styles.rowIcon} />
          <Text style={styles.rowText}>Device and push notification settings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.row}>
          <MaterialIcons name="lock-outline" size={26} color="#222" style={styles.rowIcon} />
          <Text style={styles.rowText}>Passcode</Text>
        </TouchableOpacity>
        {/* Feedback Section */}
        <Text style={styles.sectionLabel}>Feedback</Text>
        <TouchableOpacity style={styles.row}>
          <MaterialIcons name="star-border" size={26} color="#222" style={styles.rowIcon} />
          <Text style={styles.rowText}>Rate Splitwise</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.row}>
          <MaterialIcons name="support-agent" size={26} color="#222" style={styles.rowIcon} />
          <Text style={styles.rowText}>Contact Splitwise support</Text>
        </TouchableOpacity>
        {/* Log out */}
        <TouchableOpacity style={styles.logoutRow} onPress={handleLogout}>
          <MaterialIcons name="logout" size={26} color="#219a6f" style={styles.rowIcon} />
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>
        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Made with ✨ in Providence, RI, USA{"\n"}Copyright © 2025 Splitwise, Inc.{"\n"}P.S. <Text style={styles.bunnies}>Bunnies!</Text></Text>
          <Text style={styles.privacy}>Privacy Policy</Text>
          <Text style={styles.version}>v24.7.1/780</Text>
          {/* Geometric pattern and bunny image placeholder */}
          <View style={styles.patternRow}>
            {["#219a6f", "#e67c2f", "#003049", "#6c3483", "#16a085", "#219a6f", "#e67c2f", "#003049", "#6c3483", "#16a085"].map((color, i) => (
              <View key={i} style={[styles.triangle, { left: i * 40, borderBottomColor: color }]} />
            ))}
            {/* Bunny image placeholder */}
            <View style={styles.bunnyPlaceholder} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 10,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  topBarTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#219a6f',
    letterSpacing: 0.2,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 22,
    marginHorizontal: 18,
    marginTop: 24,
    marginBottom: 18,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#222',
    marginTop: 18,
    marginLeft: 24,
    marginBottom: 8,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    marginBottom: 18,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#17635a',
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 2,
    borderWidth: 1,
    borderColor: '#bbb',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#222',
  },
  profileEmail: {
    fontSize: 15,
    color: '#757575',
    marginTop: 2,
  },
  editIcon: {
    marginLeft: 8,
    padding: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#f2f2f2',
    backgroundColor: '#fff',
  },
  rowIcon: {
    marginRight: 18,
  },
  rowText: {
    fontSize: 17,
    color: '#222',
    fontWeight: '400',
    flex: 1,
  },
  sectionLabel: {
    marginTop: 28,
    marginLeft: 24,
    marginBottom: 8,
    color: '#757575',
    fontWeight: 'bold',
    fontSize: 15,
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  logoutText: {
    color: '#219a6f',
    fontSize: 19,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  footer: {
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 16,
  },
  footerText: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
  },
  bunnies: {
    color: '#219a6f',
    fontWeight: 'bold',
  },
  privacy: {
    color: '#219a6f',
    fontWeight: 'bold',
    fontSize: 15,
    marginBottom: 4,
  },
  version: {
    color: '#888',
    fontSize: 13,
    marginBottom: 8,
  },
  patternRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 40,
    width: '100%',
    justifyContent: 'flex-start',
    marginTop: 12,
  },
  triangle: {
    position: 'absolute',
    bottom: 0,
    width: 0,
    height: 0,
    borderLeftWidth: 20,
    borderRightWidth: 20,
    borderBottomWidth: 40,
    borderStyle: 'solid',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#219a6f',
  },
  bunnyPlaceholder: {
    position: 'absolute',
    right: 10,
    bottom: 0,
    width: 40,
    height: 40,
    backgroundColor: '#eee',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#bbb',
    zIndex: 2,
  },
  scrollContent: {
    paddingBottom: 40,
  },
});

export default AccountScreen; 
