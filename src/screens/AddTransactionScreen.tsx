import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  Alert, Keyboard, Pressable, ScrollView, Image, ActivityIndicator,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, useFocusEffect, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';

import { COLORS, PAYMENT_TYPES, RECURRING_INTERVAL_LABELS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { addTransaction, updateTransaction, addRecurringTemplate, getCategories, getBudgetProgress, getAccounts, Category, Account } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatAmountInput, parseAmountInput, formatCurrency } from '../utils/format';
import { pickReceiptFromLibrary, captureReceipt, deleteReceipt } from '../utils/receipt';
import { scanReceipt, isOcrAvailable } from '../utils/ocr';

type RouteType = RouteProp<RootStackParamList, 'AddTransaction'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

// Cek apakah pengeluaran pada kategori ini sudah melewati budget bulan tsb.
const checkBudgetOverrun = async (category: string, date: string): Promise<string | null> => {
  const month = dayjs(date).format('YYYY-MM');
  const progress = await getBudgetProgress(month);
  const b = progress.find(p => p.category === category);
  if (b && b.budget > 0 && b.spent > b.budget) {
    return `Pengeluaran ${category} bulan ini ${formatCurrency(b.spent)}, melebihi budget ${formatCurrency(b.budget)}.`;
  }
  return null;
};

export default function AddTransactionScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteType>();
  const existing = route.params?.transaction;

  const [type, setType] = useState<'income' | 'expense'>(existing?.type ?? 'expense');
  const [amountDisplay, setAmountDisplay] = useState(
    existing ? formatAmountInput(String(existing.amount)) : ''
  );
  const [category, setCategory] = useState(existing?.category ?? '');
  const [paymentType, setPaymentType] = useState<'cash' | 'debit' | 'kredit' | 'qris'>(existing?.payment_type ?? 'cash');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [date, setDate] = useState(existing?.date ?? dayjs().format('YYYY-MM-DD'));
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [customDateInput, setCustomDateInput] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringInterval, setRecurringInterval] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<number | null>(existing?.account_id ?? null);
  const [receiptUri, setReceiptUri] = useState<string | null>(existing?.receipt_uri ?? null);
  const [scanning, setScanning] = useState(false);

  // Muat ulang tiap kembali fokus agar kategori/akun baru langsung tampil.
  useFocusEffect(useCallback(() => {
    getCategories().then(setAllCategories).catch(console.error);
    getAccounts().then(accs => {
      setAccounts(accs);
      // Default ke akun pertama bila belum dipilih (transaksi baru).
      setAccountId(prev => prev ?? accs[0]?.id ?? null);
    }).catch(console.error);
  }, []));

  const categories = allCategories.filter(c => c.type === type);

  // Quick chips: today + 6 days back
  const recentDays = Array.from({ length: 7 }, (_, i) => dayjs().subtract(i, 'day'));

  const applyCustomDate = () => {
    // Accept DD/MM/YYYY or DD-MM-YYYY or YYYY-MM-DD
    const raw = customDateInput.trim();
    let parsed = dayjs(raw, 'DD/MM/YYYY', true);
    if (!parsed.isValid()) parsed = dayjs(raw, 'DD-MM-YYYY', true);
    if (!parsed.isValid()) parsed = dayjs(raw, 'YYYY-MM-DD', true);
    if (!parsed.isValid() || parsed.isAfter(dayjs())) {
      Alert.alert('Format Salah', 'Masukkan tanggal dengan format DD/MM/YYYY\nContoh: 05/06/2026');
      return;
    }
    setDate(parsed.format('YYYY-MM-DD'));
    setShowCustomDate(false);
    setCustomDateInput('');
  };

  const handleSave = async () => {
    const rawAmount = parseAmountInput(amountDisplay);
    if (!rawAmount || isNaN(Number(rawAmount)) || Number(rawAmount) <= 0) {
      Alert.alert('Error', 'Masukkan jumlah yang valid');
      return;
    }
    if (!category) {
      Alert.alert('Error', 'Pilih kategori');
      return;
    }
    try {
      if (existing) {
        await updateTransaction(existing.id, type, Number(rawAmount), category, paymentType, notes, date, receiptUri, accountId);
      } else {
        await addTransaction(type, Number(rawAmount), category, paymentType, notes, date, receiptUri, accountId);
        if (isRecurring) {
          const nextDue = recurringInterval === 'daily'
            ? dayjs(date).add(1, 'day').format('YYYY-MM-DD')
            : recurringInterval === 'weekly'
            ? dayjs(date).add(1, 'week').format('YYYY-MM-DD')
            : dayjs(date).add(1, 'month').format('YYYY-MM-DD');
          await addRecurringTemplate(type, Number(rawAmount), category, paymentType, notes, recurringInterval, nextDue);
        }
      }

      // Peringatan bila pengeluaran membuat budget kategori terlampaui.
      if (type === 'expense') {
        const overMsg = await checkBudgetOverrun(category, date);
        if (overMsg) {
          Alert.alert('⚠️ Budget Terlampaui', overMsg, [{ text: 'Mengerti', onPress: () => navigation.goBack() }]);
          return;
        }
      }
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal menyimpan transaksi');
    }
  };

  // Pindai struk (OCR on-device) → tawarkan isi otomatis jumlah/tanggal/merchant.
  const runScan = async (uri: string) => {
    if (!isOcrAvailable()) return;   // modul native belum ada → lewati diam-diam
    setScanning(true);
    try {
      const res = await scanReceipt(uri);
      if (!res || (!res.amount && !res.date && !res.merchant)) {
        Alert.alert('Pindai Struk', 'Tidak ada data yang terbaca. Silakan isi manual.');
        return;
      }
      const detail = [
        res.amount ? `• Jumlah: ${formatCurrency(res.amount)}` : null,
        res.date ? `• Tanggal: ${dayjs(res.date).format('D MMM YYYY')}` : null,
        res.merchant ? `• Merchant: ${res.merchant}` : null,
      ].filter(Boolean).join('\n');
      Alert.alert('Hasil Pindai Struk', `Terdeteksi:\n\n${detail}\n\nGunakan data ini?`, [
        { text: 'Abaikan', style: 'cancel' },
        {
          text: 'Gunakan', onPress: () => {
            if (res.amount) setAmountDisplay(formatAmountInput(String(res.amount)));
            if (res.date) { setDate(res.date); setShowCustomDate(false); }
            if (res.merchant && !notes.trim()) setNotes(res.merchant);
          },
        },
      ]);
    } catch (e) {
      console.warn(e);
      Alert.alert('Pindai Struk', 'Gagal memindai struk. Silakan isi manual.');
    } finally {
      setScanning(false);
    }
  };

  const handleAddReceipt = () => {
    Keyboard.dismiss();
    Alert.alert('Foto Struk', 'Pilih sumber gambar', [
      { text: 'Kamera', onPress: async () => { const uri = await captureReceipt(); if (uri) { setReceiptUri(uri); runScan(uri); } } },
      { text: 'Galeri', onPress: async () => { const uri = await pickReceiptFromLibrary(); if (uri) { setReceiptUri(uri); runScan(uri); } } },
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  const handleRemoveReceipt = () => {
    // Hapus file hanya jika struk baru (belum tersimpan di transaksi). Saat edit,
    // file lama dibiarkan agar tidak hilang bila batal menyimpan.
    if (!existing || existing.receipt_uri !== receiptUri) deleteReceipt(receiptUri);
    setReceiptUri(null);
  };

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
        {/* Header */}
        <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.title}>{existing ? 'Edit Transaksi' : 'Tambah Transaksi'}</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Simpan</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {/* Type Toggle */}
          <View style={styles.typeToggle}>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'income' && styles.typeBtnIncomeActive]}
              onPress={() => { setType('income'); setCategory(''); }}
            >
              <Ionicons name="arrow-down-circle" size={18} color={type === 'income' ? COLORS.white : COLORS.income} />
              <Text style={[styles.typeBtnText, type === 'income' && { color: COLORS.white }]}>Pemasukan</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'expense' && styles.typeBtnExpenseActive]}
              onPress={() => { setType('expense'); setCategory(''); }}
            >
              <Ionicons name="arrow-up-circle" size={18} color={type === 'expense' ? COLORS.white : COLORS.expense} />
              <Text style={[styles.typeBtnText, type === 'expense' && { color: COLORS.white }]}>Pengeluaran</Text>
            </TouchableOpacity>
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

          {/* Category */}
          <View style={styles.field}>
            <View style={styles.catLabelRow}>
              <Text style={styles.label}>Kategori</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Category')}>
                <Text style={styles.manageLink}>Kelola</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.categoryGrid}>
              {categories.map(cat => {
                const selected = category === cat.name;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.catChip, selected && { backgroundColor: cat.color, borderColor: 'transparent' }]}
                    onPress={() => setCategory(cat.name)}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={14}
                      color={selected ? COLORS.white : cat.color}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.catLabel, selected && { color: COLORS.white }]}>{cat.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Payment Type */}
          <View style={styles.field}>
            <Text style={styles.label}>Tipe Pembayaran</Text>
            <View style={styles.paymentRow}>
              {PAYMENT_TYPES.map(pt => (
                <TouchableOpacity
                  key={pt.key}
                  style={[styles.ptChip, paymentType === pt.key && { backgroundColor: pt.color, borderColor: 'transparent' }]}
                  onPress={() => setPaymentType(pt.key as any)}
                >
                  <Ionicons name={pt.icon as any} size={16} color={paymentType === pt.key ? COLORS.white : pt.color} />
                  <Text style={[styles.ptLabel, paymentType === pt.key && { color: COLORS.white }]}>{pt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Account (hanya tampil bila punya >1 akun) */}
          {accounts.length > 1 && (
            <View style={styles.field}>
              <View style={styles.catLabelRow}>
                <Text style={styles.label}>Akun</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Account')}>
                  <Text style={styles.manageLink}>Kelola</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.categoryGrid}>
                {accounts.map(acc => {
                  const selected = accountId === acc.id;
                  return (
                    <TouchableOpacity
                      key={acc.id}
                      style={[styles.catChip, selected && { backgroundColor: acc.color, borderColor: 'transparent' }]}
                      onPress={() => setAccountId(acc.id)}
                    >
                      <Ionicons name={acc.icon as any} size={14} color={selected ? COLORS.white : acc.color} style={{ marginRight: 6 }} />
                      <Text style={[styles.catLabel, selected && { color: COLORS.white }]}>{acc.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Date */}
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Tanggal</Text>
              <Text style={styles.selectedDate}>{dayjs(date).format('D MMMM YYYY')}</Text>
            </View>

            {/* Scrollable recent 7 days */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateScroll}>
              {recentDays.map(d => {
                const val = d.format('YYYY-MM-DD');
                const isSelected = date === val;
                const isToday = d.isSame(dayjs(), 'day');
                return (
                  <TouchableOpacity
                    key={val}
                    style={[styles.dateChip, isSelected && { backgroundColor: COLORS.primary, borderColor: 'transparent' }]}
                    onPress={() => { setDate(val); setShowCustomDate(false); }}
                  >
                    <Text style={[styles.dateDayLabel, isSelected && { color: COLORS.white }]}>
                      {isToday ? 'Hari ini' : d.format('ddd')}
                    </Text>
                    <Text style={[styles.dateNumLabel, isSelected && { color: COLORS.white }]}>{d.format('D')}</Text>
                    <Text style={[styles.dateMonLabel, isSelected && { color: 'rgba(255,255,255,0.75)' }]}>{d.format('MMM')}</Text>
                  </TouchableOpacity>
                );
              })}

              {/* Tanggal lain chip */}
              <TouchableOpacity
                style={[styles.dateChip, styles.dateChipCustom, showCustomDate && { backgroundColor: COLORS.accentOrange, borderColor: 'transparent' }]}
                onPress={() => setShowCustomDate(v => !v)}
              >
                <Ionicons name="calendar" size={18} color={showCustomDate ? COLORS.white : COLORS.accentOrange} />
                <Text style={[styles.dateDayLabel, { color: showCustomDate ? COLORS.white : COLORS.accentOrange }]}>Lainnya</Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Custom date input */}
            {showCustomDate && (
              <View style={styles.customDateContainer}>
                <Ionicons name="calendar-outline" size={16} color={COLORS.textLight} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.customDateInput}
                  placeholder="DD/MM/YYYY  contoh: 05/06/2026"
                  placeholderTextColor={COLORS.textLight}
                  value={customDateInput}
                  onChangeText={setCustomDateInput}
                  keyboardType="numeric"
                  maxLength={10}
                />
                <TouchableOpacity style={styles.customDateOkBtn} onPress={applyCustomDate}>
                  <Text style={styles.customDateOkText}>OK</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Recurring */}
          {!existing && (
            <View style={styles.field}>
              <TouchableOpacity
                style={[styles.recurringRow, { borderColor: isRecurring ? COLORS.primary : COLORS.border }]}
                onPress={() => setIsRecurring(v => !v)}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.recurringTitle}>Transaksi Rutin</Text>
                  <Text style={styles.recurringSub}>Ulangi secara otomatis</Text>
                </View>
                <View style={[styles.toggleKnob, { backgroundColor: isRecurring ? COLORS.primary : COLORS.border }]}>
                  <View style={[styles.knobCircle, isRecurring && { marginLeft: 'auto' }]} />
                </View>
              </TouchableOpacity>
              {isRecurring && (
                <View style={styles.intervalRow}>
                  {(['daily', 'weekly', 'monthly'] as const).map(iv => (
                    <TouchableOpacity
                      key={iv}
                      style={[styles.intervalChip, recurringInterval === iv && { backgroundColor: COLORS.primary, borderColor: 'transparent' }]}
                      onPress={() => setRecurringInterval(iv)}
                    >
                      <Text style={[styles.intervalLabel, recurringInterval === iv && { color: COLORS.white }]}>
                        {RECURRING_INTERVAL_LABELS[iv]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Notes */}
          <View style={styles.field}>
            <Text style={styles.label}>Catatan (opsional)</Text>
            <TextInput
              style={styles.notesInput}
              multiline
              numberOfLines={3}
              value={notes}
              onChangeText={setNotes}
              placeholder="Tambah catatan..."
              placeholderTextColor={COLORS.textLight}
              textAlignVertical="top"
            />
          </View>

          {/* Receipt */}
          <View style={[styles.field, { marginBottom: 32 }]}>
            <Text style={styles.label}>Foto Struk (opsional)</Text>
            {receiptUri ? (
              <View style={styles.receiptPreview}>
                <Image source={{ uri: receiptUri }} style={styles.receiptImage} resizeMode="cover" />
                <TouchableOpacity style={styles.receiptRemove} onPress={handleRemoveReceipt} activeOpacity={0.8}>
                  <Ionicons name="close" size={16} color={COLORS.white} />
                </TouchableOpacity>
                {isOcrAvailable() && (
                  <TouchableOpacity style={styles.receiptScan} onPress={() => runScan(receiptUri)} activeOpacity={0.8} disabled={scanning}>
                    <Ionicons name="scan-outline" size={15} color={COLORS.white} />
                    <Text style={styles.receiptScanText}>Pindai ulang</Text>
                  </TouchableOpacity>
                )}
                {scanning && (
                  <View style={styles.scanOverlay}>
                    <ActivityIndicator color={COLORS.white} />
                    <Text style={styles.scanOverlayText}>Memindai struk…</Text>
                  </View>
                )}
              </View>
            ) : (
              <TouchableOpacity style={styles.receiptAdd} onPress={handleAddReceipt} activeOpacity={0.7}>
                <Ionicons name="scan-outline" size={22} color={COLORS.primary} />
                <Text style={styles.receiptAddText}>Tambah & pindai struk</Text>
              </TouchableOpacity>
            )}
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
  title: { fontSize: 18, fontWeight: '700', color: COLORS.white },
  saveBtn: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.white },
  body: { padding: 20 },
  typeToggle: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  typeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  typeBtnIncomeActive: { backgroundColor: COLORS.income, borderColor: 'transparent' },
  typeBtnExpenseActive: { backgroundColor: COLORS.expense, borderColor: 'transparent' },
  typeBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  field: { marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  amountContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, paddingHorizontal: 16, borderWidth: 1.5, borderColor: COLORS.border },
  currencyPrefix: { fontSize: 18, fontWeight: '700', color: COLORS.textSecondary, marginRight: 8 },
  amountInput: { flex: 1, fontSize: 26, fontWeight: '800', color: COLORS.text, paddingVertical: 14 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  manageLink: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  catChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  catLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  paymentRow: { flexDirection: 'row', gap: 8 },
  ptChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  ptLabel: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  selectedDate: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  dateScroll: { gap: 8, paddingRight: 4 },
  dateChip: { width: 68, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  dateChipCustom: { width: 76, borderColor: COLORS.accentOrange, borderStyle: 'dashed' },
  dateDayLabel: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '600' },
  dateNumLabel: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  dateMonLabel: { fontSize: 9, color: COLORS.textLight, fontWeight: '500' },
  customDateContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 10, backgroundColor: COLORS.white, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 4, borderWidth: 1.5, borderColor: COLORS.accentOrange },
  customDateInput: { flex: 1, fontSize: 14, color: COLORS.text, paddingVertical: 10 },
  customDateOkBtn: { backgroundColor: COLORS.accentOrange, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  customDateOkText: { color: COLORS.white, fontWeight: '800', fontSize: 13 },
  notesInput: { backgroundColor: COLORS.white, borderRadius: 14, padding: 14, fontSize: 14, color: COLORS.text, minHeight: 90, borderWidth: 1.5, borderColor: COLORS.border },
  receiptAdd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.white, borderRadius: 14, paddingVertical: 18, borderWidth: 1.5, borderColor: COLORS.border, borderStyle: 'dashed' },
  receiptAddText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  receiptPreview: { position: 'relative', borderRadius: 14, overflow: 'hidden' },
  receiptImage: { width: '100%', height: 180, borderRadius: 14, backgroundColor: COLORS.border },
  receiptRemove: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 16, width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  receiptScan: { position: 'absolute', bottom: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  receiptScanText: { color: COLORS.white, fontWeight: '700', fontSize: 12 },
  scanOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', gap: 8 },
  scanOverlayText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  recurringRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 16, borderWidth: 1.5 },
  recurringTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  recurringSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  toggleKnob: { width: 46, height: 26, borderRadius: 13, padding: 2 },
  knobCircle: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'white' },
  intervalRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  intervalChip: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  intervalLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
});
