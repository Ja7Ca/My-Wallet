import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';

import { useTheme } from '../context/ThemeContext';
import { getBudgetProgress, deleteBudget } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatCurrency, formatCompact } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const { width } = Dimensions.get('window');

export default function BudgetScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const [budgets, setBudgets] = useState<any[]>([]);
  const [month] = useState(dayjs().format('YYYY-MM'));

  const loadData = useCallback(async () => {
    try {
      const data = await getBudgetProgress(month);
      setBudgets(data);
    } catch (err) {
      console.error(err);
    }
  }, [month]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const totalBudget = budgets.reduce((s, b) => s + b.budget, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const overallPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const overallColor = overallPct >= 90 ? colors.expense : overallPct >= 70 ? colors.accentOrange : colors.income;

  const handleDelete = (id: number, category: string) => {
    Alert.alert('Hapus Budget', `Hapus budget untuk "${category}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive', onPress: async () => {
          try {
            await deleteBudget(id);
            await loadData();
          } catch (err) {
            console.error(err);
          }
        }
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.white} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.white }]}>Budget</Text>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: 'rgba(255,255,255,0.25)' }]}
          onPress={() => navigation.navigate('AddBudget')}
        >
          <Ionicons name="add" size={22} color={colors.white} />
        </TouchableOpacity>
      </LinearGradient>

      {/* Overall summary */}
      <View style={[styles.overallCard, { backgroundColor: colors.card }]}>
        <View style={styles.overallRow}>
          <View>
            <Text style={[styles.overallLabel, { color: colors.textSecondary }]}>Total Dianggarkan</Text>
            <Text style={[styles.overallAmount, { color: colors.text }]}>{formatCurrency(totalBudget)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.overallLabel, { color: colors.textSecondary }]}>Total Terpakai</Text>
            <Text style={[styles.overallAmount, { color: overallColor }]}>{formatCurrency(totalSpent)}</Text>
          </View>
        </View>
        <View style={[styles.barBg, { backgroundColor: colors.border, marginTop: 12 }]}>
          <View style={[styles.barFill, { width: `${Math.min(overallPct, 100)}%`, backgroundColor: overallColor }]} />
        </View>
        <Text style={[styles.overallPct, { color: overallColor }]}>
          {overallPct.toFixed(0)}% terpakai · {dayjs().format('MMMM YYYY')}
        </Text>
      </View>

      {budgets.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="pie-chart-outline" size={56} color={colors.textLight} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Belum ada budget</Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>Atur batas pengeluaran per kategori</Text>
          <TouchableOpacity
            style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
            onPress={() => navigation.navigate('AddBudget')}
          >
            <Text style={[styles.emptyBtnText, { color: colors.white }]}>+ Tambah Budget</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={budgets}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <BudgetCard
              item={item}
              colors={colors}
              onEdit={() => navigation.navigate('AddBudget', { budget: item })}
              onDelete={() => handleDelete(item.id, item.category)}
            />
          )}
        />
      )}
    </View>
  );
}

function BudgetCard({ item, colors, onEdit, onDelete }: any) {
  const pct = item.budget > 0 ? (item.spent / item.budget) * 100 : 0;
  const barColor = pct >= 100 ? colors.expense : pct >= 80 ? colors.accentOrange : colors.income;
  const remaining = item.budget - item.spent;

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.cardHeader}>
        <View style={[styles.categoryIcon, { backgroundColor: `${colors.primary}15` }]}>
          <Ionicons name="pricetag" size={16} color={colors.primary} />
        </View>
        <Text style={[styles.categoryName, { color: colors.text }]}>{item.category}</Text>
        <View style={styles.cardActions}>
          <TouchableOpacity onPress={onEdit} style={[styles.actionBtn, { backgroundColor: `${colors.primary}15` }]}>
            <Ionicons name="pencil" size={13} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} style={[styles.actionBtn, { backgroundColor: `${colors.expense}15` }]}>
            <Ionicons name="trash" size={13} color={colors.expense} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.amountRow}>
        <Text style={[styles.spent, { color: barColor }]}>{formatCompact(item.spent)}</Text>
        <Text style={[styles.budget, { color: colors.textSecondary }]}>/ {formatCompact(item.budget)}</Text>
      </View>

      <View style={[styles.barBg, { backgroundColor: colors.border }]}>
        <View style={[styles.barFill, { width: `${Math.min(pct, 100)}%`, backgroundColor: barColor }]} />
      </View>

      <View style={styles.cardFooter}>
        <Text style={[styles.pctLabel, { color: barColor }]}>{pct.toFixed(0)}%</Text>
        {remaining >= 0
          ? <Text style={[styles.remainLabel, { color: colors.textSecondary }]}>Sisa {formatCompact(remaining)}</Text>
          : <Text style={[styles.remainLabel, { color: colors.expense }]}>Melebihi {formatCompact(Math.abs(remaining))}</Text>
        }
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 6 },
  title: { fontSize: 20, fontWeight: '700' },
  addBtn: { borderRadius: 12, padding: 8 },
  overallCard: { margin: 20, marginBottom: 8, borderRadius: 18, padding: 18, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8 },
  overallRow: { flexDirection: 'row', justifyContent: 'space-between' },
  overallLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  overallAmount: { fontSize: 18, fontWeight: '800' },
  overallPct: { fontSize: 12, fontWeight: '600', marginTop: 6 },
  barBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  list: { padding: 20, paddingTop: 12 },
  card: { borderRadius: 16, padding: 16, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  categoryIcon: { borderRadius: 8, padding: 6, marginRight: 10 },
  categoryName: { flex: 1, fontSize: 15, fontWeight: '700' },
  cardActions: { flexDirection: 'row', gap: 6 },
  actionBtn: { borderRadius: 7, padding: 5 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 8 },
  spent: { fontSize: 20, fontWeight: '800' },
  budget: { fontSize: 13, fontWeight: '600' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  pctLabel: { fontSize: 12, fontWeight: '700' },
  remainLabel: { fontSize: 12, fontWeight: '600' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptySubtitle: { fontSize: 14, textAlign: 'center' },
  emptyBtn: { marginTop: 8, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14 },
  emptyBtnText: { fontWeight: '700', fontSize: 15 },
});
