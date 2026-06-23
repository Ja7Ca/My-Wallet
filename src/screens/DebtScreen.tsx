import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Dimensions, ScrollView,
  Modal, TextInput, Pressable, Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';

import { COLORS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getAllDebts, markDebtPaid, payDebtPartial, deleteDebt, debtRemaining, Debt } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatCurrency, formatAmountInput, parseAmountInput } from '../utils/format';
import { syncDebtReminders } from '../utils/notifications';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type DebtFilter = 'all' | 'utang' | 'piutang' | 'paid';

const { width } = Dimensions.get('window');

export default function DebtScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const [debts, setDebts] = useState<Debt[]>([]);
  const [filter, setFilter] = useState<DebtFilter>('all');
  const [payTarget, setPayTarget] = useState<Debt | null>(null);
  const [payInput, setPayInput] = useState('');

  const loadData = useCallback(async () => {
    try {
      const data = await getAllDebts();
      setDebts(data);
      // Selaraskan pengingat jatuh tempo dengan data terbaru.
      syncDebtReminders(data).catch(console.error);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const filtered = debts.filter(d => {
    if (filter === 'paid') return d.is_paid === 1;
    if (filter === 'utang') return d.type === 'utang' && !d.is_paid;
    if (filter === 'piutang') return d.type === 'piutang' && !d.is_paid;
    return !d.is_paid;
  });

  // Saldo aktif = sisa yang belum dibayar (lihat debtRemaining di database.ts)
  const totalUtang = debts.filter(d => d.type === 'utang' && !d.is_paid).reduce((s, d) => s + debtRemaining(d), 0);
  const totalPiutang = debts.filter(d => d.type === 'piutang' && !d.is_paid).reduce((s, d) => s + debtRemaining(d), 0);
  const countPaid = debts.filter(d => d.is_paid === 1).length;

  const handleMarkPaid = (id: number) => {
    Alert.alert('Tandai Lunas', 'Konfirmasi sudah lunas?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Ya, Lunas', onPress: async () => {
          try {
            await markDebtPaid(id);
            await loadData();
          } catch (err) {
            console.error(err);
          }
        }
      },
    ]);
  };

  const openPayModal = (debt: Debt) => {
    setPayTarget(debt);
    setPayInput('');
  };

  const submitPayment = async (payFull = false) => {
    if (!payTarget) return;
    const sisa = debtRemaining(payTarget);
    const amount = payFull ? sisa : Number(parseAmountInput(payInput));
    if (!payFull && (!amount || isNaN(amount) || amount <= 0)) {
      Alert.alert('Error', 'Masukkan jumlah pembayaran yang valid');
      return;
    }
    if (amount > sisa) {
      Alert.alert('Error', `Jumlah melebihi sisa ${formatCurrency(sisa)}`);
      return;
    }
    try {
      await payDebtPartial(payTarget.id, amount);
      setPayTarget(null);
      setPayInput('');
      await loadData();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal mencatat pembayaran');
    }
  };

  const handleDelete = (id: number) => {
    Alert.alert('Hapus', 'Yakin ingin menghapus data ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive', onPress: async () => {
          try {
            await deleteDebt(id);
            await loadData();
          } catch (err) {
            console.error(err);
          }
        }
      },
    ]);
  };

  const filters: { key: DebtFilter; label: string; icon: string }[] = [
    { key: 'all', label: 'Semua', icon: 'list' },
    { key: 'utang', label: 'Utang', icon: 'arrow-up-circle' },
    { key: 'piutang', label: 'Piutang', icon: 'arrow-down-circle' },
    { key: 'paid', label: `Lunas (${countPaid})`, icon: 'checkmark-circle' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      {/* Header */}
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <Text style={styles.title}>Utang & Piutang</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddDebt')}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>

      {/* Summary Cards */}
      <View style={styles.summaryRow}>
        <LinearGradient colors={['#FF9F43', '#FECA57']} style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryIconWrap}>
              <Ionicons name="arrow-up-circle" size={18} color="#fff" />
            </View>
            <Text style={styles.summaryTypeLabel}>UTANG</Text>
          </View>
          <Text style={styles.summaryAmount}>{formatCurrency(totalUtang)}</Text>
          <Text style={styles.summaryHint}>Harus dibayar</Text>
        </LinearGradient>

        <LinearGradient colors={['#38B2F8', '#6C63FF']} style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryIconWrap}>
              <Ionicons name="arrow-down-circle" size={18} color="#fff" />
            </View>
            <Text style={styles.summaryTypeLabel}>PIUTANG</Text>
          </View>
          <Text style={styles.summaryAmount}>{formatCurrency(totalPiutang)}</Text>
          <Text style={styles.summaryHint}>Akan diterima</Text>
        </LinearGradient>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterWrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        {filters.map(f => {
          const isActive = filter === f.key;
          const activeColor = f.key === 'utang' ? '#FF9F43' : f.key === 'piutang' ? '#38B2F8' : f.key === 'paid' ? COLORS.income : colors.primary;
          return (
            <TouchableOpacity
              key={f.key}
              style={[
                styles.filterChip,
                isActive && { backgroundColor: activeColor, borderColor: activeColor },
                { height: 45 },
              ]}
              onPress={() => setFilter(f.key)}
            >
              <Ionicons name={f.icon as any} size={13} color={isActive ? '#fff' : COLORS.textSecondary} />
              <Text style={[styles.filterLabel, isActive && { color: '#fff' }]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      </View>

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={52} color={COLORS.textLight} />
            <Text style={styles.emptyTitle}>
              {filter === 'paid' ? 'Belum ada yang lunas' : 'Tidak ada data aktif'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {filter === 'paid' ? 'Data yang lunas akan muncul di sini' : 'Tambah utang atau piutang baru'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <DebtCard
            debt={item}
            primaryColor={colors.primary}
            onMarkPaid={() => handleMarkPaid(item.id)}
            onPay={() => openPayModal(item)}
            onEdit={() => navigation.navigate('AddDebt', { debt: item })}
            onDelete={() => handleDelete(item.id)}
          />
        )}
      />

      {/* Modal Pembayaran Cicilan */}
      <Modal
        visible={!!payTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setPayTarget(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setPayTarget(null)}>
          <Pressable style={styles.modalCard} onPress={Keyboard.dismiss}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Catat Pembayaran</Text>
            {payTarget && (
              <>
                <Text style={styles.modalPerson}>{payTarget.person_name}</Text>
                <View style={styles.modalInfoRow}>
                  <View style={styles.modalInfoItem}>
                    <Text style={styles.modalInfoLabel}>Sudah dibayar</Text>
                    <Text style={styles.modalInfoValue}>{formatCurrency(payTarget.paid_amount ?? 0)}</Text>
                  </View>
                  <View style={styles.modalInfoItem}>
                    <Text style={styles.modalInfoLabel}>Sisa</Text>
                    <Text style={[styles.modalInfoValue, { color: COLORS.expense }]}>
                      {formatCurrency(debtRemaining(payTarget))}
                    </Text>
                  </View>
                </View>

                <Text style={styles.modalLabel}>Jumlah Bayar</Text>
                <View style={styles.modalAmountRow}>
                  <Text style={styles.modalCurrency}>Rp</Text>
                  <TextInput
                    style={styles.modalAmountInput}
                    keyboardType="numeric"
                    value={payInput}
                    onChangeText={t => setPayInput(formatAmountInput(t))}
                    placeholder="0"
                    placeholderTextColor={COLORS.textLight}
                    autoFocus
                  />
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.modalBtn, styles.modalBtnGhost]}
                    onPress={() => submitPayment(true)}
                  >
                    <Text style={[styles.modalBtnText, { color: colors.primary }]}>Lunasi Sisa</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                    onPress={() => submitPayment(false)}
                  >
                    <Text style={[styles.modalBtnText, { color: '#fff' }]}>Bayar</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function DebtCard({ debt, primaryColor, onMarkPaid, onPay, onEdit, onDelete }: {
  debt: Debt; primaryColor: string;
  onMarkPaid: () => void; onPay: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const isUtang = debt.type === 'utang';
  const isPaid = debt.is_paid === 1;
  const paidAmount = debt.paid_amount ?? 0;
  const remaining = debtRemaining(debt);
  const hasPartial = paidAmount > 0 && !isPaid;
  const progress = debt.amount > 0 ? Math.min(1, paidAmount / debt.amount) : 0;

  const typeColor = isPaid ? '#22C55E' : isUtang ? '#FF9F43' : '#38B2F8';
  const typeBg = isPaid ? '#F0FDF4' : isUtang ? '#FFF7ED' : '#EFF8FF';
  const typeBorder = isPaid ? '#BBF7D0' : isUtang ? '#FFEDD5' : '#DBEAFE';
  const typeIcon = isPaid ? 'checkmark-circle' : isUtang ? 'arrow-up-circle' : 'arrow-down-circle';
  const typeLabel = isPaid ? 'LUNAS' : isUtang ? 'UTANG' : 'PIUTANG';

  const overdue = !!debt.due_date && !isPaid && dayjs(debt.due_date).isBefore(dayjs(), 'day');
  const dueToday = !!debt.due_date && !isPaid && dayjs(debt.due_date).isSame(dayjs(), 'day');

  return (
    <View style={[styles.card, { borderLeftColor: typeColor }]}>

      {/* Row 1 — tinggi tetap 28 */}
      <View style={styles.cardTop}>
        <View style={[styles.typeBadge, { backgroundColor: typeBg, borderColor: typeBorder }]}>
          <Ionicons name={typeIcon as any} size={12} color={typeColor} />
          <Text style={[styles.typeBadgeText, { color: typeColor }]}>{typeLabel}</Text>
        </View>
        {/* Due date — selalu ada, invisible kalau kosong */}
        <View style={[
          styles.dueBadge,
          overdue && styles.dueBadgeOverdue,
          dueToday && styles.dueBadgeToday,
          !debt.due_date && { opacity: 0 },
        ]}>
          <Ionicons name="calendar-outline" size={11}
            color={overdue ? COLORS.expense : dueToday ? '#F97316' : COLORS.textSecondary} />
          <Text style={[
            styles.dueText,
            overdue && { color: COLORS.expense, fontWeight: '700' },
            dueToday && { color: '#F97316', fontWeight: '700' },
          ]}>
            {overdue ? 'Terlambat! ' : dueToday ? 'Hari ini! ' : ''}
            {debt.due_date ? dayjs(debt.due_date).format('D MMM YY') : '--'}
          </Text>
        </View>
      </View>

      {/* Row 2 — tinggi tetap 52 */}
      <View style={styles.cardMain}>
        <View style={{ flex: 1 }}>
          <Text style={styles.personName} numberOfLines={1}>{debt.person_name}</Text>
          {/* notes selalu 1 baris — spasi agar baris tetap ada */}
          <Text style={styles.notesText} numberOfLines={1}>{debt.notes || ' '}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.amountText, { color: typeColor }]}>
            {formatCurrency(hasPartial ? remaining : debt.amount)}
          </Text>
          {hasPartial && (
            <Text style={styles.amountSubLabel}>sisa dari {formatCurrency(debt.amount)}</Text>
          )}
        </View>
      </View>

      {/* Progress cicilan — hanya saat ada pembayaran sebagian */}
      {hasPartial && (
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: typeColor }]} />
          </View>
          <Text style={styles.progressText}>Terbayar {formatCurrency(paidAmount)}</Text>
        </View>
      )}

      <View style={styles.divider} />

      {/* Row 3 — 3 slot selalu ada, tinggi tetap */}
      <View style={styles.cardActions}>

        {/* Slot 1: Edit — invisible saat lunas agar ukuran sama */}
        <TouchableOpacity
          style={[styles.iconBtn, { borderColor: `${primaryColor}30`, opacity: isPaid ? 0 : 1 }]}
          onPress={isPaid ? undefined : onEdit}
          activeOpacity={0.8}
        >
          <Ionicons name="pencil" size={15} color={primaryColor} />
        </TouchableOpacity>

        {/* Slot 2: Bayar cicilan — invisible saat lunas agar ukuran sama */}
        <TouchableOpacity
          style={[styles.iconBtn, { borderColor: `${COLORS.income}40`, opacity: isPaid ? 0 : 1 }]}
          onPress={isPaid ? undefined : onPay}
          activeOpacity={0.8}
        >
          <Ionicons name="cash-outline" size={15} color={COLORS.income} />
        </TouchableOpacity>

        {/* Slot 3: Tandai Lunas / Sudah Lunas */}
        <TouchableOpacity
          style={[styles.mainBtn, { backgroundColor: '#22C55E18', borderColor: '#22C55E35' }]}
          onPress={isPaid ? undefined : onMarkPaid}
          activeOpacity={isPaid ? 1 : 0.8}
        >
          <Ionicons
            name={isPaid ? 'checkmark-circle' : 'checkmark-circle-outline'}
            size={15} color="#22C55E"
          />
          <Text style={[styles.mainBtnText, { color: '#22C55E' }]}>
            {isPaid ? 'Sudah Lunas' : 'Tandai Lunas'}
          </Text>
        </TouchableOpacity>

        {/* Slot 4: Hapus */}
        <TouchableOpacity
          style={[styles.iconBtn, { borderColor: `${COLORS.expense}30` }]}
          onPress={onDelete}
          activeOpacity={0.8}
        >
          <Ionicons name="trash-outline" size={15} color={COLORS.expense} />
        </TouchableOpacity>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  title: { fontSize: 22, fontWeight: '700', color: '#fff' },
  addBtn: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 12, padding: 8 },

  // Summary
  summaryRow: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 16, gap: 12 },
  summaryCard: { flex: 1, borderRadius: 18, padding: 16 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  summaryIconWrap: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 8, padding: 4 },
  summaryTypeLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.9)', letterSpacing: 1 },
  summaryAmount: { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: 2 },
  summaryHint: { fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: '500' },

  // Filter
  filterWrapper: { height: 73 },   // 14 paddingTop + 45 chip + 14 paddingBottom — tetap di semua filter
  filterScroll: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 14, gap: 8, alignItems: 'center' },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10,
    backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border,
  },
  filterLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },

  list: { padding: 20, paddingTop: 12, paddingBottom: 100 },

  // ─── Card (identik untuk semua state) ───────────────────────────
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    marginBottom: 12,
    padding: 16,
    borderLeftWidth: 4,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  cardTop: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    height: 28, marginBottom: 12,
  },
  typeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1,
  },
  typeBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  dueBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.border, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
  },
  dueBadgeOverdue: { backgroundColor: `${COLORS.expense}18` },
  dueBadgeToday: { backgroundColor: '#FFF7ED' },
  dueText: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '500' },
  cardMain: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    height: 52, marginBottom: 14,
  },
  personName: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 3 },
  notesText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 16 },
  amountText: { fontSize: 17, fontWeight: '800' },
  amountSubLabel: { fontSize: 10, color: COLORS.textLight, fontWeight: '500', marginTop: 2 },
  progressWrap: { marginBottom: 12 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: COLORS.border, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '600', marginTop: 4 },
  divider: { height: 1, backgroundColor: COLORS.border, marginBottom: 12 },
  cardActions: { flexDirection: 'row', gap: 8, alignItems: 'center', height: 38 },
  // Icon button kiri & kanan — ukuran tetap
  iconBtn: {
    width: 38, height: 38, borderRadius: 10, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent',
  },
  // Main button — flex 1, tinggi identik
  mainBtn: {
    flex: 1, height: 38, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6, borderRadius: 10, borderWidth: 1,
  },
  mainBtnText: { fontSize: 13, fontWeight: '700' },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 56, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  emptySubtitle: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center' },

  // ─── Payment Modal ──────────────────────────────────────────────
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 36,
  },
  modalHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: COLORS.border, marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  modalPerson: { fontSize: 14, color: COLORS.textSecondary, marginTop: 2, marginBottom: 16 },
  modalInfoRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  modalInfoItem: { flex: 1, backgroundColor: COLORS.background, borderRadius: 12, padding: 12 },
  modalInfoLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', marginBottom: 4 },
  modalInfoValue: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  modalLabel: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  modalAmountRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.background,
    borderRadius: 14, paddingHorizontal: 16, borderWidth: 1.5, borderColor: COLORS.border, marginBottom: 20,
  },
  modalCurrency: { fontSize: 18, fontWeight: '700', color: COLORS.textSecondary, marginRight: 8 },
  modalAmountInput: { flex: 1, fontSize: 24, fontWeight: '800', color: COLORS.text, paddingVertical: 14 },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modalBtnGhost: { backgroundColor: COLORS.background, borderWidth: 1.5, borderColor: COLORS.border },
  modalBtnText: { fontSize: 15, fontWeight: '700' },
});
