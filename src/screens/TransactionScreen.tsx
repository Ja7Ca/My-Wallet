import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Alert, Image, Modal, Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';

import { COLORS, PAYMENT_TYPES } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getAllTransactions, deleteTransaction, Transaction } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatCurrency, formatAmountInput, parseAmountInput } from '../utils/format';
import { deleteReceipt } from '../utils/receipt';

type Nav = NativeStackNavigationProp<RootStackParamList>;

type FilterType = 'all' | 'income' | 'expense';
type PaymentFilter = 'all' | 'cash' | 'debit' | 'kredit' | 'qris';
type DatePreset = 'all' | 'today' | '7d' | '30d' | 'month';

const DATE_PRESETS: { key: DatePreset; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'today', label: 'Hari ini' },
  { key: '7d', label: '7 Hari' },
  { key: '30d', label: '30 Hari' },
  { key: 'month', label: 'Bulan ini' },
];

export default function TransactionScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<FilterType>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [viewReceipt, setViewReceipt] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await getAllTransactions();
      setTransactions(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  // Batas tanggal dari preset (string YYYY-MM-DD, inklusif).
  const dateBounds = (() => {
    const today = dayjs();
    switch (datePreset) {
      case 'today': return { start: today.format('YYYY-MM-DD'), end: today.format('YYYY-MM-DD') };
      case '7d': return { start: today.subtract(6, 'day').format('YYYY-MM-DD'), end: today.format('YYYY-MM-DD') };
      case '30d': return { start: today.subtract(29, 'day').format('YYYY-MM-DD'), end: today.format('YYYY-MM-DD') };
      case 'month': return { start: today.startOf('month').format('YYYY-MM-DD'), end: today.endOf('month').format('YYYY-MM-DD') };
      default: return null;
    }
  })();

  const min = minAmount ? Number(parseAmountInput(minAmount)) : null;
  const max = maxAmount ? Number(parseAmountInput(maxAmount)) : null;

  const advancedCount =
    (datePreset !== 'all' ? 1 : 0) + (min != null ? 1 : 0) + (max != null ? 1 : 0);

  const resetAdvanced = () => {
    setDatePreset('all');
    setMinAmount('');
    setMaxAmount('');
  };

  const filtered = transactions.filter(tx => {
    const matchType = typeFilter === 'all' || tx.type === typeFilter;
    const matchPayment = paymentFilter === 'all' || tx.payment_type === paymentFilter;
    const matchSearch = !search || tx.category.toLowerCase().includes(search.toLowerCase()) || tx.notes?.toLowerCase().includes(search.toLowerCase());
    const matchDate = !dateBounds || (tx.date >= dateBounds.start && tx.date <= dateBounds.end);
    const matchAmount = (min == null || tx.amount >= min) && (max == null || tx.amount <= max);
    return matchType && matchPayment && matchSearch && matchDate && matchAmount;
  });

  const handleDelete = (tx: Transaction) => {
    Alert.alert('Hapus Transaksi', 'Yakin ingin menghapus transaksi ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive', onPress: async () => {
          try {
            await deleteTransaction(tx.id);
            await deleteReceipt(tx.receipt_uri); // bersihkan file struk terkait
            await loadData();
          } catch (err) {
            console.error(err);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <Text style={styles.title}>Transaksi</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => navigation.navigate('Recurring')}
          >
            <Ionicons name="repeat" size={20} color={COLORS.white} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => navigation.navigate('AddTransaction')}
          >
            <Ionicons name="add" size={22} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={COLORS.textLight} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari transaksi..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor={COLORS.textLight}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={COLORS.textLight} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Type Filter */}
      <View style={styles.filterRow}>
        {(['all', 'income', 'expense'] as FilterType[]).map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, typeFilter === f && styles.filterChipActive]}
            onPress={() => setTypeFilter(f)}
          >
            <Text style={[styles.filterLabel, typeFilter === f && styles.filterLabelActive]}>
              {f === 'all' ? 'Semua' : f === 'income' ? 'Masuk' : 'Keluar'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Payment Filter */}
      <View style={[styles.filterRow, { paddingBottom: 8 }]}>
        <TouchableOpacity
          style={[styles.payChip, paymentFilter === 'all' && styles.payChipActive]}
          onPress={() => setPaymentFilter('all')}
        >
          <Text style={[styles.payLabel, paymentFilter === 'all' && styles.payLabelActive]}>Semua</Text>
        </TouchableOpacity>
        {PAYMENT_TYPES.map(pt => (
          <TouchableOpacity
            key={pt.key}
            style={[styles.payChip, paymentFilter === pt.key && { backgroundColor: pt.color }]}
            onPress={() => setPaymentFilter(pt.key as PaymentFilter)}
          >
            <Text style={[styles.payLabel, paymentFilter === pt.key && { color: COLORS.white }]}>
              {pt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Advanced Filter Toggle */}
      <TouchableOpacity
        style={styles.advToggle}
        onPress={() => setShowAdvanced(v => !v)}
        activeOpacity={0.7}
      >
        <Ionicons name="options-outline" size={16} color={colors.primary} />
        <Text style={[styles.advToggleText, { color: colors.primary }]}>Filter Lanjutan</Text>
        {advancedCount > 0 && (
          <View style={[styles.advBadge, { backgroundColor: colors.primary }]}>
            <Text style={styles.advBadgeText}>{advancedCount}</Text>
          </View>
        )}
        <Ionicons name={showAdvanced ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} style={{ marginLeft: 'auto' }} />
      </TouchableOpacity>

      {showAdvanced && (
        <View style={styles.advPanel}>
          {/* Date presets */}
          <Text style={styles.advLabel}>Rentang Tanggal</Text>
          <View style={styles.advChipRow}>
            {DATE_PRESETS.map(p => (
              <TouchableOpacity
                key={p.key}
                style={[styles.dateChip, datePreset === p.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                onPress={() => setDatePreset(p.key)}
              >
                <Text style={[styles.dateChipLabel, datePreset === p.key && { color: COLORS.white }]}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Amount range */}
          <Text style={[styles.advLabel, { marginTop: 14 }]}>Rentang Nominal</Text>
          <View style={styles.amountRangeRow}>
            <View style={styles.amountBox}>
              <Text style={styles.amountPrefix}>Rp</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="numeric"
                value={minAmount}
                onChangeText={t => setMinAmount(formatAmountInput(t))}
                placeholder="Min"
                placeholderTextColor={COLORS.textLight}
              />
            </View>
            <Text style={styles.rangeDash}>—</Text>
            <View style={styles.amountBox}>
              <Text style={styles.amountPrefix}>Rp</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="numeric"
                value={maxAmount}
                onChangeText={t => setMaxAmount(formatAmountInput(t))}
                placeholder="Maks"
                placeholderTextColor={COLORS.textLight}
              />
            </View>
          </View>

          {advancedCount > 0 && (
            <TouchableOpacity style={styles.resetBtn} onPress={resetAdvanced} activeOpacity={0.7}>
              <Ionicons name="close-circle-outline" size={15} color={COLORS.expense} />
              <Text style={styles.resetText}>Reset filter lanjutan</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={52} color={COLORS.textLight} />
            <Text style={styles.emptyText}>Tidak ada transaksi</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TxCard
            tx={item}
            onDelete={() => handleDelete(item)}
            onEdit={() => navigation.navigate('AddTransaction', { transaction: item })}
            onViewReceipt={() => item.receipt_uri && setViewReceipt(item.receipt_uri)}
          />
        )}
      />

      {/* Penampil struk layar penuh */}
      <Modal visible={!!viewReceipt} transparent animationType="fade" onRequestClose={() => setViewReceipt(null)}>
        <Pressable style={styles.receiptOverlay} onPress={() => setViewReceipt(null)}>
          {viewReceipt && <Image source={{ uri: viewReceipt }} style={styles.receiptFull} resizeMode="contain" />}
          <TouchableOpacity style={styles.receiptClose} onPress={() => setViewReceipt(null)}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </Pressable>
      </Modal>
    </View>
  );
}

function TxCard({ tx, onDelete, onEdit, onViewReceipt }: {
  tx: Transaction; onDelete: () => void; onEdit: () => void; onViewReceipt: () => void;
}) {
  const isIncome = tx.type === 'income';
  const pt = PAYMENT_TYPES.find(p => p.key === tx.payment_type);
  return (
    <View style={styles.txCard}>
      {tx.receipt_uri ? (
        <TouchableOpacity onPress={onViewReceipt} activeOpacity={0.8}>
          <Image source={{ uri: tx.receipt_uri }} style={styles.txThumb} resizeMode="cover" />
        </TouchableOpacity>
      ) : (
        <View style={[styles.txIcon, { backgroundColor: isIncome ? `${COLORS.income}18` : `${COLORS.expense}18` }]}>
          <Ionicons name={isIncome ? 'arrow-down-circle' : 'arrow-up-circle'} size={26} color={isIncome ? COLORS.income : COLORS.expense} />
        </View>
      )}
      <View style={styles.txInfo}>
        <Text style={styles.txCategory}>{tx.category}</Text>
        <View style={styles.txMeta}>
          <Text style={styles.txDate}>{dayjs(tx.date).format('D MMM YYYY')}</Text>
          <View style={[styles.ptBadge, { backgroundColor: `${pt?.color ?? COLORS.primary}18` }]}>
            <Text style={[styles.ptLabel, { color: pt?.color ?? COLORS.primary }]}>{tx.payment_type.toUpperCase()}</Text>
          </View>
          {tx.receipt_uri ? <Ionicons name="receipt" size={12} color={COLORS.textLight} /> : null}
        </View>
        {tx.notes ? <Text style={styles.txNotes} numberOfLines={1}>{tx.notes}</Text> : null}
      </View>
      <View style={styles.txRight}>
        <Text style={[styles.txAmount, { color: isIncome ? COLORS.income : COLORS.expense }]}>
          {isIncome ? '+' : '-'}{formatCurrency(tx.amount)}
        </Text>
        <View style={styles.txActions}>
          <TouchableOpacity onPress={onEdit} style={styles.actionBtn}>
            <Ionicons name="pencil" size={14} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} style={styles.actionBtn}>
            <Ionicons name="trash" size={14} color={COLORS.expense} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.white },
  headerActions: { flexDirection: 'row', gap: 10 },
  addBtn: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 12, padding: 8 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, marginHorizontal: 20, marginTop: 16, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  filterRow: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 12, gap: 8 },
  filterChip: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  filterLabelActive: { color: COLORS.white },
  payChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  payChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  payLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  payLabelActive: { color: COLORS.white },

  advToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 20, marginTop: 12, paddingVertical: 6 },
  advToggleText: { fontSize: 13, fontWeight: '700' },
  advBadge: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  advBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.white },
  advPanel: { marginHorizontal: 20, marginTop: 4, backgroundColor: COLORS.white, borderRadius: 14, padding: 14, borderWidth: 1.5, borderColor: COLORS.border },
  advLabel: { fontSize: 12, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  advChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dateChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, backgroundColor: COLORS.background, borderWidth: 1.5, borderColor: COLORS.border },
  dateChipLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  amountRangeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountBox: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.background, borderRadius: 10, paddingHorizontal: 12, borderWidth: 1.5, borderColor: COLORS.border },
  amountPrefix: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginRight: 6 },
  amountInput: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.text, paddingVertical: 10 },
  rangeDash: { fontSize: 16, color: COLORS.textLight, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 14, alignSelf: 'flex-start' },
  resetText: { fontSize: 12, fontWeight: '700', color: COLORS.expense },

  list: { padding: 20, paddingTop: 8, paddingBottom: 100 },
  txCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 16, padding: 14, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  txIcon: { borderRadius: 12, padding: 8, marginRight: 12 },
  txThumb: { width: 42, height: 42, borderRadius: 10, marginRight: 12, backgroundColor: COLORS.border },
  receiptOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', alignItems: 'center', justifyContent: 'center' },
  receiptFull: { width: '92%', height: '80%' },
  receiptClose: { position: 'absolute', top: 56, right: 20, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  txInfo: { flex: 1 },
  txCategory: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  txMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  txDate: { fontSize: 11, color: COLORS.textSecondary },
  ptBadge: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  ptLabel: { fontSize: 10, fontWeight: '800' },
  txNotes: { fontSize: 11, color: COLORS.textLight, marginTop: 2 },
  txRight: { alignItems: 'flex-end' },
  txAmount: { fontSize: 14, fontWeight: '700' },
  txActions: { flexDirection: 'row', gap: 6, marginTop: 6 },
  actionBtn: { backgroundColor: COLORS.background, borderRadius: 7, padding: 5 },
  emptyState: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 14, color: COLORS.textLight, marginTop: 12 },
});
