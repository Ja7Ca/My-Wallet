# My Wallet — Roadmap Fitur

Dokumen ini mencatat **fitur yang sudah ada** dan **ide pengembangan ke depan**, beserta status dan catatan teknis. Tujuannya supaya rencana fitur terdokumentasi dan tidak hilang.

> Legenda status: ✅ Selesai · 🚧 Sebagian · 💡 Ide / Belum dikerjakan

---

## ✅ Fitur yang Sudah Ada

| Fitur | Catatan |
|-------|---------|
| **Transaksi** | Pemasukan & pengeluaran dengan kategori, tipe pembayaran (Cash/Debit/Kredit/QRIS), tanggal, dan catatan. CRUD lengkap. |
| **Ringkasan / Dashboard** | Tampilan Harian / Mingguan / Bulanan / Tahunan dengan grafik bar + breakdown kategori & tipe pembayaran. |
| **Utang / Piutang** | Tracking utang & piutang per orang, dengan jatuh tempo (`due_date`) dan status lunas. |
| **Budget** | Anggaran per kategori per bulan, dengan progress pengeluaran vs anggaran. |
| **Transaksi Rutin** | Template berulang (harian/mingguan/bulanan); ditanyakan saat app dibuka jika sudah jatuh tempo. |
| **Streak** | Hitungan hari beruntun mencatat transaksi. |
| **Health Score** | Skor kesehatan finansial dari rasio tabungan, kepatuhan budget, streak, & status utang. |
| **Export PDF** | Ringkasan dapat diekspor & dibagikan (`expo-print` + `expo-sharing`). |
| **Notifikasi Pengingat** | Pengingat harian pada jam yang ditentukan user. |
| **Dark Mode** | Tema terang/gelap via `ThemeContext`. |
| **Onboarding + Tutorial** | Pengenalan untuk pengguna baru, tutorial dapat diputar ulang. |

---

## 🔥 Prioritas Tinggi (gap nyata di kode sekarang)

> Item berikut adalah **gap/bug yang sudah diverifikasi di kode**, bukan sekadar ide. Ini yang paling mendesak karena memengaruhi fitur yang seolah sudah ada padahal belum berfungsi penuh.

### 0. ✅ Edit Utang/Piutang tidak berfungsi (BUG) — SUDAH DIPERBAIKI
- **Gejala:** Tombol "Edit" di `DebtScreen.tsx:174` menavigasi ke `AddDebt` dengan param `{ debt: item }`.
- **Akar masalah:** `AddDebtScreen.tsx` tidak pernah membaca `route.params.debt` dan selalu memanggil `addDebt(...)`. Fungsi `updateDebt(...)` juga belum ada di `database.ts`.
- **Akibat:** "Mengedit" utang justru membuat data baru (duplikat), bukan memperbarui yang lama.
- **Perbaikan (selesai):** Ditambahkan `updateDebt()` di `database.ts`; `AddDebtScreen` kini membaca `route.params?.debt` untuk pre-fill form, judul berubah jadi "Edit Utang/Piutang", dan `handleSave` memilih `updateDebt` vs `addDebt`. Mengikuti pola `AddTransactionScreen`/`AddBudgetScreen`.

### 0b. ✅ Pembayaran Utang Sebagian (Cicilan) — SUDAH DIPERBAIKI
- **Status awal:** `markDebtPaid(id)` hanya bersifat lunas/all-or-nothing; tidak ada pencatatan pembayaran sebagian.
- **Implementasi (selesai):**
  - Kolom `paid_amount` ditambahkan ke tabel `debts` lewat migrasi aman (`runMigrations` cek `PRAGMA table_info`, tidak menghapus data lama).
  - Fungsi DB `payDebtPartial(id, payment)` mencatat cicilan & otomatis menandai lunas saat total tertutup; `markDebtPaid` kini juga menyetel `paid_amount = amount`.
  - `DebtScreen` punya **modal pembayaran** (input nominal + tombol "Lunasi Sisa") karena `Alert.prompt` tidak tersedia di Android.
  - Kartu utang menampilkan **progress bar cicilan** + sisa; total UTANG/PIUTANG di header & HomeScreen kini memakai **sisa** (bukan nominal awal).

### 1. ✅ Backup & Restore Data — SUDAH DIPERBAIKI
- **Kenapa:** Data hanya tersimpan lokal di SQLite (`wallet.db`). Jika app di-uninstall / HP hilang, semua data hilang.
- **Implementasi (selesai):**
  - `exportAllData()` mengumpulkan semua tabel (transactions, debts, budgets, recurring_templates, settings) jadi satu objek JSON berversi.
  - `importAllData()` memulihkan dengan mode **replace** dalam satu `withExclusiveTransactionAsync` (atomik); memvalidasi header `app: 'my-wallet'` & memberi nilai default untuk field yang hilang (mis. `paid_amount`).
  - UI di **Pengaturan** (`EditProfileScreen`): tombol **Backup Data** (tulis file JSON ke cache → `Sharing.shareAsync`) dan **Pulihkan Data** (pilih file via `expo-document-picker` → konfirmasi → restore).
  - Library `expo-document-picker` ditambahkan; `expo-file-system` & `expo-sharing` sudah ada sebelumnya.
- **Catatan:** Setelah restore, tema/nama baru tampil penuh setelah app dibuka ulang (ThemeContext memuat setting saat mount).

### 2. ✅ Kunci Aplikasi (PIN / Biometric) — SUDAH DIPERBAIKI
- **Kenapa:** Data finansial sensitif tanpa proteksi akses.
- **Implementasi (selesai):**
  - PIN 6 digit di-hash **SHA-256 + salt** via `expo-crypto` (tidak disimpan plain); helper di `src/utils/lock.ts`.
  - Biometrik (sidik jari/wajah) via `expo-local-authentication`, hanya muncul bila perangkat mendukung & terdaftar.
  - `LockScreen` (overlay di `App.tsx`) + `SetPinScreen` (buat/ubah PIN, 2 langkah konfirmasi) + komponen keypad `PinPad` yang dipakai ulang.
  - **Kunci ulang otomatis** saat app kembali dari background (listener `AppState`).
  - UI di **Pengaturan**: toggle Kunci Aplikasi, toggle Biometrik, dan Ubah PIN.
  - Prompt transaksi rutin di `App.tsx` dipindah agar berjalan **setelah** app terbuka (tidak muncul di balik layar kunci).
  - `app.json` diberi plugin `expo-local-authentication` (Face ID usage string untuk build iOS).

### 3. ✅ Kelola Transaksi Rutin — SUDAH DIPERBAIKI
- **Status awal:** Pembuatan template sudah ada di `AddTransactionScreen`, namun belum ada layar untuk lihat/hapus template aktif.
- **Implementasi (selesai):**
  - Layar `RecurringScreen` menampilkan semua template aktif (tipe, kategori, nominal, interval, jatuh tempo berikutnya, catatan) + indikator "jatuh tempo" bila telat.
  - Aksi **Hentikan** memakai `deleteRecurringTemplate` (soft-delete: set `is_active = 0`), transaksi yang sudah tercatat tidak ikut terhapus.
  - Titik masuk: tombol ikon **repeat** di header `TransactionScreen`.

### 4. ✅ Pencarian & Filter Transaksi Lanjutan — SUDAH DIPERBAIKI
- **Status awal:** `TransactionScreen` sudah punya search bar (cari by kategori/catatan) + filter tipe & tipe pembayaran, tapi belum ada filter tanggal/nominal.
- **Implementasi (selesai):**
  - Panel **Filter Lanjutan** yang bisa dibuka-tutup, dengan badge jumlah filter aktif.
  - **Rentang tanggal** lewat preset: Semua / Hari ini / 7 Hari / 30 Hari / Bulan ini.
  - **Rentang nominal** (min & maks) dengan input ber-format ribuan.
  - Tombol **Reset filter lanjutan** muncul saat ada filter aktif. Semua filter digabung dengan search + tipe + pembayaran yang sudah ada.

---

## 💡 Fitur Baru Bernilai Tinggi

### 5. ✅ Multi-Wallet / Akun — SUDAH DIPERBAIKI
- **Implementasi (selesai):**
  - Tabel `accounts` (name, icon, color, initial_balance) + `transfers` (from/to/amount/notes/date). Kolom `account_id` ditambahkan ke `transactions` via migrasi aman; transaksi lama otomatis ditempel ke akun default ('Tunai').
  - `getAccountsWithBalance` menghitung **saldo berjalan** = saldo awal + pemasukan − pengeluaran + transfer masuk − transfer keluar. Transfer disimpan terpisah sehingga **tidak mengotori** ringkasan income/expense.
  - `AccountScreen` (total saldo + daftar akun + saldo per akun + tombol transfer, edit/hapus dengan proteksi akun terpakai/minimal satu), `AddAccountScreen` (nama, saldo awal, ikon, warna), `AddTransferScreen` (pilih asal→tujuan, jumlah, catatan).
  - `AddTransactionScreen`: pemilih akun (muncul bila >1 akun) + link Kelola.
  - Titik masuk: Quick Action **Akun** di Home.
  - Backup & Restore menyertakan `accounts`, `transfers`, dan `account_id`; ada re-seed akun default untuk backup lama.
- **Catatan:** Layar `Account` dijadikan modal agar konsisten saat dibuka dari modal form (menghindari bug "muncul di belakang" seperti pada Kelola Kategori).

### 6. ✅ Target / Goal Tabungan — SUDAH DIPERBAIKI
- **Implementasi (selesai):**
  - Tabel `goals` (nama, target_amount, saved_amount, target_date opsional) + fungsi `addGoal`/`updateGoal`/`getAllGoals`/`contributeGoal`/`deleteGoal` + helper `goalRemaining`.
  - `GoalScreen`: daftar target dengan **progress bar**, ringkasan terkumpul vs total, badge "Tercapai", aksi tambah tabungan (modal: input nominal / "Penuhi Target"), edit, hapus.
  - `AddGoalScreen`: buat/edit target (nama, nominal, target tanggal opsional).
  - Titik masuk: tombol **Target** di Quick Actions HomeScreen (ditata ulang jadi 2 baris).
  - Tabel `goals` ikut disertakan di **Backup & Restore** (#1) agar tidak hilang saat restore.
- **Catatan:** Tabungan dicatat manual (independen dari transaksi) untuk kesederhanaan; integrasi otomatis dengan kategori "Tabungan" bisa jadi penyempurnaan lanjutan.

### 7. ✅ Kategori Custom — SUDAH DIPERBAIKI
- **Status awal:** Kategori *hardcoded* di `theme.ts`.
- **Implementasi (selesai):**
  - Tabel `categories` (name, type, icon, color) + seeding default sekali via `seedCategories` (DEFAULT_CATEGORIES kini punya ikon & warna).
  - CRUD: `getCategories`/`addCategory`/`updateCategory`/`deleteCategory`. Hapus kategori tidak mengganggu transaksi lama (kategori disimpan sebagai string).
  - `CategoryScreen` (kelola, dikelompokkan Pemasukan/Pengeluaran) + `AddCategoryScreen` (nama, tipe, picker ikon & warna, dengan preview).
  - `AddTransactionScreen` & `AddBudgetScreen` kini memuat kategori dari DB (chip ber-ikon & warna), plus link **Kelola** cepat dari form transaksi.
  - Titik masuk: **Pengaturan → Personalisasi → Kelola Kategori**.
  - Tabel `categories` ikut **Backup & Restore**, dengan pengaman re-seed bila backup lama tak punya kategori.

### 8. ✅ Foto Struk (Receipt) — SUDAH DIPERBAIKI
- **Implementasi (selesai):**
  - Kolom `receipt_uri` ditambahkan ke `transactions` via migrasi aman; `addTransaction`/`updateTransaction` menerima `receiptUri`.
  - Util `src/utils/receipt.ts`: ambil dari **kamera** / **galeri** (`expo-image-picker`), salin ke folder permanen app (`documentDirectory/receipts/`), dan hapus file.
  - `AddTransactionScreen`: picker foto struk (preview + hapus).
  - `TransactionScreen`: thumbnail struk di kartu + **penampil layar penuh**; file struk ikut terhapus saat transaksi dihapus.
  - Plugin `expo-image-picker` ditambahkan di `app.json` (string izin kamera & galeri).
- **Catatan:** Backup menyimpan path `receipt_uri`, bukan file gambarnya — restore di perangkat lain tak membawa gambar (penyempurnaan lanjutan: sertakan gambar base64/zip).

---

## ✨ Penyempurnaan

### 9. ✅ Notifikasi Pintar — SUDAH DIPERBAIKI
- **Status awal:** Hanya pengingat harian pada jam tertentu.
- **Implementasi (selesai):**
  - Util terpusat `src/utils/notifications.ts` (handler, izin, pengingat harian berbasis identifier, sinkronisasi reminder utang).
  - **Pengingat jatuh tempo utang/piutang**: dijadwalkan otomatis pada tanggal `due_date` (jam 9 pagi) via trigger DATE; disinkronkan saat app dibuka & saat data utang berubah (`DebtScreen`). Toggle di Pengaturan.
  - **Peringatan budget terlampaui**: alert langsung saat menyimpan pengeluaran yang membuat budget kategori jebol (`checkBudgetOverrun` di AddTransactionScreen).
  - Pengingat harian kini pakai `cancelScheduledNotificationAsync(id)` (bukan cancel-all) agar tidak menghapus reminder utang.

### 10. ✅ Insight Otomatis — SUDAH DIPERBAIKI
- **Implementasi (selesai):**
  - Fungsi murni `buildInsights()` di `src/utils/insights.ts` (tanpa akses DB/UI → mudah diuji & dirawat), menghasilkan insight terurut prioritas, maks 4.
  - Aturan: budget terlampaui, pengeluaran > pemasukan, utang jatuh tempo ≤ 7 hari, kategori naik ≥ 25% vs bulan lalu (pakai `getMonthlyTrend`), tingkat menabung ≥ 20%, dan kategori terbesar (pelengkap).
  - Section **Insight** di HomeScreen dengan ikon berwarna sesuai nada (positif/peringatan/info).

---

### 11. ✅ OCR Struk (Auto-isi dari Foto) — SUDAH DIPERBAIKI
- **Kenapa:** Mengurangi friksi input — user cukup foto struk, app mengisi otomatis.
- **Implementasi (selesai):**
  - OCR **on-device** via `@react-native-ml-kit/text-recognition` (offline, tanpa kirim data ke server → aman privasi).
  - Util `src/utils/ocr.ts`: `scanReceipt(uri)` menjalankan text recognition lalu parsing khusus struk Indonesia — **nominal** (cari baris "TOTAL/GRAND TOTAL/JUMLAH BAYAR", abaikan "kembali/subtotal", format ribuan titik & desimal koma), **tanggal** (DD/MM/YYYY, dll.), dan **merchant** (baris teks paling atas).
  - `AddTransactionScreen`: setelah ambil foto (kamera/galeri) struk **otomatis dipindai** → muncul konfirmasi "Gunakan data ini?" yang mengisi jumlah, tanggal, dan catatan. Ada tombol **Pindai ulang** + overlay loading.
  - Modul dimuat **lazy** (`require` dalam try/catch) → bila dev client belum di-rebuild / jalan di Expo Go, fitur dinonaktifkan diam-diam tanpa crash (`isOcrAvailable()`).
- **Catatan build:** modul native — perlu **EAS dev build / prebuild** (autolinking), tidak berfungsi di Expo Go. Tidak butuh config plugin tambahan.

---

## Saran Urutan Pengerjaan

1. **Backup & Restore** (#1) + **Kunci Aplikasi** (#2) — menutup risiko terbesar app keuangan, dependency sebagian sudah ada.
2. **Kelola Transaksi Rutin** (#3) + **Pencarian** (#4) — melengkapi fitur yang sudah setengah jalan.
3. **Multi-Wallet** (#5) / **Goal Tabungan** (#6) — peningkatan nilai produk yang besar.
4. Sisanya (#7–#10) sebagai penyempurnaan bertahap.
