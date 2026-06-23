import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import dayjs from 'dayjs';

import { COLORS, PAYMENT_TYPES } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import Svg, { Circle } from 'react-native-svg';
import {
  getAllTransactions, getAllDebts, getSummaryByPeriod,
  Transaction, Debt, getSetting, getStreak, getHealthScoreData, getBudgetProgress,
  getMonthlyTrend, debtRemaining,
} from '../database/database';
import { RootStackParamList, MainTabParamList } from '../navigation/AppNavigator';
import { formatCurrency } from '../utils/format';
import { buildInsights, Insight } from '../utils/insights';

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [monthSummary, setMonthSummary] = useState({ income: 0, expense: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [userName, setUserName] = useState('Pengguna');
  const [streak, setStreak] = useState(0);
  const [healthScore, setHealthScore] = useState(0);
  const [insights, setInsights] = useState<Insight[]>([]);

  const loadData = useCallback(async () => {
    try {
      const name = await getSetting('username');
      if (name) setUserName(name);

      const txs = await getAllTransactions();
      setTransactions(txs.slice(0, 5));

      const allDebts = await getAllDebts();
      setDebts(allDebts.filter(d => !d.is_paid).slice(0, 3));

      const start = dayjs().startOf('month').format('YYYY-MM-DD');
      const end = dayjs().endOf('month').format('YYYY-MM-DD');
      const summary = await getSummaryByPeriod(start, end);
      const inc = summary.find(s => s.type === 'income')?.total ?? 0;
      const exp = summary.find(s => s.type === 'expense')?.total ?? 0;
      setMonthSummary({ income: inc, expense: exp });

      // Streak
      const s = await getStreak();
      setStreak(s);

      // Health score
      const month = dayjs().format('YYYY-MM');
      const hData = await getHealthScoreData(start, end);
      const budgets = await getBudgetProgress(month);
      const savingPts = inc > 0 ? Math.min(40, Math.round(((inc - exp) / inc) * 40)) : 0;
      const budgetPts = budgets.length > 0
        ? Math.round((budgets.filter(b => b.spent <= b.budget).length / budgets.length) * 30)
        : 15;
      const streakPts = Math.min(20, s * 2);
      const debtPts = hData.activeDebtCount === 0 ? 10 : 0;
      setHealthScore(Math.max(0, savingPts + budgetPts + streakPts + debtPts));

      // Insight otomatis (bandingkan kategori vs bulan lalu)
      const prevStart = dayjs().subtract(1, 'month').startOf('month').format('YYYY-MM-DD');
      const prevEnd = dayjs().subtract(1, 'month').endOf('month').format('YYYY-MM-DD');
      const trend = await getMonthlyTrend(start, end, prevStart, prevEnd);
      setInsights(buildInsights({ income: inc, expense: exp, trend, budgets, debts: allDebts }));
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
    setRefreshing(false);
  };

  const balance = monthSummary.income - monthSummary.expense;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* Header */}
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>Halo, {userName} 👋</Text>
            <Text style={styles.subGreeting}>{dayjs().format('dddd, D MMMM YYYY')}</Text>
          </View>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => navigation.navigate('EditProfile')}
          >
            <Ionicons name="person-circle-outline" size={22} color={colors.white} />
          </TouchableOpacity>
        </View>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Saldo Bulan Ini</Text>
          <Text style={[styles.balanceAmount, { color: balance >= 0 ? colors.accent : colors.secondary }]}>
            {formatCurrency(balance)}
          </Text>
          <View style={styles.incExpRow}>
            <View style={styles.incExpItem}>
              <View style={[styles.incExpIcon, { backgroundColor: `${colors.income}22` }]}>
                <Ionicons name="arrow-down-circle" size={18} color={colors.income} />
              </View>
              <View>
                <Text style={styles.incExpLabel}>Pemasukan</Text>
                <Text style={[styles.incExpAmount, { color: colors.income }]}>
                  {formatCurrency(monthSummary.income)}
                </Text>
              </View>
            </View>
            <View style={styles.divider} />
            <View style={styles.incExpItem}>
              <View style={[styles.incExpIcon, { backgroundColor: `${colors.expense}22` }]}>
                <Ionicons name="arrow-up-circle" size={18} color={colors.expense} />
              </View>
              <View>
                <Text style={styles.incExpLabel}>Pengeluaran</Text>
                <Text style={[styles.incExpAmount, { color: colors.expense }]}>
                  {formatCurrency(monthSummary.expense)}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Health Score + Streak */}
      <View style={[styles.section, { flexDirection: 'row', gap: 12 }]}>
        <HealthScoreCard score={healthScore} colors={colors} />
        <StreakCard streak={streak} colors={colors} />
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.addBtn, { marginBottom: 10 }]}
          onPress={() => navigation.navigate('AddTransaction')}
          activeOpacity={0.85}
        >
          <LinearGradient colors={colors.gradientPrimary} style={styles.addBtnGrad}>
            <Ionicons name="add" size={20} color={colors.white} />
            <Text style={styles.addBtnText}>Tambah Transaksi</Text>
          </LinearGradient>
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity
            style={[styles.addBtn, { flex: 1 }]}
            onPress={() => navigation.navigate('Budget')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={colors.gradientIncome} style={styles.addBtnGrad}>
              <Ionicons name="pie-chart" size={18} color={colors.white} />
              <Text style={styles.addBtnTextSmall}>Budget</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.addBtn, { flex: 1 }]}
            onPress={() => navigation.navigate('Goal')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={colors.gradientReceivable} style={styles.addBtnGrad}>
              <Ionicons name="flag" size={18} color={colors.white} />
              <Text style={styles.addBtnTextSmall}>Target</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.addBtn, { flex: 1 }]}
            onPress={() => navigation.navigate('Account')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={colors.gradientDebt} style={styles.addBtnGrad}>
              <Ionicons name="wallet" size={18} color={colors.white} />
              <Text style={styles.addBtnTextSmall}>Akun</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* Insight otomatis */}
      {insights.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Insight</Text>
          <View style={styles.insightCard}>
            {insights.map((it, idx) => {
              const tone = it.tone === 'positive' ? colors.income : it.tone === 'warning' ? colors.accentOrange : colors.primary;
              return (
                <View
                  key={it.id}
                  style={[styles.insightRow, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
                >
                  <View style={[styles.insightIcon, { backgroundColor: `${tone}18` }]}>
                    <Ionicons name={it.icon as any} size={16} color={tone} />
                  </View>
                  <Text style={styles.insightText}>{it.text}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Payment type summary */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tipe Pembayaran</Text>
        <View style={styles.paymentRow}>
          {PAYMENT_TYPES.map(pt => (
            <View key={pt.key} style={styles.paymentChip}>
              <View style={[styles.paymentIcon, { backgroundColor: `${pt.color}18` }]}>
                <Ionicons name={pt.icon as any} size={20} color={pt.color} />
              </View>
              <Text style={[styles.paymentLabel, { color: pt.color }]}>{pt.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Active Debts */}
      {debts.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Utang / Piutang Aktif</Text>
          {debts.map(d => (
            <View key={d.id} style={styles.debtCard}>
              <View style={[styles.debtBadge, { backgroundColor: d.type === 'utang' ? `${colors.utang}18` : `${colors.piutang}18` }]}>
                <Text style={[styles.debtType, { color: d.type === 'utang' ? colors.utang : colors.piutang }]}>
                  {d.type === 'utang' ? 'UTANG' : 'PIUTANG'}
                </Text>
              </View>
              <View style={styles.debtInfo}>
                <Text style={styles.debtPerson}>{d.person_name}</Text>
                {d.due_date ? <Text style={styles.debtDue}>Jatuh tempo: {dayjs(d.due_date).format('D MMM YYYY')}</Text> : null}
              </View>
              <Text style={[styles.debtAmount, { color: d.type === 'utang' ? colors.utang : colors.piutang }]}>
                {formatCurrency(debtRemaining(d))}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Recent Transactions */}
      <View style={[styles.section, { marginBottom: 32 }]}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Transaksi Terbaru</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Transactions')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>Lihat Semua</Text>
          </TouchableOpacity>
        </View>
        {transactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="wallet-outline" size={48} color={colors.textLight} />
            <Text style={styles.emptyText}>Belum ada transaksi</Text>
          </View>
        ) : (
          transactions.map(tx => <TransactionItem key={tx.id} tx={tx} />)
        )}
      </View>
    </ScrollView>
  );
}

function HealthScoreCard({ score, colors }: { score: number; colors: any }) {
  const size = 80;
  const strokeW = 7;
  const r = (size - strokeW) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(score / 100, 1);
  const dashOffset = circ * (1 - pct);
  const color = score >= 70 ? '#22C55E' : score >= 40 ? '#FF9F43' : '#FF6584';
  const label = score >= 70 ? 'Sehat' : score >= 40 ? 'Cukup' : 'Perlu Perhatian';

  return (
    <View style={[hStyles.card, { backgroundColor: COLORS.white, flex: 1.4 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={COLORS.border} strokeWidth={strokeW} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={strokeW} fill="none"
            strokeDasharray={`${circ}`} strokeDashoffset={dashOffset}
            strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        </Svg>
        <View style={{ position: 'absolute', left: 0, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color }}>{score}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', marginBottom: 2 }}>Kesehatan Finansial</Text>
          <Text style={{ fontSize: 14, fontWeight: '800', color }}>{label}</Text>
          <Text style={{ fontSize: 10, color: COLORS.textLight, marginTop: 2 }}>Bulan ini</Text>
        </View>
      </View>
    </View>
  );
}

function StreakCard({ streak, colors }: { streak: number; colors: any }) {
  return (
    <View style={[hStyles.card, { backgroundColor: COLORS.white, flex: 1 }]}>
      <Text style={{ fontSize: 28 }}>🔥</Text>
      <Text style={{ fontSize: 24, fontWeight: '800', color: streak > 0 ? '#FF9F43' : COLORS.textLight, marginTop: 4 }}>{streak}</Text>
      <Text style={{ fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', marginTop: 2 }}>Hari berturut</Text>
      {streak >= 7 && <Text style={{ fontSize: 9, color: '#FF9F43', fontWeight: '700', marginTop: 2 }}>🏆 {streak >= 30 ? 'Master' : streak >= 14 ? 'Konsisten' : 'Semangat!'}</Text>}
    </View>
  );
}

const hStyles = StyleSheet.create({
  card: { borderRadius: 16, padding: 14, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
});

function TransactionItem({ tx }: { tx: Transaction }) {
  const { colors } = useTheme();
  const isIncome = tx.type === 'income';
  return (
    <View style={styles.txCard}>
      <View style={[styles.txIcon, { backgroundColor: isIncome ? `${colors.income}18` : `${colors.expense}18` }]}>
        <Ionicons
          name={isIncome ? 'arrow-down-circle' : 'arrow-up-circle'}
          size={24}
          color={isIncome ? colors.income : colors.expense}
        />
      </View>
      <View style={styles.txInfo}>
        <Text style={styles.txCategory}>{tx.category}</Text>
        <Text style={styles.txDate}>{dayjs(tx.date).format('D MMM YYYY')} · {tx.payment_type.toUpperCase()}</Text>
      </View>
      <Text style={[styles.txAmount, { color: isIncome ? colors.income : colors.expense }]}>
        {isIncome ? '+' : '-'}{formatCurrency(tx.amount)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingTop: 56, paddingBottom: 32, paddingHorizontal: 20 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  greeting: { fontSize: 22, fontWeight: '700', color: COLORS.white },
  subGreeting: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  notifBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12, padding: 8 },
  balanceCard: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  balanceLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginBottom: 4 },
  balanceAmount: { fontSize: 32, fontWeight: '800', marginBottom: 16 },
  incExpRow: { flexDirection: 'row', alignItems: 'center' },
  incExpItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  incExpIcon: { borderRadius: 10, padding: 6 },
  incExpLabel: { fontSize: 11, color: 'rgba(255,255,255,0.7)' },
  incExpAmount: { fontSize: 15, fontWeight: '700' },
  divider: { width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: 12 },
  section: { paddingHorizontal: 20, marginTop: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  seeAll: { fontSize: 13, fontWeight: '600' },
  addBtn: { borderRadius: 16, overflow: 'hidden' },
  addBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16 },
  addBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },
  addBtnTextSmall: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  insightCard: { backgroundColor: COLORS.white, borderRadius: 16, paddingHorizontal: 14, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  insightRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  insightIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  insightText: { flex: 1, fontSize: 13, color: COLORS.text, fontWeight: '500', lineHeight: 18 },
  paymentRow: { flexDirection: 'row', gap: 10 },
  paymentChip: { flex: 1, alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, paddingVertical: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  paymentIcon: { borderRadius: 10, padding: 8, marginBottom: 6 },
  paymentLabel: { fontSize: 11, fontWeight: '700' },
  debtCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  debtBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginRight: 12 },
  debtType: { fontSize: 10, fontWeight: '800' },
  debtInfo: { flex: 1 },
  debtPerson: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  debtDue: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  debtAmount: { fontSize: 15, fontWeight: '700' },
  txCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  txIcon: { borderRadius: 12, padding: 8, marginRight: 12 },
  txInfo: { flex: 1 },
  txCategory: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  txDate: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  txAmount: { fontSize: 15, fontWeight: '700' },
  emptyState: { alignItems: 'center', paddingVertical: 32 },
  emptyText: { fontSize: 14, color: COLORS.textLight, marginTop: 12 },
});
