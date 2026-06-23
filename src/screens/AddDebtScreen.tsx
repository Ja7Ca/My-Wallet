import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Alert, Keyboard, Pressable,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import dayjs from 'dayjs';

import { COLORS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { addDebt, updateDebt } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatAmountInput, parseAmountInput } from '../utils/format';

type RouteType = RouteProp<RootStackParamList, 'AddDebt'>;

export default function AddDebtScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteType>();
  const existing = route.params?.debt;

  const [type, setType] = useState<'utang' | 'piutang'>(existing?.type ?? 'utang');
  const [personName, setPersonName] = useState(existing?.person_name ?? '');
  const [amountDisplay, setAmountDisplay] = useState(
    existing ? formatAmountInput(String(existing.amount)) : ''
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [dueDate, setDueDate] = useState(existing?.due_date ?? '');
  const [showCustomDue, setShowCustomDue] = useState(false);
  const [customDueInput, setCustomDueInput] = useState('');

  const applyCustomDue = () => {
    const raw = customDueInput.trim();
    let parsed = dayjs(raw, 'DD/MM/YYYY', true);
    if (!parsed.isValid()) parsed = dayjs(raw, 'DD-MM-YYYY', true);
    if (!parsed.isValid()) parsed = dayjs(raw, 'YYYY-MM-DD', true);
    if (!parsed.isValid()) {
      Alert.alert('Format Salah', 'Gunakan format DD/MM/YYYY\nContoh: 20/07/2026');
      return;
    }
    setDueDate(parsed.format('YYYY-MM-DD'));
    setShowCustomDue(false);
    setCustomDueInput('');
  };

  const handleSave = async () => {
    const rawAmount = parseAmountInput(amountDisplay);
    if (!personName.trim()) { Alert.alert('Error', 'Masukkan nama'); return; }
    if (!rawAmount || isNaN(Number(rawAmount)) || Number(rawAmount) <= 0) { Alert.alert('Error', 'Masukkan jumlah yang valid'); return; }
    try {
      if (existing) {
        await updateDebt(existing.id, type, personName.trim(), Number(rawAmount), notes, dueDate);
      } else {
        await addDebt(type, personName.trim(), Number(rawAmount), notes, dueDate);
      }
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal menyimpan utang/piutang');
    }
  };

  const gradient = type === 'utang' ? colors.gradientDebt : colors.gradientReceivable;

  return (
    <KeyboardAwareScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid
      enableAutomaticScroll
      extraScrollHeight={24}
      showsVerticalScrollIndicator={false}
    >
      <Pressable onPress={Keyboard.dismiss}>
        <LinearGradient colors={gradient} style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.title}>{existing ? 'Edit Utang/Piutang' : 'Tambah Utang/Piutang'}</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Simpan</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {/* Type Toggle */}
          <View style={styles.typeToggle}>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'utang' && { backgroundColor: COLORS.utang, borderColor: 'transparent' }]}
              onPress={() => setType('utang')}
            >
              <Ionicons name="arrow-up-circle" size={18} color={type === 'utang' ? COLORS.white : COLORS.utang} />
              <Text style={[styles.typeBtnText, type === 'utang' && { color: COLORS.white }]}>Utang</Text>
              <Text style={[styles.typeBtnSub, type === 'utang' && { color: 'rgba(255,255,255,0.8)' }]}>Saya berhutang</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'piutang' && { backgroundColor: COLORS.piutang, borderColor: 'transparent' }]}
              onPress={() => setType('piutang')}
            >
              <Ionicons name="arrow-down-circle" size={18} color={type === 'piutang' ? COLORS.white : COLORS.piutang} />
              <Text style={[styles.typeBtnText, type === 'piutang' && { color: COLORS.white }]}>Piutang</Text>
              <Text style={[styles.typeBtnSub, type === 'piutang' && { color: 'rgba(255,255,255,0.8)' }]}>Orang lain berhutang</Text>
            </TouchableOpacity>
          </View>

          {/* Person Name */}
          <View style={styles.field}>
            <Text style={styles.label}>{type === 'utang' ? 'Nama Pemberi Utang' : 'Nama Peminjam'}</Text>
            <View style={styles.inputRow}>
              <Ionicons name="person" size={18} color={COLORS.textLight} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={personName}
                onChangeText={setPersonName}
                placeholder="Masukkan nama..."
                placeholderTextColor={COLORS.textLight}
              />
            </View>
          </View>

          {/* Amount */}
          <View style={styles.field}>
            <Text style={styles.label}>Jumlah</Text>
            <View style={styles.amountContainer}>
              <Text style={styles.currencyPrefix}>Rp</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="numeric"
                value={amountDisplay}
                onChangeText={text => setAmountDisplay(formatAmountInput(text))}
                placeholder="0"
                placeholderTextColor={COLORS.textLight}
              />
            </View>
          </View>

          {/* Due Date */}
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Jatuh Tempo (opsional)</Text>
              {dueDate ? <Text style={styles.selectedDue}>{dayjs(dueDate).format('D MMM YYYY')}</Text> : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateScroll}>
              {[7, 14, 30, 60, 90].map(days => {
                const d = dayjs().add(days, 'day');
                const val = d.format('YYYY-MM-DD');
                const isSelected = dueDate === val;
                return (
                  <TouchableOpacity
                    key={days}
                    style={[styles.dateChip, isSelected && { backgroundColor: COLORS.primary, borderColor: 'transparent' }]}
                    onPress={() => { setDueDate(isSelected ? '' : val); setShowCustomDue(false); }}
                  >
                    <Text style={[styles.dateChipLabel, isSelected && { color: COLORS.white }]}>{days}h</Text>
                    <Text style={[styles.dateChipSub, isSelected && { color: 'rgba(255,255,255,0.8)' }]}>{d.format('D MMM')}</Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={[styles.dateChip, styles.dateChipCustom, showCustomDue && { backgroundColor: COLORS.accentOrange, borderColor: 'transparent' }]}
                onPress={() => setShowCustomDue(v => !v)}
              >
                <Ionicons name="calendar" size={16} color={showCustomDue ? COLORS.white : COLORS.accentOrange} />
                <Text style={[styles.dateChipSub, { color: showCustomDue ? COLORS.white : COLORS.accentOrange }]}>Pilih</Text>
              </TouchableOpacity>
            </ScrollView>
            {showCustomDue && (
              <View style={styles.customDateContainer}>
                <Ionicons name="calendar-outline" size={16} color={COLORS.textLight} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.customDateInput}
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor={COLORS.textLight}
                  value={customDueInput}
                  onChangeText={setCustomDueInput}
                  keyboardType="numeric"
                  maxLength={10}
                />
                <TouchableOpacity style={styles.customDateOkBtn} onPress={applyCustomDue}>
                  <Text style={styles.customDateOkText}>OK</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Notes */}
          <View style={[styles.field, { marginBottom: 32 }]}>
            <Text style={styles.label}>Catatan (opsional)</Text>
            <TextInput
              style={styles.notesInput}
              multiline
              numberOfLines={3}
              value={notes}
              onChangeText={setNotes}
              placeholder="Keterangan tambahan..."
              placeholderTextColor={COLORS.textLight}
              textAlignVertical="top"
            />
          </View>
        </View>
      </Pressable>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 6 },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.white },
  saveBtn: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.white },
  body: { padding: 20 },
  typeToggle: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  typeBtn: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border, gap: 4 },
  typeBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  typeBtnSub: { fontSize: 11, color: COLORS.textSecondary },
  field: { marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1.5, borderColor: COLORS.border },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: COLORS.text, paddingVertical: 14 },
  amountContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, paddingHorizontal: 16, borderWidth: 1.5, borderColor: COLORS.border },
  currencyPrefix: { fontSize: 18, fontWeight: '700', color: COLORS.textSecondary, marginRight: 8 },
  amountInput: { flex: 1, fontSize: 26, fontWeight: '800', color: COLORS.text, paddingVertical: 14 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  selectedDue: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  dateScroll: { gap: 8, paddingRight: 4 },
  dateChip: { width: 68, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  dateChipCustom: { width: 60, borderColor: COLORS.accentOrange, borderStyle: 'dashed' },
  dateChipLabel: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  dateChipSub: { fontSize: 10, color: COLORS.textSecondary, marginTop: 2 },
  customDateContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 10, backgroundColor: COLORS.white, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 4, borderWidth: 1.5, borderColor: COLORS.accentOrange },
  customDateInput: { flex: 1, fontSize: 14, color: COLORS.text, paddingVertical: 10 },
  customDateOkBtn: { backgroundColor: COLORS.accentOrange, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  customDateOkText: { color: COLORS.white, fontWeight: '800', fontSize: 13 },
  notesInput: { backgroundColor: COLORS.white, borderRadius: 14, padding: 14, fontSize: 14, color: COLORS.text, minHeight: 90, borderWidth: 1.5, borderColor: COLORS.border },
});
