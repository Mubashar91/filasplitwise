import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface BottomTabBarProps {
  activeTab: 'Groups' | 'Friends' | 'Activity' | 'Account';
  onTabPress: (tab: 'Groups' | 'Friends' | 'Activity' | 'Account') => void;
}

const tabs = [
  { key: 'Groups', label: 'Groups', icon: 'groups' },
  { key: 'Friends', label: 'Friends', icon: 'person' },
  { key: 'Activity', label: 'Activity', icon: 'show-chart' },
  { key: 'Account', label: 'Account', icon: 'account-circle' },
] as const;

type TabKey = typeof tabs[number]['key'];

const BottomTabBar: React.FC<BottomTabBarProps> = ({ activeTab, onTabPress }) => (
  <View style={styles.container}>
    {tabs.map(tab => (
      <TouchableOpacity
        key={tab.key}
        style={styles.tab}
        onPress={() => onTabPress(tab.key as TabKey)}
        accessibilityLabel={tab.label}
      >
        <MaterialIcons
          name={tab.icon}
          size={28}
          color={activeTab === tab.key ? '#219a6f' : '#757575'}
        />
        <Text style={[styles.label, activeTab === tab.key && styles.activeLabel]}>{tab.label}</Text>
        {activeTab === tab.key && <View style={styles.indicator} />}
      </TouchableOpacity>
    ))}
  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    height: 60,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: '#fff',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  label: {
    color: '#757575',
    fontSize: 12,
    marginTop: 2,
    fontWeight: 'bold',
  },
  activeLabel: {
    color: '#219a6f',
  },
  indicator: {
    width: 24,
    height: 3,
    backgroundColor: '#219a6f',
    borderRadius: 2,
    marginTop: 2,
  },
});

export default BottomTabBar; 