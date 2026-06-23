import dayjs from 'dayjs';
import { formatCurrency } from './format';
import type { Debt } from '../database/database';

export type InsightTone = 'positive' | 'warning' | 'info';

export interface Insight {
  id: string;
  icon: string;          // nama ikon Ionicons (dipetakan di komponen)
  tone: InsightTone;
  text: string;
}

interface TrendRow { category: string; current: number; previous: number }
interface BudgetRow { category: string; budget: number; spent: number }

export interface BuildInsightsInput {
  income: number;
  expense: number;
  trend: TrendRow[];
  budgets: BudgetRow[];
  debts: Debt[];
}

const DUE_SOON_DAYS = 7;
const RISE_THRESHOLD_PCT = 25;
const GOOD_SAVINGS_PCT = 20;
const MAX_INSIGHTS = 4;

/**
 * Membangun daftar insight keuangan dari data bulan berjalan.
 * Fungsi murni tanpa akses DB/UI agar mudah diuji & dirawat.
 * Urutan = prioritas (peringatan dulu); hasil dibatasi MAX_INSIGHTS.
 */
export const buildInsights = ({ income, expense, trend, budgets, debts }: BuildInsightsInput): Insight[] => {
  const insights: Insight[] = [];

  // 1. Budget terlampaui
  const over = budgets.filter(b => b.spent > b.budget);
  if (over.length > 0) {
    insights.push({
      id: 'budget-over',
      icon: 'alert-circle',
      tone: 'warning',
      text: over.length === 1
        ? `Budget ${over[0].category} sudah melewati batas.`
        : `${over.length} budget sudah melewati batas bulan ini.`,
    });
  }

  // 2. Pengeluaran melebihi pemasukan
  if (expense > income && (income > 0 || expense > 0)) {
    insights.push({
      id: 'overspend',
      icon: 'trending-down',
      tone: 'warning',
      text: 'Pengeluaran lebih besar dari pemasukan bulan ini.',
    });
  }

  // 3. Utang jatuh tempo dalam 7 hari
  const soon = debts
    .filter(d => !d.is_paid && d.type === 'utang' && d.due_date)
    .filter(d => {
      const diff = dayjs(d.due_date).diff(dayjs(), 'day');
      return diff >= 0 && diff <= DUE_SOON_DAYS;
    })
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  if (soon.length > 0) {
    insights.push({
      id: 'debt-due',
      icon: 'time',
      tone: 'warning',
      text: `Utang ke ${soon[0].person_name} jatuh tempo ${dayjs(soon[0].due_date).format('D MMM')}.`,
    });
  }

  // 4. Kategori dengan kenaikan pengeluaran signifikan
  const topRise = trend
    .filter(t => t.previous > 0 && t.current > t.previous)
    .map(t => ({ category: t.category, pct: Math.round(((t.current - t.previous) / t.previous) * 100) }))
    .filter(t => t.pct >= RISE_THRESHOLD_PCT)
    .sort((a, b) => b.pct - a.pct)[0];
  if (topRise) {
    insights.push({
      id: 'cat-rise',
      icon: 'arrow-up-circle',
      tone: 'warning',
      text: `Pengeluaran ${topRise.category} naik ${topRise.pct}% vs bulan lalu.`,
    });
  }

  // 5. Tingkat menabung sehat
  if (income > 0) {
    const rate = Math.round(((income - expense) / income) * 100);
    if (rate >= GOOD_SAVINGS_PCT) {
      insights.push({
        id: 'savings',
        icon: 'sparkles',
        tone: 'positive',
        text: `Mantap! Kamu menyisihkan ${rate}% pemasukan bulan ini.`,
      });
    }
  }

  // 6. Kategori terbesar (info) — pelengkap bila insight masih sedikit
  if (insights.length < 3) {
    const topCat = [...trend].sort((a, b) => b.current - a.current)[0];
    if (topCat && topCat.current > 0) {
      insights.push({
        id: 'top-cat',
        icon: 'pie-chart',
        tone: 'info',
        text: `${topCat.category} jadi pengeluaran terbesar (${formatCurrency(topCat.current)}).`,
      });
    }
  }

  return insights.slice(0, MAX_INSIGHTS);
};
