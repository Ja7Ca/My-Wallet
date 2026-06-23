export const COLORS = {
  primary: '#6C63FF',
  primaryDark: '#5A52D5',
  secondary: '#FF6584',
  accent: '#43E97B',
  accentBlue: '#38B2F8',
  accentOrange: '#FF9F43',
  accentYellow: '#FECA57',

  income: '#43E97B',
  expense: '#FF6584',
  utang: '#FF9F43',
  piutang: '#38B2F8',

  white: '#FFFFFF',
  background: '#F8F9FF',
  card: '#FFFFFF',
  border: '#EEF0FF',
  text: '#2D3748',
  textSecondary: '#718096',
  textLight: '#A0AEC0',

  gradientPrimary: ['#6C63FF', '#9B8FF7'] as [string, string],
  gradientIncome: ['#43E97B', '#38F9D7'] as [string, string],
  gradientExpense: ['#FF6584', '#FF9F43'] as [string, string],
  gradientDebt: ['#FF9F43', '#FECA57'] as [string, string],
  gradientReceivable: ['#38B2F8', '#6C63FF'] as [string, string],
};

export const PAYMENT_TYPES = [
  { key: 'cash', label: 'Cash', icon: 'cash', color: '#43E97B' },
  { key: 'debit', label: 'Debit', icon: 'card', color: '#38B2F8' },
  { key: 'kredit', label: 'Kredit', icon: 'card-outline', color: '#FF6584' },
  { key: 'qris', label: 'QRIS', icon: 'qr-code', color: '#6C63FF' },
] as const;

export type CategoryType = 'income' | 'expense';

export interface DefaultCategory {
  name: string;
  type: CategoryType;
  icon: string;   // nama ikon Ionicons
  color: string;
}

// Kategori bawaan — di-seed ke DB saat pertama kali (lihat seedCategories di database.ts).
export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  // Pemasukan
  { name: 'Gaji', type: 'income', icon: 'cash', color: '#43E97B' },
  { name: 'Bonus', type: 'income', icon: 'gift', color: '#FECA57' },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#38B2F8' },
  { name: 'Investasi', type: 'income', icon: 'trending-up', color: '#6C63FF' },
  { name: 'Hadiah', type: 'income', icon: 'gift-outline', color: '#FF6584' },
  { name: 'Lainnya', type: 'income', icon: 'ellipsis-horizontal', color: '#718096' },
  // Pengeluaran
  { name: 'Makanan', type: 'expense', icon: 'restaurant', color: '#FF9F43' },
  { name: 'Transport', type: 'expense', icon: 'car', color: '#38B2F8' },
  { name: 'Belanja', type: 'expense', icon: 'cart', color: '#FF6584' },
  { name: 'Tagihan', type: 'expense', icon: 'receipt', color: '#6C63FF' },
  { name: 'Hiburan', type: 'expense', icon: 'game-controller', color: '#FECA57' },
  { name: 'Kesehatan', type: 'expense', icon: 'medkit', color: '#F43F5E' },
  { name: 'Pendidikan', type: 'expense', icon: 'school', color: '#0EA5E9' },
  { name: 'Tabungan', type: 'expense', icon: 'wallet', color: '#10B981' },
  { name: 'Lainnya', type: 'expense', icon: 'ellipsis-horizontal', color: '#718096' },
];

// Pilihan ikon & warna untuk kategori custom (dipakai di AddCategoryScreen).
export const CATEGORY_ICON_OPTIONS = [
  'restaurant', 'cart', 'car', 'home', 'receipt', 'game-controller',
  'medkit', 'school', 'wallet', 'cash', 'gift', 'card',
  'airplane', 'fitness', 'cafe', 'shirt', 'paw', 'trending-up',
  'laptop', 'phone-portrait', 'bus', 'book', 'heart', 'star',
  'build', 'flash', 'wine', 'basket', 'ticket', 'ellipsis-horizontal',
];

export const CATEGORY_COLOR_OPTIONS = [
  '#6C63FF', '#FF6584', '#43E97B', '#38B2F8', '#FF9F43', '#FECA57',
  '#A78BFA', '#F43F5E', '#10B981', '#0EA5E9', '#F97316', '#718096',
];

export type RecurringInterval = 'daily' | 'weekly' | 'monthly';

// Label interval transaksi rutin — sumber tunggal dipakai di seluruh app.
export const RECURRING_INTERVAL_LABELS: Record<RecurringInterval, string> = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
};
