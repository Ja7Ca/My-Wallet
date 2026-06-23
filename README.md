# My Wallet — Expo App

Aplikasi pencatatan keuangan personal berbasis React Native + Expo dengan SQLite lokal.

## Fitur
- **Transaksi** — Pemasukan & Pengeluaran dengan kategori, tipe pembayaran (Cash/Debit/Kredit/QRIS), tanggal, dan catatan
- **Ringkasan** — Dashboard Harian / Mingguan / Bulanan / Tahunan dengan grafik bar dan breakdown kategori
- **Utang / Piutang** — Tracking utang (kamu berhutang) dan piutang (orang lain berhutang), dengan jatuh tempo dan status lunas
- **Filter** — Filter transaksi per tipe & tipe pembayaran

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Run
npx expo start

# Run on Android
npx expo start --android

# Run on iOS
npx expo start --ios
```

## Struktur

```
src/
├── constants/theme.ts        # Warna, kategori, tipe pembayaran
├── database/database.ts      # SQLite schema & queries
├── navigation/AppNavigator.tsx
├── screens/
│   ├── HomeScreen.tsx
│   ├── TransactionScreen.tsx
│   ├── AddTransactionScreen.tsx
│   ├── SummaryScreen.tsx
│   ├── DebtScreen.tsx
│   └── AddDebtScreen.tsx
└── utils/format.ts           # formatCurrency, formatCompact
```

## Tech Stack
- Expo ~52 + React Native 0.76
- expo-sqlite (local database, offline-first)
- @react-navigation/native (bottom tabs + native stack)
- react-native-chart-kit (bar chart summary)
- expo-linear-gradient (colorful UI)
- dayjs (date handling)
