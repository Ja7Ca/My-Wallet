import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert,
  Modal, TextInput, Pressable, Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';

import { useTheme } from '../context/ThemeContext';
import {
  getAllGoals, contributeGoal, deleteGoal, goalRemaining, Goal,
} from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatCurrency, formatAmountInput, parseAmountInput } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function GoalScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [payTarget, setPayTarget] = useState<Goal | null>(null);
  const [payInput, setPayInput] = useState('');

  const loadData = useCallback(async () => {
    try {
      setGoals(await getAllGoals());
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const openContribute = (goal: Goal) => {
    setPayTarget(goal);
    setPayInput('');
  };

  const submitContribution = async (fill = false) => {
    if (!payTarget) return;
    const sisa = goalRemaining(payTarget);
    const amount = fill ? sisa : Number(parseAmountInput(payInput));
    if (!fill && (!amount || isNaN(amount) || amount <= 0)) {
      Alert.alert('Error', 'Masukkan jumlah yang valid');
      return;
    }
    try {
      await contributeGoal(payTarget.id, amount);
      setPayTarget(null);
      setPayInput('');
      await loadData();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal menambah tabungan');
    }
  };

  const handleDelete = (goal: Goal) => {
    Alert.alert('Hapus Target', `Hapus target "${goal.name}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive', onPress: async () => {
          try {
            await deleteGoal(goal.id);
            await loadData();
          } catch (err) {
            console.error(err);
          }
        },
      },
    ]);
  };

  const totalTarget = goals.reduce((s, g) => s + g.target_amount, 0);
  const totalSaved = goals.reduce((s, g) => s + g.saved_amount, 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Target Tabungan</Text>
        <TouchableOpacity onPress={() => navigation.navigate('AddGoal')} style={styles.backBtn}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>

      <FlatList
        data={goals}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          goals.length > 0 ? (
            <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Terkumpul</Text>
                <Text style={[styles.summaryValue, { color: colors.income }]}>{formatCurrency(totalSaved)}</Text>
              </View>
              <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Target</Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(totalTarget)}</Text>
              </View>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="flag-outline" size={52} color={colors.textLight} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Belum ada target</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Buat target tabungan untuk membantu mewujudkan rencana keuanganmu.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <GoalCard
            goal={item}
            colors={colors}
            onContribute={() => openContribute(item)}
            onEdit={() => navigation.navigate('AddGoal', { goal: item })}
            onDelete={() => handleDelete(item)}
          />
        )}
      />

      {/* Modal Tambah Tabungan */}
      <Modal
        visible={!!payTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setPayTarget(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setPayTarget(null)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.card }]} onPress={Keyboard.dismiss}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.text }]}>Tambah Tabungan</Text>
            {payTarget && (
              <>
                <Text style={[styles.modalGoalName, { color: colors.textSecondary }]}>{payTarget.name}</Text>
                <View style={styles.modalInfoRow}>
                  <View style={[styles.modalInfoItem, { backgroundColor: colors.background }]}>
                    <Text style={[styles.modalInfoLabel, { color: colors.textSecondary }]}>Terkumpul</Text>
                    <Text style={[styles.modalInfoValue, { color: colors.income }]}>{formatCurrency(payTarget.saved_amount)}</Text>
                  </View>
                  <View style={[styles.modalInfoItem, { backgroundColor: colors.background }]}>
                    <Text style={[styles.modalInfoLabel, { color: colors.textSecondary }]}>Sisa</Text>
                    <Text style={[styles.modalInfoValue, { color: colors.text }]}>{formatCurrency(goalRemaining(payTarget))}</Text>
                  </View>
                </View>

                <Text style={[styles.modalLabel, { color: colors.text }]}>Jumlah</Text>
                <View style={[styles.modalAmountRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Text style={[styles.modalCurrency, { color: colors.textSecondary }]}>Rp</Text>
                  <TextInput
                    style={[styles.modalAmountInput, { color: colors.text }]}
                    keyboardType="numeric"
                    value={payInput}
                    onChangeText={t => setPayInput(formatAmountInput(t))}
                    placeholder="0"
                    placeholderTextColor={colors.textLight}
                    autoFocus
                  />
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1.5 }]}
                    onPress={() => submitContribution(true)}
                  >
                    <Text style={[styles.modalBtnText, { color: colors.primary }]}>Penuhi Target</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                    onPress={() => submitContribution(false)}
                  >
                    <Text style={[styles.modalBtnText, { color: '#fff' }]}>Tambah</Text>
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

function GoalCard({ goal, colors, onContribute, onEdit, onDelete }: {
  goal: Goal;
  colors: ReturnType<typeof useTheme>['colors'];
  onContribute: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const remaining = goalRemaining(goal);
  const done = remaining === 0;
  const progress = goal.target_amount > 0 ? Math.min(1, goal.saved_amount / goal.target_amount) : 0;
  const barColor = done ? colors.income : colors.primary;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderLeftColor: barColor }]}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.goalName, { color: colors.text }]} numberOfLines={1}>{goal.name}</Text>
          {goal.target_date ? (
            <Text style={[styles.goalDate, { color: colors.textSecondary }]}>
              Target: {dayjs(goal.target_date).format('D MMM YYYY')}
            </Text>
          ) : null}
        </View>
        {done && (
          <View style={[styles.doneBadge, { backgroundColor: `${colors.income}18` }]}>
            <Ionicons name="checkmark-circle" size={13} color={colors.income} />
            <Text style={[styles.doneText, { color: colors.income }]}>Tercapai</Text>
          </View>
        )}
      </View>

      <View style={styles.amountRow}>
        <Text style={[styles.savedAmount, { color: barColor }]}>{formatCurrency(goal.saved_amount)}</Text>
        <Text style={[styles.targetAmount, { color: colors.textSecondary }]}> / {formatCurrency(goal.target_amount)}</Text>
      </View>

      {/* Progress bar */}
      <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
        <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: barColor }]} />
      </View>
      <Text style={[styles.progressText, { color: colors.textSecondary }]}>
        {done ? 'Target tercapai 🎉' : `${Math.round(progress * 100)}% · sisa ${formatCurrency(remaining)}`}
      </Text>

      <View style={[styles.cardActions, { borderTopColor: colors.border }]}>
        <TouchableOpacity style={styles.iconBtn} onPress={onEdit} activeOpacity={0.7}>
          <Ionicons name="pencil" size={15} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.mainBtn, { backgroundColor: `${colors.primary}15`, opacity: done ? 0.5 : 1 }]}
          onPress={done ? undefined : onContribute}
          activeOpacity={done ? 1 : 0.8}
        >
          <Ionicons name="add-circle-outline" size={15} color={colors.primary} />
          <Text style={[styles.mainBtnText, { color: colors.primary }]}>Tambah Tabungan</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconBtn} onPress={onDelete} activeOpacity={0.7}>
          <Ionicons name="trash-outline" size={15} color={colors.expense} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  backBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 6 },
  title: { fontSize: 18, fontWeight: '700', color: '#fff' },
  list: { padding: 20 },

  summaryCard: { flexDirection: 'row', borderRadius: 16, borderWidth: 1.5, padding: 16, marginBottom: 16 },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryDivider: { width: 1 },
  summaryLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
  summaryValue: { fontSize: 16, fontWeight: '800' },

  card: {
    borderRadius: 16, padding: 16, marginBottom: 12, borderLeftWidth: 4,
    elevation: 3, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  goalName: { fontSize: 16, fontWeight: '700' },
  goalDate: { fontSize: 12, marginTop: 2 },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  doneText: { fontSize: 11, fontWeight: '800' },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 },
  savedAmount: { fontSize: 18, fontWeight: '800' },
  targetAmount: { fontSize: 13, fontWeight: '600' },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  progressText: { fontSize: 11, fontWeight: '600', marginTop: 6 },
  cardActions: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 14, paddingTop: 12, borderTopWidth: 1 },
  iconBtn: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  mainBtn: { flex: 1, height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10 },
  mainBtnText: { fontSize: 13, fontWeight: '700' },

  emptyState: { alignItems: 'center', paddingVertical: 64, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySubtitle: { fontSize: 13, textAlign: 'center', lineHeight: 19, paddingHorizontal: 24 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  modalHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  modalGoalName: { fontSize: 14, marginTop: 2, marginBottom: 16 },
  modalInfoRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  modalInfoItem: { flex: 1, borderRadius: 12, padding: 12 },
  modalInfoLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
  modalInfoValue: { fontSize: 16, fontWeight: '800' },
  modalLabel: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  modalAmountRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 16, borderWidth: 1.5, marginBottom: 20 },
  modalCurrency: { fontSize: 18, fontWeight: '700', marginRight: 8 },
  modalAmountInput: { flex: 1, fontSize: 24, fontWeight: '800', paddingVertical: 14 },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: 15, fontWeight: '700' },
});
