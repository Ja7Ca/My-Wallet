import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, Pressable, Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import dayjs from 'dayjs';

import { useTheme } from '../context/ThemeContext';
import { getAccountsWithBalance, addTransfer, AccountWithBalance } from '../database/database';
import { formatAmountInput, parseAmountInput, formatCurrency } from '../utils/format';

export default function AddTransferScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [fromId, setFromId] = useState<number | null>(null);
  const [toId, setToId] = useState<number | null>(null);
  const [amountDisplay, setAmountDisplay] = useState('');
  const [notes, setNotes] = useState('');

  useFocusEffect(useCallback(() => {
    getAccountsWithBalance().then(setAccounts).catch(console.error);
  }, []));

  const handleSave = async () => {
    const amount = Number(parseAmountInput(amountDisplay));
    if (fromId == null || toId == null) { Alert.alert('Error', 'Pilih akun asal dan tujuan'); return; }
    if (fromId === toId) { Alert.alert('Error', 'Akun asal dan tujuan harus berbeda'); return; }
    if (!amount || amount <= 0) { Alert.alert('Error', 'Masukkan jumlah yang valid'); return; }
    try {
      await addTransfer(fromId, toId, amount, notes, dayjs().format('YYYY-MM-DD'));
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal menyimpan transfer');
    }
  };

  const renderPicker = (selectedId: number | null, onSelect: (id: number) => void, disabledId: number | null) => (
    <View style={styles.accRow}>
      {accounts.map(a => {
        const selected = selectedId === a.id;
        const disabled = disabledId === a.id;
        return (
          <TouchableOpacity
            key={a.id}
            disabled={disabled}
            style={[
              styles.accChip,
              { backgroundColor: colors.card, borderColor: colors.border },
              selected && { borderColor: a.color, backgroundColor: `${a.color}18` },
              disabled && { opacity: 0.35 },
            ]}
            onPress={() => onSelect(a.id)}
          >
            <Ionicons name={a.icon as any} size={16} color={a.color} style={{ marginRight: 6 }} />
            <Text style={[styles.accName, { color: colors.text }]}>{a.name}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <KeyboardAwareScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid
      extraScrollHeight={24}
    >
      <Pressable onPress={Keyboard.dismiss}>
        <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={24} color={colors.white} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.white }]}>Transfer</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={[styles.saveBtnText, { color: colors.white }]}>Simpan</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Jumlah</Text>
            <View style={[styles.amountContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>Rp</Text>
              <TextInput
                style={[styles.amountInput, { color: colors.text }]}
                keyboardType="numeric"
                value={amountDisplay}
                onChangeText={t => setAmountDisplay(formatAmountInput(t))}
                placeholder="0"
                placeholderTextColor={colors.textLight}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Dari Akun</Text>
            {renderPicker(fromId, setFromId, toId)}
          </View>

          <View style={styles.arrowWrap}>
            <Ionicons name="arrow-down" size={20} color={colors.textLight} />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Ke Akun</Text>
            {renderPicker(toId, setToId, fromId)}
          </View>

          <View style={[styles.field, { marginBottom: 32 }]}>
            <Text style={[styles.label, { color: colors.text }]}>Catatan (opsional)</Text>
            <View style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Keterangan transfer..."
                placeholderTextColor={colors.textLight}
              />
            </View>
          </View>
        </View>
      </Pressable>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 6 },
  title: { fontSize: 18, fontWeight: '700' },
  saveBtn: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  saveBtnText: { fontSize: 14, fontWeight: '700' },
  body: { padding: 20 },
  field: { marginBottom: 18 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  amountContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 16, borderWidth: 1.5 },
  currencyPrefix: { fontSize: 18, fontWeight: '700', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 26, fontWeight: '800', paddingVertical: 14 },
  accRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  accChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  accName: { fontSize: 13, fontWeight: '700' },
  arrowWrap: { alignItems: 'center', marginBottom: 18 },
  inputRow: { borderRadius: 14, paddingHorizontal: 14, borderWidth: 1.5 },
  input: { fontSize: 15, fontWeight: '600', paddingVertical: 14 },
});
