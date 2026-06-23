import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, Alert, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { BarChart } from 'react-native-chart-kit';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';

import { useTheme } from '../context/ThemeContext';
import {
  getSummaryByPeriod, getDailyTotals, getCategoryTotals,
  getPaymentTypeTotals, getMonthlyTrend, getTransactionsByDateRange,
} from '../database/database';
import { formatCurrency, formatCompact } from '../utils/format';

dayjs.extend(isoWeek);

const { width } = Dimensions.get('window');
type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';

function getRange(period: Period, offset: number): { start: string; end: string; label: string } {
  const base = dayjs();
  switch (period) {
    case 'daily': {
      const d = base.add(offset, 'day');
      return { start: d.format('YYYY-MM-DD'), end: d.format('YYYY-MM-DD'), label: offset === 0 ? 'Hari Ini' : offset === -1 ? 'Kemarin' : d.format('D MMMM YYYY') };
    }
    case 'weekly': {
      const mon = base.add(offset, 'week').startOf('isoWeek');
      const sun = mon.endOf('isoWeek');
      return { start: mon.format('YYYY-MM-DD'), end: sun.format('YYYY-MM-DD'), label: offset === 0 ? `Minggu Ini (${mon.format('D')}–${sun.format('D MMM')})` : `${mon.format('D MMM')} – ${sun.format('D MMM YYYY')}` };
    }
    case 'monthly': {
      const m = base.add(offset, 'month');
      return { start: m.startOf('month').format('YYYY-MM-DD'), end: m.endOf('month').format('YYYY-MM-DD'), label: m.format('MMMM YYYY') };
    }
    case 'yearly': {
      const y = base.add(offset, 'year');
      return { start: y.startOf('year').format('YYYY-MM-DD'), end: y.endOf('year').format('YYYY-MM-DD'), label: y.format('YYYY') };
    }
  }
}

function buildChartData(dailyRows: any[], period: Period) {
  let keyFn: (d: string) => string;
  if (period === 'yearly') keyFn = d => dayjs(d).format('MMM');
  else if (period === 'monthly') keyFn = d => dayjs(d).format('D');
  else keyFn = d => dayjs(d).format('ddd');

  const expenseMap = new Map<string, number>();
  dailyRows.forEach(r => {
    const key = keyFn(r.date);
    if (r.type === 'expense') expenseMap.set(key, (expenseMap.get(key) ?? 0) + r.total);
  });
  const keys = [...new Set(dailyRows.map(r => keyFn(r.date)))];
  return { labels: keys.length > 0 ? keys : ['—'], expense: keys.map(k => expenseMap.get(k) ?? 0) };
}

// ─── CSV Export ───────────────────────────────────────────────────
async function exportCSV(label: string, transactions: any[]) {
  const header = 'Tanggal,Tipe,Kategori,Jumlah,Pembayaran,Catatan';
  const rows = transactions.map(tx =>
    [
      tx.date,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      tx.category,
      tx.amount,
      tx.payment_type.toUpperCase(),
      `"${(tx.notes ?? '').replace(/"/g, '""')}"`,
    ].join(',')
  );
  const csv = [header, ...rows].join('\n');

  const filename = `MyWallet_${label.replace(/[^a-zA-Z0-9]/g, '_')}_${dayjs().format('YYYYMMDD')}.csv`;
  const fileUri = `${(FileSystem as any).cacheDirectory}${filename}`;
  await (FileSystem as any).writeAsStringAsync(fileUri, csv, { encoding: (FileSystem as any).EncodingType.UTF8 });
  await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: `Export CSV ${label}`, UTI: 'public.comma-separated-values-text' });
}

// ─── PDF Generator ────────────────────────────────────────────────
async function exportPDF(
  label: string,
  summary: { income: number; expense: number },
  categories: any[],
  transactions: any[],
  primaryColor: string,
) {
  const balance = summary.income - summary.expense;
  const txRows = transactions.slice(0, 50).map(tx =>
    `<tr>
      <td>${dayjs(tx.date).format('D MMM YYYY')}</td>
      <td>${tx.category}</td>
      <td style="color:${tx.type === 'income' ? '#43E97B' : '#FF6584'};font-weight:700">
        ${tx.type === 'income' ? '+' : '-'}${formatCurrency(tx.amount)}
      </td>
      <td>${tx.payment_type.toUpperCase()}</td>
    </tr>`
  ).join('');

  const catRows = categories.map(c =>
    `<tr><td>${c.category}</td><td style="font-weight:700;color:#FF6584">${formatCurrency(c.total)}</td></tr>`
  ).join('');

  const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #2D3748; }
  .header { background: linear-gradient(135deg, ${primaryColor}, ${primaryColor}99); padding: 32px; color: white; }
  .header h1 { margin: 0; font-size: 26px; }
  .header p { margin: 6px 0 0; opacity: 0.85; }
  .content { padding: 24px; }
  .cards { display: flex; gap: 16px; margin-bottom: 24px; }
  .card { flex: 1; border-radius: 12px; padding: 16px; }
  .card-income { background: #F0FFF4; border: 1.5px solid #43E97B33; }
  .card-expense { background: #FFF5F5; border: 1.5px solid #FF658433; }
  .card-balance { background: #EEF0FF; border: 1.5px solid ${primaryColor}33; }
  .card label { font-size: 11px; font-weight: 600; color: #718096; display: block; margin-bottom: 4px; }
  .card .amount { font-size: 20px; font-weight: 800; }
  .income .amount { color: #43E97B; }
  .expense .amount { color: #FF6584; }
  .balance .amount { color: ${primaryColor}; }
  h2 { font-size: 16px; color: #2D3748; margin: 24px 0 12px; border-left: 4px solid ${primaryColor}; padding-left: 10px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: ${primaryColor}15; padding: 10px 12px; text-align: left; font-size: 12px; color: #718096; }
  td { padding: 10px 12px; border-bottom: 1px solid #EEF0FF; font-size: 13px; }
  tr:last-child td { border-bottom: none; }
  .footer { text-align: center; padding: 24px; color: #A0AEC0; font-size: 11px; margin-top: 24px; border-top: 1px solid #EEF0FF; }
</style>
</head>
<body>
<div class="header">
  <h1>💰 My Wallet — Laporan Keuangan</h1>
  <p>Periode: ${label} &nbsp;·&nbsp; Dibuat: ${dayjs().format('D MMMM YYYY, HH:mm')}</p>
</div>
<div class="content">
  <div class="cards">
    <div class="card card-income">
      <label>PEMASUKAN</label>
      <div class="amount" style="color:#43E97B">${formatCurrency(summary.income)}</div>
    </div>
    <div class="card card-expense">
      <label>PENGELUARAN</label>
      <div class="amount" style="color:#FF6584">${formatCurrency(summary.expense)}</div>
    </div>
    <div class="card card-balance">
      <label>SELISIH</label>
      <div class="amount" style="color:${primaryColor}">${formatCurrency(balance)}</div>
    </div>
  </div>

  ${catRows ? `
  <h2>Pengeluaran per Kategori</h2>
  <table>
    <tr><th>Kategori</th><th>Total</th></tr>
    ${catRows}
  </table>` : ''}

  ${txRows ? `
  <h2>Daftar Transaksi (maks. 50)</h2>
  <table>
    <tr><th>Tanggal</th><th>Kategori</th><th>Jumlah</th><th>Tipe</th></tr>
    ${txRows}
  </table>` : ''}

  <div class="footer">My Wallet App &nbsp;·&nbsp; Laporan dibuat otomatis</div>
</div>
</body>
</html>`;

  const { uri } = await Print.printToFileAsync({ html, base64: false });
  const filename = `MyWallet_${label.replace(/[^a-zA-Z0-9]/g, '_')}_${dayjs().format('YYYYMMDD')}.pdf`;
  const dest = uri.replace(/[^/]+$/, filename);

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Laporan ${label}`,
    UTI: 'com.adobe.pdf',
  });
}

export default function SummaryScreen() {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('weekly');
  const [offset, setOffset] = useState(0);
  const [summary, setSummary] = useState({ income: 0, expense: 0 });
  const [chartData, setChartData] = useState<{ labels: string[]; expense: number[] }>({ labels: ['—'], expense: [0] });
  const [expCategories, setExpCategories] = useState<any[]>([]);
  const [paymentTotals, setPaymentTotals] = useState<any[]>([]);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [rangeLabel, setRangeLabel] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportingCSV, setExportingCSV] = useState(false);

  const loadData = useCallback(async (p: Period, o: number) => {
    try {
      const { start, end, label } = getRange(p, o);
      setRangeLabel(label);
      const sumData = await getSummaryByPeriod(start, end);
      setSummary({ income: sumData.find(s => s.type === 'income')?.total ?? 0, expense: sumData.find(s => s.type === 'expense')?.total ?? 0 });
      setChartData(buildChartData(await getDailyTotals(start, end), p));
      setExpCategories(await getCategoryTotals(start, end, 'expense'));
      setPaymentTotals(await getPaymentTypeTotals(start, end));

      // Trend: only for monthly view
      if (p === 'monthly') {
        const curMonth = dayjs().add(o, 'month');
        const prevMonth = curMonth.subtract(1, 'month');
        const trend = await getMonthlyTrend(
          curMonth.startOf('month').format('YYYY-MM-DD'), curMonth.endOf('month').format('YYYY-MM-DD'),
          prevMonth.startOf('month').format('YYYY-MM-DD'), prevMonth.endOf('month').format('YYYY-MM-DD'),
        );
        setTrendData(trend.slice(0, 6));
      } else {
        setTrendData([]);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(period, offset); }, [period, offset, loadData]));

  const handleExport = async () => {
    const { start, end } = getRange(period, offset);
    setExporting(true);
    try {
      const txs = await getTransactionsByDateRange(start, end);
      await exportPDF(rangeLabel, summary, expCategories, txs, colors.primary);
    } catch (e) {
      Alert.alert('Gagal', 'Tidak dapat membuat PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCSV = async () => {
    const { start, end } = getRange(period, offset);
    setExportingCSV(true);
    try {
      const txs = await getTransactionsByDateRange(start, end);
      await exportCSV(rangeLabel, txs);
    } catch (e) {
      Alert.alert('Gagal', 'Tidak dapat membuat CSV.');
    } finally {
      setExportingCSV(false);
    }
  };

  const handlePeriodChange = (p: Period) => { setPeriod(p); setOffset(0); };

  const periods: { key: Period; label: string }[] = [
    { key: 'daily', label: 'Harian' }, { key: 'weekly', label: 'Mingguan' },
    { key: 'monthly', label: 'Bulanan' }, { key: 'yearly', label: 'Tahunan' },
  ];
  const balance = summary.income - summary.expense;
  const hasData = chartData.labels[0] !== '—' || (chartData.expense[0] ?? 0) > 0;
  const CHART_MAX = 8;
  const chartLabels = chartData.labels.slice(-CHART_MAX);
  const chartExpense = chartData.expense.slice(-CHART_MAX);

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <Text style={[styles.title, { color: colors.white }]}>Ringkasan</Text>
        <View style={styles.exportBtns}>
          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: 'rgba(255,255,255,0.2)' }]}
            onPress={handleExportCSV}
            disabled={exportingCSV}
          >
            {exportingCSV
              ? <ActivityIndicator size="small" color={colors.white} />
              : <><Ionicons name="grid-outline" size={15} color={colors.white} /><Text style={[styles.exportBtnText, { color: colors.white }]}>CSV</Text></>
            }
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: 'rgba(255,255,255,0.2)' }]}
            onPress={handleExport}
            disabled={exporting}
          >
            {exporting
              ? <ActivityIndicator size="small" color={colors.white} />
              : <><Ionicons name="document-text-outline" size={15} color={colors.white} /><Text style={[styles.exportBtnText, { color: colors.white }]}>PDF</Text></>
            }
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Period Tabs */}
      <View style={styles.tabs}>
        {periods.map(p => (
          <TouchableOpacity key={p.key} style={[styles.tab, { backgroundColor: colors.card, borderColor: colors.border }, period === p.key && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => handlePeriodChange(p.key)}>
            <Text style={[styles.tabLabel, { color: colors.textSecondary }, period === p.key && { color: colors.white }]}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Period Navigator */}
      <View style={[styles.navigator, { backgroundColor: colors.card }]}>
        <TouchableOpacity style={styles.navBtn} onPress={() => setOffset(o => o - 1)}>
          <Ionicons name="chevron-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.navCenter}>
          <Text style={[styles.navLabel, { color: colors.text }]} numberOfLines={1}>{rangeLabel}</Text>
        </View>
        <TouchableOpacity style={[styles.navBtn, offset >= 0 && styles.navBtnDisabled]} onPress={() => { if (offset < 0) setOffset(o => o + 1); }} disabled={offset >= 0}>
          <Ionicons name="chevron-forward" size={20} color={offset >= 0 ? colors.textLight : colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Summary Cards */}
      <View style={styles.summaryRow}>
        <LinearGradient colors={colors.gradientIncome} style={styles.summaryCard}>
          <Ionicons name="arrow-down-circle" size={18} color={colors.white} />
          <Text style={styles.summaryCardLabel}>Pemasukan</Text>
          <Text style={styles.summaryCardAmount}>{formatCompact(summary.income)}</Text>
        </LinearGradient>
        <LinearGradient colors={colors.gradientExpense} style={styles.summaryCard}>
          <Ionicons name="arrow-up-circle" size={18} color={colors.white} />
          <Text style={styles.summaryCardLabel}>Pengeluaran</Text>
          <Text style={styles.summaryCardAmount}>{formatCompact(summary.expense)}</Text>
        </LinearGradient>
      </View>

      <View style={[styles.balanceCard, { backgroundColor: colors.card }]}>
        <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>Selisih</Text>
        <Text style={[styles.balanceValue, { color: balance >= 0 ? colors.income : colors.expense }]}>
          {balance >= 0 ? '+' : ''}{formatCurrency(balance)}
        </Text>
      </View>

      {/* Bar Chart */}
      {hasData && chartExpense.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Grafik Pengeluaran</Text>
          <View style={[styles.chartCard, { backgroundColor: colors.card }]}>
            <BarChart
              data={{ labels: chartLabels, datasets: [{ data: chartExpense.map(v => v || 0) }] }}
              width={width - 56} height={180} yAxisLabel="" yAxisSuffix=""
              chartConfig={{
                backgroundColor: colors.card, backgroundGradientFrom: colors.card, backgroundGradientTo: colors.card,
                decimalPlaces: 0, color: (opacity = 1) => `${colors.expense}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
                labelColor: () => colors.textSecondary, barPercentage: 0.6, propsForLabels: { fontSize: 10 },
              }}
              style={{ borderRadius: 12 }} fromZero showValuesOnTopOfBars={false}
            />
          </View>
        </View>
      )}

      {!hasData && (
        <View style={styles.emptyState}>
          <Ionicons name="bar-chart-outline" size={52} color={colors.textLight} />
          <Text style={[styles.emptyText, { color: colors.textLight }]}>Belum ada transaksi{'\n'}di periode ini</Text>
        </View>
      )}

      {/* Tren bulan ke bulan (only monthly) */}
      {trendData.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Tren vs Bulan Lalu
          </Text>
          {trendData.map(item => {
            const maxVal = Math.max(item.current, item.previous, 1);
            const curPct = (item.current / maxVal) * 100;
            const prevPct = (item.previous / maxVal) * 100;
            const diff = item.current - item.previous;
            return (
              <View key={item.category} style={[styles.trendCard, { backgroundColor: colors.card }]}>
                <View style={styles.trendHeader}>
                  <Text style={[styles.trendCategory, { color: colors.text }]}>{item.category}</Text>
                  <View style={[styles.trendDiffBadge, { backgroundColor: diff > 0 ? `${colors.expense}18` : `${colors.income}18` }]}>
                    <Ionicons name={diff > 0 ? 'trending-up' : 'trending-down'} size={12} color={diff > 0 ? colors.expense : colors.income} />
                    <Text style={[styles.trendDiff, { color: diff > 0 ? colors.expense : colors.income }]}>
                      {diff > 0 ? '+' : ''}{formatCompact(diff)}
                    </Text>
                  </View>
                </View>
                <View style={styles.trendBars}>
                  <View style={styles.trendBarRow}>
                    <Text style={[styles.trendBarLabel, { color: colors.textSecondary }]}>Bulan ini</Text>
                    <View style={[styles.trendBarBg, { backgroundColor: colors.border }]}>
                      <View style={[styles.trendBarFill, { width: `${curPct}%`, backgroundColor: colors.primary }]} />
                    </View>
                    <Text style={[styles.trendBarVal, { color: colors.text }]}>{formatCompact(item.current)}</Text>
                  </View>
                  <View style={styles.trendBarRow}>
                    <Text style={[styles.trendBarLabel, { color: colors.textSecondary }]}>Bulan lalu</Text>
                    <View style={[styles.trendBarBg, { backgroundColor: colors.border }]}>
                      <View style={[styles.trendBarFill, { width: `${prevPct}%`, backgroundColor: `${colors.primary}55` }]} />
                    </View>
                    <Text style={[styles.trendBarVal, { color: colors.textSecondary }]}>{formatCompact(item.previous)}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Category breakdown */}
      {expCategories.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Pengeluaran per Kategori</Text>
          {expCategories.map(cat => {
            const pct = summary.expense > 0 ? (cat.total / summary.expense) * 100 : 0;
            return (
              <View key={cat.category} style={styles.catRow}>
                <View style={styles.catInfo}>
                  <Text style={[styles.catName, { color: colors.text }]}>{cat.category}</Text>
                  <Text style={[styles.catPct, { color: colors.textSecondary }]}>{pct.toFixed(0)}%</Text>
                </View>
                <View style={[styles.catBarBg, { backgroundColor: colors.border }]}>
                  <View style={[styles.catBar, { width: `${Math.min(pct, 100)}%`, backgroundColor: colors.expense }]} />
                </View>
                <Text style={[styles.catAmount, { color: colors.textSecondary }]}>{formatCompact(cat.total)}</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Payment type */}
      {paymentTotals.length > 0 && (
        <View style={[styles.section, { marginBottom: 32 }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Tipe Pembayaran</Text>
          <View style={styles.paymentGrid}>
            {paymentTotals.map(pt => {
              const colorMap: Record<string, string> = { cash: colors.income, debit: colors.accentBlue, kredit: colors.expense, qris: colors.primary };
              const c = colorMap[pt.payment_type] ?? colors.primary;
              return (
                <View key={pt.payment_type} style={[styles.payCard, { backgroundColor: colors.card }]}>
                  <View style={[styles.payCardIcon, { backgroundColor: `${c}18` }]}>
                    <Ionicons name={pt.payment_type === 'qris' ? 'qr-code' : 'card'} size={20} color={c} />
                  </View>
                  <Text style={[styles.payCardType, { color: colors.textSecondary }]}>{pt.payment_type.toUpperCase()}</Text>
                  <Text style={[styles.payCardAmount, { color: c }]}>{formatCompact(pt.total)}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 22, fontWeight: '700' },
  exportBtns: { flexDirection: 'row', gap: 6 },
  exportBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  exportBtnText: { fontSize: 12, fontWeight: '700' },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10, borderWidth: 1.5 },
  tabLabel: { fontSize: 12, fontWeight: '700' },
  navigator: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 12, borderRadius: 14, paddingVertical: 4, paddingHorizontal: 4, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  navBtn: { padding: 10, borderRadius: 10 },
  navBtnDisabled: { opacity: 0.3 },
  navCenter: { flex: 1, alignItems: 'center' },
  navLabel: { fontSize: 14, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 12, gap: 12 },
  summaryCard: { flex: 1, borderRadius: 16, padding: 12, gap: 3 },
  summaryCardLabel: { fontSize: 11, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  summaryCardAmount: { fontSize: 16, fontWeight: '800', color: 'white' },
  balanceCard: { marginHorizontal: 20, marginTop: 10, borderRadius: 16, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  balanceLabel: { fontSize: 14, fontWeight: '600' },
  balanceValue: { fontSize: 20, fontWeight: '800' },
  section: { paddingHorizontal: 20, marginTop: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  chartCard: { borderRadius: 16, padding: 16, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  emptyState: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 14, marginTop: 12, textAlign: 'center', lineHeight: 20 },
  trendCard: { borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  trendHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  trendCategory: { fontSize: 14, fontWeight: '700' },
  trendDiffBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  trendDiff: { fontSize: 11, fontWeight: '700' },
  trendBars: { gap: 6 },
  trendBarRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trendBarLabel: { fontSize: 11, fontWeight: '600', width: 68 },
  trendBarBg: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  trendBarFill: { height: 8, borderRadius: 4 },
  trendBarVal: { fontSize: 11, fontWeight: '700', width: 56, textAlign: 'right' },
  catRow: { marginBottom: 14 },
  catInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  catName: { fontSize: 13, fontWeight: '600' },
  catPct: { fontSize: 12 },
  catBarBg: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 4 },
  catBar: { height: 8, borderRadius: 4 },
  catAmount: { fontSize: 12, textAlign: 'right' },
  paymentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  payCard: { width: (width - 64) / 2, borderRadius: 16, padding: 16, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6 },
  payCardIcon: { borderRadius: 12, padding: 10, alignSelf: 'flex-start', marginBottom: 10 },
  payCardType: { fontSize: 12, fontWeight: '800', marginBottom: 4 },
  payCardAmount: { fontSize: 16, fontWeight: '800' },
});
