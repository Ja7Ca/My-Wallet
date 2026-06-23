import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, Pressable, Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import dayjs from 'dayjs';

import { useTheme } from '../context/ThemeContext';
import { addGoal, updateGoal } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatAmountInput, parseAmountInput } from '../utils/format';

type RouteType = RouteProp<RootStackParamList, 'AddGoal'>;

export default function AddGoalScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteType>();
  const existing = route.params?.goal;

  const [name, setName] = useState(existing?.name ?? '');
  const [amountDisplay, setAmountDisplay] = useState(
    existing ? formatAmountInput(String(existing.target_amount)) : ''
  );
  const [targetDate, setTargetDate] = useState(existing?.target_date ?? '');
  const [dateInput, setDateInput] = useState('');
  const [showDateInput, setShowDateInput] = useState(false);

  const applyDate = () => {
    const raw = dateInput.trim();
    let parsed = dayjs(raw, 'DD/MM/YYYY', true);
    if (!parsed.isValid()) parsed = dayjs(raw, 'DD-MM-YYYY', true);
    if (!parsed.isValid()) parsed = dayjs(raw, 'YYYY-MM-DD', true);
    if (!parsed.isValid()) {
      Alert.alert('Format Salah', 'Gunakan format DD/MM/YYYY\nContoh: 31/12/2026');
      return;
    }
    setTargetDate(parsed.format('YYYY-MM-DD'));
    setShowDateInput(false);
    setDateInput('');
  };

  const handleSave = async () => {
    const raw = parseAmountInput(amountDisplay);
    if (!name.trim()) { Alert.alert('Error', 'Masukkan nama target'); return; }
    if (!raw || Number(raw) <= 0) { Alert.alert('Error', 'Masukkan nominal target yang valid'); return; }
    try {
      if (existing) {
        await updateGoal(existing.id, name.trim(), Number(raw), targetDate);
      } else {
        await addGoal(name.trim(), Number(raw), targetDate);
      }
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal menyimpan target');
    }
  };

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
          <Text style={[styles.title, { color: colors.white }]}>
            {existing ? 'Edit Target' : 'Target Tabungan Baru'}
          </Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={[styles.saveBtnText, { color: colors.white }]}>Simpan</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {/* Name */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Nama Target</Text>
            <View style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name="flag" size={18} color={colors.textLight} style={{ marginRight: 10 }} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={name}
                onChangeText={setName}
                placeholder="Misal: Liburan, Dana Darurat..."
                placeholderTextColor={colors.textLight}
                maxLength={40}
              />
            </View>
          </View>

          {/* Target amount */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Nominal Target</Text>
            <View style={[styles.amountContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>Rp</Text>
              <TextInput
                style={[styles.amountInput, { color: colors.text }]}
                keyboardType="numeric"
                value={amountDisplay}
                onChangeText={text => setAmountDisplay(formatAmountInput(text))}
                placeholder="0"
                placeholderTextColor={colors.textLight}
              />
            </View>
          </View>

          {/* Target date (optional) */}
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]}>Target Tanggal (opsional)</Text>
              {targetDate ? (
                <TouchableOpacity onPress={() => setTargetDate('')}>
                  <Text style={[styles.clearDate, { color: colors.expense }]}>Hapus</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {targetDate ? (
              <View style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.primary }]}>
                <Ionicons name="calendar" size={18} color={colors.primary} style={{ marginRight: 10 }} />
                <Text style={[styles.input, { color: colors.text, paddingVertical: 14 }]}>
                  {dayjs(targetDate).format('D MMMM YYYY')}
                </Text>
              </View>
            ) : showDateInput ? (
              <View style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.primary }]}>
                <Ionicons name="calendar-outline" size={18} color={colors.textLight} style={{ marginRight: 10 }} />
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor={colors.textLight}
                  value={dateInput}
                  onChangeText={setDateInput}
                  keyboardType="numeric"
                  maxLength={10}
                />
                <TouchableOpacity style={[styles.okBtn, { backgroundColor: colors.primary }]} onPress={applyDate}>
                  <Text style={styles.okBtnText}>OK</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.border, justifyContent: 'center' }]}
                onPress={() => setShowDateInput(true)}
              >
                <Ionicons name="calendar-outline" size={16} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.addDateText, { color: colors.primary }]}>Tambah target tanggal</Text>
              </TouchableOpacity>
            )}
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
  field: { marginBottom: 22 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  clearDate: { fontSize: 12, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 14, borderWidth: 1.5 },
  input: { flex: 1, fontSize: 15, fontWeight: '600', paddingVertical: 14 },
  addDateText: { fontSize: 14, fontWeight: '700', paddingVertical: 14 },
  amountContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 16, borderWidth: 1.5 },
  currencyPrefix: { fontSize: 18, fontWeight: '700', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 26, fontWeight: '800', paddingVertical: 14 },
  okBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  okBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});
