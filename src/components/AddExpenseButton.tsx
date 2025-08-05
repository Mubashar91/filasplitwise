import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

const AddExpenseButton = ({ onPress }: { onPress?: () => void }) => (
  <TouchableOpacity style={styles.addExpenseButton} onPress={onPress} activeOpacity={0.85}>
    <MaterialIcons name="receipt" size={28} color="#fff" />
    <Text style={styles.addExpenseText}>Add expense</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  addExpenseButton: {
    position: 'absolute',
    bottom: 78,
    right: 24,
    flexDirection: 'row',
    backgroundColor: '#219a6f',
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 14,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    zIndex: 100,
  },
  addExpenseText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 17,
    marginLeft: 10,
  },
});

export default AddExpenseButton; 