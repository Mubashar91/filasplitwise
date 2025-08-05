import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Participant {
  id: string;
  name: string;
  amount: number;
  paid: boolean;
  actualPaid?: number; // Optional field for custom split amounts
}

interface ExpenseFormProps {
  selectedItem: {
    id: string;
    name: string;
    type: 'friend' | 'group';
    members?: Array<{ id: string; name: string }>;
  };
  userId: string;
  onBack: () => void;
  onSubmit: (expense: {
    description: string;
    amount: number;
    paidBy: string;
    splitType: 'equally' | 'custom';
    participants: Participant[];
  }) => void;
}

const ExpenseForm: React.FC<ExpenseFormProps> = ({ selectedItem, userId, onBack, onSubmit }) => {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [activeSplit, setActiveSplit] = useState<'me' | 'friend' | 'equally' | 'custom'>(
    selectedItem.type === 'group' ? 'equally' : 'equally'
  );
  const [customSplits, setCustomSplits] = useState<{ [id: string]: string }>({});
  const [error, setError] = useState<string | null>(null);

  // Determine members (for friend: you + friend, for group: all members)
  const members = selectedItem.type === 'friend'
    ? [
        { id: userId, name: 'You' },
        { id: selectedItem.id, name: selectedItem.name }
      ]
    : (selectedItem.members || []);

  // Initialize participants based on the selected item
  const initialParticipants: Participant[] = selectedItem.type === 'friend' 
    ? [
        { id: userId, name: 'You', amount: 0, paid: true },
        { id: selectedItem.id, name: selectedItem.name, amount: 0, paid: false }
      ]
    : selectedItem.members?.map(member => ({
        id: member.id,
        name: member.name,
        amount: 0,
        paid: member.id === userId
      })) || [];

  const [_participants, setParticipants] = useState<Participant[]>(initialParticipants);

  // Add state for selected payer
  const [_selectedPayerId, _setSelectedPayerId] = useState(userId);

  // Add this useEffect to reset customSplits when group changes
  useEffect(() => {
    // Reset custom splits when group or members change
    setCustomSplits({});
  }, [selectedItem.id, members.length]);

  // Add this useEffect to recalculate amounts when split type changes
  useEffect(() => {
    if (amount && (activeSplit === 'equally' || activeSplit === 'me')) {
      const totalAmount = parseFloat(amount);
      const totalMembers = members.length;
      const sharePerPerson = totalAmount / totalMembers;
      
      console.log('🔄 Recalculating for split type change:', {
        activeSplit,
        totalAmount,
        totalMembers,
        sharePerPerson
      });
      
      // Update participants based on split type
      setParticipants(prev => {
        return prev.map((p) => {
          if (activeSplit === 'equally') {
            // For equal splits, everyone owes their equal share
            return {
              ...p,
              amount: parseFloat(sharePerPerson.toFixed(2)), // Everyone owes equal share
              paid: p.id === userId // You are marked as paid
            };
          } else if (activeSplit === 'me') {
            // For "You paid", you owe 0, others owe their share
            return {
              ...p,
              amount: p.id === userId ? 0 : parseFloat(sharePerPerson.toFixed(2)),
              paid: p.id === userId
            };
          }
          return p;
        });
      });
    }
  }, [activeSplit, amount, members.length, userId]);

  const handleAmountChange = (text: string) => {
    // Allow only numbers and one decimal point
    if (/^\d*\.?\d*$/.test(text) || text === '') {
      setAmount(text);
      
      if ((activeSplit === 'equally' || activeSplit === 'me') && text) {
        const totalAmount = parseFloat(text);
        const totalMembers = members.length;
        const sharePerPerson = totalAmount / totalMembers;
        
        console.log('🔄 Equal split calculation:', {
          totalAmount,
          totalMembers,
          sharePerPerson,
          userId,
          activeSplit
        });
        
        // Update participants based on split type
        setParticipants(prev => {
          return prev.map((p) => {
            if (activeSplit === 'equally') {
              // For equal splits, everyone owes their equal share
              return {
                ...p,
                amount: parseFloat(sharePerPerson.toFixed(2)), // Everyone owes equal share
                paid: p.id === userId // You are marked as paid
              };
            } else if (activeSplit === 'me') {
              // For "You paid", you owe 0, others owe their share
              return {
                ...p,
                amount: p.id === userId ? 0 : parseFloat(sharePerPerson.toFixed(2)),
                paid: p.id === userId
              };
            }
            return p;
          });
        });
      }
    }
  };

  // For group: single row of mutually exclusive buttons
  const groupSplitOptions = [
    { key: 'me', label: 'You paid' },
    ...members.filter(m => m.id !== userId).map(m => ({ key: m.id, label: `${m.name} paid` })),
    { key: 'equally', label: 'Equally' },
    { key: 'custom', label: 'Custom split' },
  ];

  const handleSubmit = () => {
    if (!description.trim() || !amount) return;
    setError(null);
    const originalAmount = parseFloat(amount);
    
    console.log('🔍 Submitting expense:', {
      description,
      amount: amount,
      originalAmount,
      activeSplit,
      selectedItem: selectedItem.type
    });
    
    console.log('🔍 SUBMIT - Active split selected:', activeSplit);
    console.log('🔍 SUBMIT - Custom splits state:', customSplits);
    
    // For friend expenses, handle different split types
    if (selectedItem.type === 'friend') {
      console.log('🔍 FRIEND EXPENSE - split type:', activeSplit);
      
      let participants: Participant[] = [];
      let splitType: 'equally' | 'custom' = 'equally';
      let payerId = userId;
      
      if (activeSplit === 'me') {
        // "You paid" - both owe half, but you paid for it
        console.log('🔍 FRIEND EXPENSE - You paid');
        console.log('🔍 Setting splitType to custom for "paid by me"');
        splitType = 'custom';
        const equalShare = originalAmount / 2;
        participants = [
          {
            id: userId,
            name: 'You',
            amount: parseFloat(equalShare.toFixed(2)), // You owe half
            actualPaid: originalAmount, // You paid the full amount
            paid: true
          },
          {
            id: selectedItem.id,
            name: selectedItem.name,
            amount: parseFloat(equalShare.toFixed(2)), // Friend owes half
            actualPaid: 0, // Friend paid nothing
            paid: false
          }
        ];
        console.log('🔍 Final participants for "paid by me":', participants);
      } else if (activeSplit === 'friend') {
        // "Friend paid" - both owe half, but friend paid for it
        console.log('🔍 FRIEND EXPENSE - Friend paid');
        console.log('🔍 Setting splitType to custom for "paid by friend"');
        splitType = 'custom';
        payerId = selectedItem.id;
        const equalShare = originalAmount / 2;
        
        // Force the correct values for "paid by friend"
        participants = [
          {
            id: userId,
            name: 'You',
            amount: parseFloat(equalShare.toFixed(2)), // You owe half
            actualPaid: 0, // You paid nothing - FORCE THIS
            paid: false
          },
          {
            id: selectedItem.id,
            name: selectedItem.name,
            amount: parseFloat(equalShare.toFixed(2)), // Friend owes half
            actualPaid: originalAmount, // Friend paid the full amount - FORCE THIS
            paid: true
          }
        ];
        
        // Clear any custom split values that might interfere
        setCustomSplits({});
        
        console.log('🔍 Final participants for "paid by friend":', participants);
        console.log('🔍 FORCED VALUES - You paid: 0, Friend paid:', originalAmount);
      } else if (activeSplit === 'equally') {
        // "Equally" - both owe half
        console.log('🔍 FRIEND EXPENSE - Equally split');
        const equalShare = originalAmount / 2;
        participants = [
          {
            id: userId,
            name: 'You',
            amount: parseFloat(equalShare.toFixed(2)), // You owe half
            paid: true
          },
          {
            id: selectedItem.id,
            name: selectedItem.name,
            amount: parseFloat(equalShare.toFixed(2)), // Friend owes half
            paid: false
          }
        ];
      } else if (activeSplit === 'custom') {
        // Custom split - use custom amounts
        console.log('🔍 FRIEND EXPENSE - Custom split');
        splitType = 'custom';
        
        // For friend expenses, we have 2 people: user and friend
        const userPaid = parseFloat(customSplits[userId] || '0');
        const friendPaid = parseFloat(customSplits[selectedItem.id] || '0');
        const total = userPaid + friendPaid;
        
        console.log('🔍 Custom split amounts (what each paid):', { userPaid, friendPaid, total, originalAmount });
        console.log('🔍 Custom splits state:', customSplits);
        console.log('🔍 User ID:', userId, 'Friend ID:', selectedItem.id);
        
        if (Math.abs(total - originalAmount) > 0.01) {
          setError(`The sum of all split amounts must equal the total amount. (Sum: ${total.toFixed(2)}, Expected: ${originalAmount.toFixed(2)})`);
          return;
        }
        
        // For custom split, send the actual amounts each person paid
        // The backend will calculate the balance based on these amounts
        participants = [
          { 
            id: userId, 
            name: 'You', 
            amount: userPaid, // What you actually paid
            actualPaid: userPaid, // What you actually paid (for consistency)
            paid: false // We'll determine the payer separately
          },
          { 
            id: selectedItem.id, 
            name: selectedItem.name, 
            amount: friendPaid, // What friend actually paid
            actualPaid: friendPaid, // What friend actually paid (for consistency)
            paid: false // We'll determine the payer separately
          }
        ];
        
        // Determine who actually paid the expense (whoever paid more)
        if (userPaid >= friendPaid) {
          payerId = userId; // You paid more or equal
        } else {
          payerId = selectedItem.id; // Friend paid more
        }
      }
      
      console.log('🔍 Friend expense - final amounts:', participants.map(p => ({
        name: p.name,
        amount: p.amount,
        actualPaid: p.actualPaid,
        paid: p.paid
      })));
      
      console.log('🔍 Submitting to backend:', {
        description,
        amount: originalAmount,
        paidBy: payerId,
        splitType: splitType,
        participants: participants,
      });
      
      onSubmit({
        description,
        amount: originalAmount,
        paidBy: payerId,
        splitType: splitType,
        participants: participants,
      });
      return;
    }
    
    // For group expenses
    if (selectedItem.type === 'group') {
      if (members.length < 2) {
        setError('A group must have at least two members to add an expense.');
        return;
      }
      
      let participants: Participant[] = [];
      let splitType: 'equally' | 'custom' = 'equally';
      let payerId = userId;
      
      if (activeSplit === 'equally') {
        // "Equally" - everyone pays their equal share
        console.log('🔍 GROUP EQUALLY SPLIT - Everyone pays their equal share');
        const equalShare = originalAmount / members.length;
        participants = members.map(member => ({
          id: member.id,
          name: member.name,
          amount: parseFloat(equalShare.toFixed(2)), // Everyone owes their equal share
          actualPaid: parseFloat(equalShare.toFixed(2)), // Everyone pays their equal share
          paid: true // Everyone is marked as paid since they all pay equally
        }));
      } else if (activeSplit === 'me') {
        // "You paid" - everyone owes their equal share, but you paid for it
        console.log('🔍 GROUP - You paid');
        splitType = 'custom';
        const equalShare = originalAmount / members.length;
        participants = members.map(member => ({
          id: member.id,
          name: member.name,
          amount: parseFloat(equalShare.toFixed(2)), // Everyone owes their equal share
          actualPaid: member.id === userId ? originalAmount : 0, // You paid the full amount, others paid 0
          paid: member.id === userId // You are marked as paid
        }));
      } else if (members.some(m => m.id === activeSplit)) {
        // Specific member paid
        console.log('🔍 GROUP - Specific member paid:', activeSplit);
        splitType = 'custom';
        payerId = activeSplit;
        const equalShare = originalAmount / members.length;
        participants = members.map(member => ({
          id: member.id,
          name: member.name,
          amount: parseFloat(equalShare.toFixed(2)), // Everyone owes their equal share
          actualPaid: member.id === payerId ? originalAmount : 0, // The specific member paid the full amount, others paid 0
          paid: member.id === payerId // The specific member is marked as paid
        }));
      } else if (activeSplit === 'custom') {
        // Custom split
        console.log('🔍 GROUP - Custom split');
        splitType = 'custom';
        const total = members.reduce((sum, m) => sum + parseFloat(customSplits[m.id] || '0'), 0);
        if (Math.abs(total - originalAmount) > 0.01) {
          setError(`The sum of all split amounts must equal the total amount. (Sum: ${total}, Expected: ${originalAmount})`);
          return;
        }
        const equalShare = originalAmount / members.length;
        participants = members.map(m => ({
          id: m.id,
          name: m.name,
          amount: equalShare, // always equal share
          actualPaid: parseFloat(customSplits[m.id] || '0'), // what they actually paid
          paid: m.id === userId
        }));
      }
      
      console.log('🔍 Group expense - final amounts:', participants.map(p => ({
        name: p.name,
        amount: p.amount,
        paid: p.paid
      })));
      
      onSubmit({
        description,
        amount: originalAmount,
        paidBy: payerId,
        splitType: splitType,
        participants: participants,
      });
      return;
    }
  };



  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerShadow}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#222" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Add expense</Text>
          <View style={{ width: 24 }} />
        </View>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* With you and... */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>With you and:</Text>
          <View style={styles.selectedPeople}>
            {[{ id: userId, name: 'You' }, ...members.filter(m => m.id !== userId)].map((person, idx) => (
              <View key={`${person.id}-${idx}`} style={styles.personChip}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{person.name.charAt(0).toUpperCase()}</Text>
                </View>
                <Text style={styles.personName}>{person.name}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.divider} />

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <TextInput
            style={styles.descriptionInput}
            placeholder="Enter a description"
            value={description}
            onChangeText={setDescription}
            placeholderTextColor="#999"
          />
        </View>
        <View style={styles.divider} />

        {/* Amount */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Amount</Text>
          <View style={styles.amountContainer}>
            <TextInput
              style={styles.amountInput}
              placeholder="$0.00"
              value={amount}
              onChangeText={handleAmountChange}
              keyboardType="decimal-pad"
              placeholderTextColor="#bbb"
              textAlign="center"
            />
            <Text style={styles.currencySymbolInside}>$</Text>
          </View>
        </View>
        <View style={styles.divider} />

        {/* Paid by and Split - Group: single row of 4 mutually exclusive buttons */}
        {selectedItem.type === 'group' && (
          <View style={styles.section}>
            <View style={styles.paidByContainer}>
              {groupSplitOptions.map(opt => (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.pillButton, activeSplit === opt.key && styles.pillButtonSelected]}
                  onPress={() => setActiveSplit(opt.key as any)}
                >
                  <Text style={activeSplit === opt.key ? styles.pillButtonTextSelected : styles.pillButtonText}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Paid by and Split - Friend: keep as is */}
        {selectedItem.type === 'friend' && (
          <View style={styles.section}>
            <TouchableOpacity
              style={[styles.pillButton, activeSplit === 'me' && styles.pillButtonSelected]}
              onPress={() => setActiveSplit('me')}
            >
              <Text style={activeSplit === 'me' ? styles.pillButtonTextSelected : styles.pillButtonText}>You paid</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pillButton, activeSplit === 'friend' && styles.pillButtonSelected]}
              onPress={() => setActiveSplit('friend')}
            >
              <Text style={activeSplit === 'friend' ? styles.pillButtonTextSelected : styles.pillButtonText}>Friend paid</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pillButton, activeSplit === 'equally' && styles.pillButtonSelected]}
              onPress={() => setActiveSplit('equally')}
            >
              <Text style={activeSplit === 'equally' ? styles.pillButtonTextSelected : styles.pillButtonText}>Equally</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pillButton, activeSplit === 'custom' && styles.pillButtonSelected]}
              onPress={() => setActiveSplit('custom')}
            >
              <Text style={activeSplit === 'custom' ? styles.pillButtonTextSelected : styles.pillButtonText}>Custom split</Text>
            </TouchableOpacity>
          </View>
        )}
        
        {/* Explanation for equal split */}
        {activeSplit === 'equally' && selectedItem.type === 'group' && (
          <View style={styles.explanationContainer}>
            <Text style={styles.explanationText}>
              💡 <Text style={styles.explanationBold}>Equal Split:</Text> The total amount will be divided equally among all {members.length} group members. Each member will owe their share.
            </Text>
            <Text style={styles.explanationSubtext}>
              Example: ₹{amount || '1000'} ÷ {members.length} members = ₹{amount ? (parseFloat(amount) / members.length).toFixed(2) : '500.00'} each
            </Text>
          </View>
        )}
        
        <View style={styles.divider} />

        {activeSplit === 'custom' && (
          <View style={styles.customSplitContainer}>
            <Text style={{ color: '#888', marginBottom: 6, fontSize: 13 }}>
              {selectedItem.type === 'friend' 
                ? 'Enter the amount each person paid. The total must equal the expense amount.'
                : 'Enter the amount each member should pay. The total must equal the expense amount.'
              }
            </Text>
            {members.map((member, idx) => (
              <View key={`${member.id}-${idx}`} style={styles.customSplitRow}>
                <Text style={styles.customSplitName}>{member.name}</Text>
                <TextInput
                  style={styles.customSplitInput}
                  keyboardType="numeric"
                  value={customSplits[member.id] || ''}
                  onChangeText={val => setCustomSplits({ ...customSplits, [member.id]: val })}
                  placeholder="0"
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Action Buttons */}
      {error && (
        <Text style={styles.errorText}>{error}</Text>
      )}
      <View style={styles.actionButtonsRow}>
        <TouchableOpacity 
          style={[styles.button, styles.cancelButton]}
          onPress={onBack}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.button, styles.saveButton, (!description || !amount) && styles.saveButtonDisabled]}
          onPress={handleSubmit}
          disabled={!description || !amount}
        >
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9f9f9',
  },
  headerShadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#222',
    textAlign: 'center',
    flex: 1,
  },
  backButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#444',
    marginBottom: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 8,
  },
  selectedPeople: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 4,
  },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 4,
  },
  avatarCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#b2dfdb',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  avatarText: {
    color: '#00695c',
    fontWeight: 'bold',
    fontSize: 15,
  },
  personName: {
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
  descriptionInput: {
    fontSize: 18,
    color: '#222',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
  },
  amountInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: 'bold',
    color: '#222',
    backgroundColor: 'transparent',
    padding: 0,
  },
  currencySymbolInside: {
    position: 'absolute',
    left: 18,
    top: 14,
    fontSize: 18,
    color: '#bbb',
    fontWeight: 'bold',
  },
  paidByContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  pillButton: {
    paddingVertical: 7,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#cfd8dc',
    backgroundColor: '#fff',
    marginHorizontal: 4,
    marginVertical: 4,
  },
  pillButtonSelected: {
    borderColor: '#219a6f',
    backgroundColor: '#f2fef7',
  },
  pillButtonText: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 15,
  },
  pillButtonTextSelected: {
    color: '#219a6f',
    fontWeight: 'bold',
    fontSize: 15,
  },
  customSplitContainer: {
    marginTop: 10,
    marginBottom: 10,
  },
  customSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  customSplitName: {
    flex: 1,
    fontSize: 16,
    color: '#222',
  },
  customSplitInput: {
    width: 70,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 8,
    fontSize: 16,
    backgroundColor: '#f5f5f5',
    textAlign: 'right',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: '#fff',
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 6,
    elevation: 2,
    shadowColor: '#219a6f',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    marginRight: 8,
  },
  cancelButtonText: {
    color: '#666',
    fontWeight: '500',
  },
  saveButton: {
    backgroundColor: '#219a6f',
  },
  saveButtonDisabled: {
    backgroundColor: '#A5D6A7',
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  errorText: {
    color: '#d32f2f',
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  explanationContainer: {
    backgroundColor: '#f0f8ff',
    padding: 15,
    marginHorizontal: 20,
    marginVertical: 10,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#219a6f',
  },
  explanationText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  explanationBold: {
    fontWeight: 'bold',
    color: '#219a6f',
  },
  explanationSubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
    fontStyle: 'italic',
  },
});

export default ExpenseForm;
