import * as SQLite from 'expo-sqlite';
import dayjs from 'dayjs';
import { DEFAULT_CATEGORIES } from '../constants/theme';

let db: SQLite.SQLiteDatabase | null = null;

const getDb = async () => {
  if (!db) {
    db = await SQLite.openDatabaseAsync('wallet.db');
  }
  return db;
};

export const initDatabase = async () => {
  const database = await getDb();
  await database.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      payment_type TEXT NOT NULL CHECK(payment_type IN ('cash', 'debit', 'kredit', 'qris')),
      notes TEXT,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS debts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('utang', 'piutang')),
      person_name TEXT NOT NULL,
      amount REAL NOT NULL,
      notes TEXT,
      due_date TEXT,
      is_paid INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      month TEXT NOT NULL,
      UNIQUE(category, month)
    );

    CREATE TABLE IF NOT EXISTS recurring_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      payment_type TEXT NOT NULL,
      notes TEXT,
      interval TEXT NOT NULL CHECK(interval IN ('daily', 'weekly', 'monthly')),
      next_due TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      target_amount REAL NOT NULL,
      saved_amount REAL NOT NULL DEFAULT 0,
      target_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      initial_balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_account_id INTEGER NOT NULL,
      to_account_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      notes TEXT,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  await runMigrations(database);
  await seedCategories(database);
  await seedAccounts(database);
};

// ─── Migrations ──────────────────────────────────────────────────
// Tambahkan kolom baru pada DB yang sudah ada tanpa kehilangan data.
const runMigrations = async (database: SQLite.SQLiteDatabase) => {
  const debtCols = await database.getAllAsync<{ name: string }>(`PRAGMA table_info(debts)`);
  if (!debtCols.some(c => c.name === 'paid_amount')) {
    await database.execAsync(`ALTER TABLE debts ADD COLUMN paid_amount REAL NOT NULL DEFAULT 0`);
  }
  const txCols = await database.getAllAsync<{ name: string }>(`PRAGMA table_info(transactions)`);
  if (!txCols.some(c => c.name === 'receipt_uri')) {
    await database.execAsync(`ALTER TABLE transactions ADD COLUMN receipt_uri TEXT`);
  }
  if (!txCols.some(c => c.name === 'account_id')) {
    await database.execAsync(`ALTER TABLE transactions ADD COLUMN account_id INTEGER`);
  }
};

// Isi kategori bawaan hanya bila tabel masih kosong (sekali saja).
const seedCategories = async (database: SQLite.SQLiteDatabase) => {
  const row = await database.getFirstAsync<{ count: number }>(`SELECT COUNT(*) as count FROM categories`);
  if ((row?.count ?? 0) > 0) return;
  for (const c of DEFAULT_CATEGORIES) {
    await database.runAsync(
      `INSERT INTO categories (name, type, icon, color) VALUES (?, ?, ?, ?)`,
      [c.name, c.type, c.icon, c.color],
    );
  }
};

// Pastikan ada minimal satu akun ('Tunai'), lalu tempelkan transaksi lama ke akun default.
const seedAccounts = async (database: SQLite.SQLiteDatabase) => {
  const row = await database.getFirstAsync<{ count: number }>(`SELECT COUNT(*) as count FROM accounts`);
  if ((row?.count ?? 0) === 0) {
    await database.runAsync(
      `INSERT INTO accounts (name, icon, color, initial_balance) VALUES (?, ?, ?, ?)`,
      ['Tunai', 'cash', '#43E97B', 0],
    );
  }
  // Transaksi tanpa akun → arahkan ke akun pertama.
  await database.runAsync(
    `UPDATE transactions SET account_id = (SELECT id FROM accounts ORDER BY id LIMIT 1)
     WHERE account_id IS NULL`,
  );
};

// ─── Settings Helper ─────────────────────────────────────────────
// Let's add async helper for settings
export const getSetting = async (key: string): Promise<string | null> => {
  const database = await getDb();
  const row = await database.getFirstAsync<{ value: string }>(
    `SELECT value FROM settings WHERE key = ?`,
    [key]
  );
  return row ? row.value : null;
};

export const setSetting = async (key: string, value: string) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value]
  );
};

// ─── Transactions ────────────────────────────────────────────────
// ─── Streak ──────────────────────────────────────────────────────
export const updateStreak = async () => {
  const today = dayjs().format('YYYY-MM-DD');
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
  const lastDate = await getSetting('last_input_date');
  if (lastDate === today) return; // already updated today
  const prevStreak = parseInt((await getSetting('streak_count')) ?? '0', 10);
  const newStreak = lastDate === yesterday ? prevStreak + 1 : 1;
  await setSetting('last_input_date', today);
  await setSetting('streak_count', String(newStreak));
};

export const getStreak = async (): Promise<number> => {
  const today = dayjs().format('YYYY-MM-DD');
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
  const lastDate = await getSetting('last_input_date');
  if (lastDate !== today && lastDate !== yesterday) return 0; // streak broken
  return parseInt((await getSetting('streak_count')) ?? '0', 10);
};

export const addTransaction = async (
  type: 'income' | 'expense',
  amount: number,
  category: string,
  paymentType: 'cash' | 'debit' | 'kredit' | 'qris',
  notes: string,
  date: string,
  receiptUri: string | null = null,
  accountId: number | null = null,
) => {
  const database = await getDb();
  const result = await database.runAsync(
    `INSERT INTO transactions (type, amount, category, payment_type, notes, date, receipt_uri, account_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, (SELECT id FROM accounts ORDER BY id LIMIT 1)))`,
    [type, amount, category, paymentType, notes, date, receiptUri, accountId],
  );
  // Update streak only when adding today's transaction
  if (date === dayjs().format('YYYY-MM-DD')) await updateStreak();
  return result;
};

export const getAllTransactions = async () => {
  const database = await getDb();
  return await database.getAllAsync<Transaction>(
    `SELECT * FROM transactions ORDER BY date DESC, created_at DESC`,
  );
};

export const getTransactionsByDateRange = async (startDate: string, endDate: string) => {
  const database = await getDb();
  return await database.getAllAsync<Transaction>(
    `SELECT * FROM transactions WHERE date BETWEEN ? AND ? ORDER BY date DESC`,
    [startDate, endDate],
  );
};

export const deleteTransaction = async (id: number) => {
  const database = await getDb();
  return await database.runAsync(`DELETE FROM transactions WHERE id = ?`, [id]);
};

export const updateTransaction = async (
  id: number,
  type: 'income' | 'expense',
  amount: number,
  category: string,
  paymentType: 'cash' | 'debit' | 'kredit' | 'qris',
  notes: string,
  date: string,
  receiptUri: string | null = null,
  accountId: number | null = null,
) => {
  const database = await getDb();
  return await database.runAsync(
    `UPDATE transactions SET type=?, amount=?, category=?, payment_type=?, notes=?, date=?, receipt_uri=?,
       account_id = COALESCE(?, account_id) WHERE id=?`,
    [type, amount, category, paymentType, notes, date, receiptUri, accountId, id],
  );
};

// ─── Summary Queries ─────────────────────────────────────────────
export const getSummaryByPeriod = async (startDate: string, endDate: string) => {
  const database = await getDb();
  return await database.getAllAsync<{ type: string; total: number }>(
    `SELECT type, SUM(amount) as total FROM transactions
     WHERE date BETWEEN ? AND ?
     GROUP BY type`,
    [startDate, endDate],
  );
};

export const getDailyTotals = async (startDate: string, endDate: string) => {
  const database = await getDb();
  return await database.getAllAsync<{ date: string; type: string; total: number }>(
    `SELECT date, type, SUM(amount) as total FROM transactions
     WHERE date BETWEEN ? AND ?
     GROUP BY date, type
     ORDER BY date ASC`,
    [startDate, endDate],
  );
};

export const getCategoryTotals = async (startDate: string, endDate: string, type: 'income' | 'expense') => {
  const database = await getDb();
  return await database.getAllAsync<{ category: string; total: number }>(
    `SELECT category, SUM(amount) as total FROM transactions
     WHERE date BETWEEN ? AND ? AND type = ?
     GROUP BY category
     ORDER BY total DESC`,
    [startDate, endDate, type],
  );
};

export const getPaymentTypeTotals = async (startDate: string, endDate: string) => {
  const database = await getDb();
  return await database.getAllAsync<{ payment_type: string; total: number }>(
    `SELECT payment_type, SUM(amount) as total FROM transactions
     WHERE date BETWEEN ? AND ?
     GROUP BY payment_type`,
    [startDate, endDate],
  );
};

export const getMonthlyTrend = async (
  curStart: string,
  curEnd: string,
  prevStart: string,
  prevEnd: string,
) => {
  const database = await getDb();
  const currentRows = await database.getAllAsync<{ category: string; total: number }>(
    `SELECT category, SUM(amount) as total FROM transactions
     WHERE date BETWEEN ? AND ? AND type = 'expense'
     GROUP BY category`,
    [curStart, curEnd]
  );
  const previousRows = await database.getAllAsync<{ category: string; total: number }>(
    `SELECT category, SUM(amount) as total FROM transactions
     WHERE date BETWEEN ? AND ? AND type = 'expense'
     GROUP BY category`,
    [prevStart, prevEnd]
  );

  const prevMap = new Map(previousRows.map(r => [r.category, r.total]));
  const curMap = new Map(currentRows.map(r => [r.category, r.total]));
  const categories = new Set([...curMap.keys(), ...prevMap.keys()]);

  return Array.from(categories).map(cat => ({
    category: cat,
    current: curMap.get(cat) ?? 0,
    previous: prevMap.get(cat) ?? 0,
  }));
};

// ─── Debts ───────────────────────────────────────────────────────
export const addDebt = async (
  type: 'utang' | 'piutang',
  personName: string,
  amount: number,
  notes: string,
  dueDate: string,
) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO debts (type, person_name, amount, notes, due_date) VALUES (?, ?, ?, ?, ?)`,
    [type, personName, amount, notes, dueDate],
  );
};

export const updateDebt = async (
  id: number,
  type: 'utang' | 'piutang',
  personName: string,
  amount: number,
  notes: string,
  dueDate: string,
) => {
  const database = await getDb();
  return await database.runAsync(
    `UPDATE debts SET type=?, person_name=?, amount=?, notes=?, due_date=? WHERE id=?`,
    [type, personName, amount, notes, dueDate, id],
  );
};

export const getAllDebts = async () => {
  const database = await getDb();
  return await database.getAllAsync<Debt>(
    `SELECT * FROM debts ORDER BY is_paid ASC, created_at DESC`,
  );
};

export const markDebtPaid = async (id: number) => {
  const database = await getDb();
  // Lunas penuh: samakan paid_amount dengan total agar sisa = 0.
  return await database.runAsync(
    `UPDATE debts SET is_paid = 1, paid_amount = amount WHERE id = ?`,
    [id],
  );
};

// Catat pembayaran sebagian (cicilan). Otomatis tandai lunas jika sudah menutup total.
export const payDebtPartial = async (id: number, payment: number) => {
  const database = await getDb();
  const debt = await database.getFirstAsync<{ amount: number; paid_amount: number }>(
    `SELECT amount, paid_amount FROM debts WHERE id = ?`,
    [id],
  );
  if (!debt) return;
  const newPaid = Math.min(debt.amount, (debt.paid_amount ?? 0) + payment);
  const isPaid = newPaid >= debt.amount ? 1 : 0;
  return await database.runAsync(
    `UPDATE debts SET paid_amount = ?, is_paid = ? WHERE id = ?`,
    [newPaid, isPaid, id],
  );
};

export const deleteDebt = async (id: number) => {
  const database = await getDb();
  return await database.runAsync(`DELETE FROM debts WHERE id = ?`, [id]);
};

// ─── Budgets ───────────────────────────────────────────────────────
export const setBudget = async (category: string, amount: number, month: string) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO budgets (category, amount, month) VALUES (?, ?, ?)
     ON CONFLICT(category, month) DO UPDATE SET amount = excluded.amount`,
    [category, amount, month]
  );
};

export const deleteBudget = async (id: number) => {
  const database = await getDb();
  return await database.runAsync(`DELETE FROM budgets WHERE id = ?`, [id]);
};

export const getBudgetProgress = async (monthStr: string) => {
  const database = await getDb();
  const budgets = await database.getAllAsync<{ id: number; category: string; amount: number; month: string }>(
    `SELECT * FROM budgets WHERE month = ? OR month = 'all'`,
    [monthStr]
  );

  const start = dayjs(monthStr + '-01').startOf('month').format('YYYY-MM-DD');
  const end = dayjs(monthStr + '-01').endOf('month').format('YYYY-MM-DD');

  const expenses = await database.getAllAsync<{ category: string; total: number }>(
    `SELECT category, SUM(amount) as total FROM transactions
     WHERE type = 'expense' AND date BETWEEN ? AND ?
     GROUP BY category`,
    [start, end]
  );

  const expMap = new Map(expenses.map(e => [e.category, e.total]));

  return budgets.map(b => ({
    id: b.id,
    category: b.category,
    budget: b.amount,
    month: b.month,
    spent: expMap.get(b.category) ?? 0,
  }));
};

// ─── Recurring Templates ─────────────────────────────────────────
export const addRecurringTemplate = async (
  type: 'income' | 'expense',
  amount: number,
  category: string,
  paymentType: string,
  notes: string,
  interval: 'daily' | 'weekly' | 'monthly',
  nextDue: string,
) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO recurring_templates (type, amount, category, payment_type, notes, interval, next_due)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [type, amount, category, paymentType, notes, interval, nextDue],
  );
};

export const getDueRecurringTemplates = async () => {
  const today = dayjs().format('YYYY-MM-DD');
  const database = await getDb();
  return await database.getAllAsync<RecurringTemplate>(
    `SELECT * FROM recurring_templates WHERE next_due <= ? AND is_active = 1`,
    [today],
  );
};

export const advanceRecurringTemplate = async (id: number, interval: 'daily' | 'weekly' | 'monthly') => {
  const today = dayjs();
  const nextDue = interval === 'daily'
    ? today.add(1, 'day')
    : interval === 'weekly'
    ? today.add(1, 'week')
    : today.add(1, 'month');
  const database = await getDb();
  return await database.runAsync(
    `UPDATE recurring_templates SET next_due = ? WHERE id = ?`,
    [nextDue.format('YYYY-MM-DD'), id],
  );
};

export const getAllRecurringTemplates = async () => {
  const database = await getDb();
  return await database.getAllAsync<RecurringTemplate>(
    `SELECT * FROM recurring_templates WHERE is_active = 1 ORDER BY created_at DESC`,
  );
};

export const deleteRecurringTemplate = async (id: number) => {
  const database = await getDb();
  return await database.runAsync(`UPDATE recurring_templates SET is_active = 0 WHERE id = ?`, [id]);
};

// ─── Accounts (Dompet) & Transfer ────────────────────────────────
export const getAccounts = async () => {
  const database = await getDb();
  return await database.getAllAsync<Account>(`SELECT * FROM accounts ORDER BY id ASC`);
};

// Akun beserta saldo berjalan = saldo awal + pemasukan - pengeluaran + transfer masuk - transfer keluar.
export const getAccountsWithBalance = async (): Promise<AccountWithBalance[]> => {
  const database = await getDb();
  const accounts = await database.getAllAsync<Account>(`SELECT * FROM accounts ORDER BY id ASC`);
  const txAgg = await database.getAllAsync<{ account_id: number; type: string; total: number }>(
    `SELECT account_id, type, SUM(amount) total FROM transactions
     WHERE account_id IS NOT NULL GROUP BY account_id, type`,
  );
  const trOut = await database.getAllAsync<{ from_account_id: number; total: number }>(
    `SELECT from_account_id, SUM(amount) total FROM transfers GROUP BY from_account_id`,
  );
  const trIn = await database.getAllAsync<{ to_account_id: number; total: number }>(
    `SELECT to_account_id, SUM(amount) total FROM transfers GROUP BY to_account_id`,
  );

  return accounts.map(a => {
    const inc = txAgg.find(t => t.account_id === a.id && t.type === 'income')?.total ?? 0;
    const exp = txAgg.find(t => t.account_id === a.id && t.type === 'expense')?.total ?? 0;
    const out = trOut.find(t => t.from_account_id === a.id)?.total ?? 0;
    const tin = trIn.find(t => t.to_account_id === a.id)?.total ?? 0;
    return { ...a, balance: a.initial_balance + inc - exp + tin - out };
  });
};

export const addAccount = async (name: string, icon: string, color: string, initialBalance: number) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO accounts (name, icon, color, initial_balance) VALUES (?, ?, ?, ?)`,
    [name, icon, color, initialBalance],
  );
};

export const updateAccount = async (id: number, name: string, icon: string, color: string, initialBalance: number) => {
  const database = await getDb();
  return await database.runAsync(
    `UPDATE accounts SET name=?, icon=?, color=?, initial_balance=? WHERE id=?`,
    [name, icon, color, initialBalance, id],
  );
};

// Akun dianggap "terpakai" bila punya transaksi atau transfer terkait.
export const isAccountInUse = async (id: number): Promise<boolean> => {
  const database = await getDb();
  const row = await database.getFirstAsync<{ count: number }>(
    `SELECT
       (SELECT COUNT(*) FROM transactions WHERE account_id = ?) +
       (SELECT COUNT(*) FROM transfers WHERE from_account_id = ? OR to_account_id = ?) AS count`,
    [id, id, id],
  );
  return (row?.count ?? 0) > 0;
};

export const deleteAccount = async (id: number) => {
  const database = await getDb();
  return await database.runAsync(`DELETE FROM accounts WHERE id = ?`, [id]);
};

export const addTransfer = async (
  fromAccountId: number, toAccountId: number, amount: number, notes: string, date: string,
) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO transfers (from_account_id, to_account_id, amount, notes, date) VALUES (?, ?, ?, ?, ?)`,
    [fromAccountId, toAccountId, amount, notes, date],
  );
};

// ─── Categories ──────────────────────────────────────────────────
export const getCategories = async (type?: 'income' | 'expense') => {
  const database = await getDb();
  if (type) {
    return await database.getAllAsync<Category>(
      `SELECT * FROM categories WHERE type = ? ORDER BY id ASC`,
      [type],
    );
  }
  return await database.getAllAsync<Category>(`SELECT * FROM categories ORDER BY type ASC, id ASC`);
};

export const addCategory = async (name: string, type: 'income' | 'expense', icon: string, color: string) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO categories (name, type, icon, color) VALUES (?, ?, ?, ?)`,
    [name, type, icon, color],
  );
};

export const updateCategory = async (id: number, name: string, icon: string, color: string) => {
  const database = await getDb();
  return await database.runAsync(
    `UPDATE categories SET name=?, icon=?, color=? WHERE id=?`,
    [name, icon, color, id],
  );
};

export const deleteCategory = async (id: number) => {
  const database = await getDb();
  return await database.runAsync(`DELETE FROM categories WHERE id = ?`, [id]);
};

// ─── Goals (Target Tabungan) ─────────────────────────────────────
export const addGoal = async (name: string, targetAmount: number, targetDate: string) => {
  const database = await getDb();
  return await database.runAsync(
    `INSERT INTO goals (name, target_amount, target_date) VALUES (?, ?, ?)`,
    [name, targetAmount, targetDate || null],
  );
};

export const updateGoal = async (id: number, name: string, targetAmount: number, targetDate: string) => {
  const database = await getDb();
  return await database.runAsync(
    `UPDATE goals SET name=?, target_amount=?, target_date=? WHERE id=?`,
    [name, targetAmount, targetDate || null, id],
  );
};

export const getAllGoals = async () => {
  const database = await getDb();
  return await database.getAllAsync<Goal>(`SELECT * FROM goals ORDER BY created_at DESC`);
};

// Menambah/menarik tabungan ke sebuah target; saldo tersimpan tidak pernah negatif.
export const contributeGoal = async (id: number, amount: number) => {
  const database = await getDb();
  const goal = await database.getFirstAsync<{ saved_amount: number }>(
    `SELECT saved_amount FROM goals WHERE id = ?`,
    [id],
  );
  if (!goal) return;
  const newSaved = Math.max(0, (goal.saved_amount ?? 0) + amount);
  return await database.runAsync(`UPDATE goals SET saved_amount = ? WHERE id = ?`, [newSaved, id]);
};

export const deleteGoal = async (id: number) => {
  const database = await getDb();
  return await database.runAsync(`DELETE FROM goals WHERE id = ?`, [id]);
};

/** Sisa nominal menuju target (tidak pernah negatif). */
export const goalRemaining = (g: Pick<Goal, 'target_amount' | 'saved_amount'>): number =>
  Math.max(0, g.target_amount - (g.saved_amount ?? 0));

// ─── Health Score ────────────────────────────────────────────────
export const getHealthScoreData = async (monthStart: string, monthEnd: string) => {
  const database = await getDb();
  const summary = await database.getAllAsync<{ type: string; total: number }>(
    `SELECT type, SUM(amount) as total FROM transactions WHERE date BETWEEN ? AND ? GROUP BY type`,
    [monthStart, monthEnd],
  );
  const income = summary.find(s => s.type === 'income')?.total ?? 0;
  const expense = summary.find(s => s.type === 'expense')?.total ?? 0;
  const activeDebts = await database.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM debts WHERE is_paid = 0`,
  );
  return { income, expense, activeDebtCount: activeDebts?.count ?? 0 };
};

// ─── Backup & Restore ────────────────────────────────────────────
export interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  data: {
    transactions: any[];
    debts: any[];
    budgets: any[];
    recurring_templates: any[];
    goals: any[];
    categories: any[];
    accounts: any[];
    transfers: any[];
    settings: any[];
  };
}

export const exportAllData = async (): Promise<BackupFile> => {
  const database = await getDb();
  const [transactions, debts, budgets, recurring_templates, goals, categories, accounts, transfers, settings] = await Promise.all([
    database.getAllAsync(`SELECT * FROM transactions`),
    database.getAllAsync(`SELECT * FROM debts`),
    database.getAllAsync(`SELECT * FROM budgets`),
    database.getAllAsync(`SELECT * FROM recurring_templates`),
    database.getAllAsync(`SELECT * FROM goals`),
    database.getAllAsync(`SELECT * FROM categories`),
    database.getAllAsync(`SELECT * FROM accounts`),
    database.getAllAsync(`SELECT * FROM transfers`),
    database.getAllAsync(`SELECT * FROM settings`),
  ]);
  return {
    app: 'my-wallet',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: { transactions, debts, budgets, recurring_templates, goals, categories, accounts, transfers, settings },
  };
};

export interface ImportResult {
  transactions: number;
  debts: number;
  budgets: number;
  recurring_templates: number;
  goals: number;
  categories: number;
  accounts: number;
}

// Restore "replace": kosongkan tabel lalu isi dari backup, dalam satu transaksi.
export const importAllData = async (backup: BackupFile): Promise<ImportResult> => {
  if (backup?.app !== 'my-wallet' || !backup?.data || !Array.isArray(backup.data.transactions)) {
    throw new Error('Format file backup tidak valid');
  }
  const d = backup.data;
  const database = await getDb();

  await database.withExclusiveTransactionAsync(async (txn) => {
    await txn.execAsync(`
      DELETE FROM transactions;
      DELETE FROM debts;
      DELETE FROM budgets;
      DELETE FROM recurring_templates;
      DELETE FROM goals;
      DELETE FROM categories;
      DELETE FROM accounts;
      DELETE FROM transfers;
      DELETE FROM settings;
    `);

    for (const a of d.accounts ?? []) {
      await txn.runAsync(
        `INSERT INTO accounts (id, name, icon, color, initial_balance, created_at)
         VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`,
        [a.id, a.name, a.icon, a.color, a.initial_balance ?? 0, a.created_at ?? null],
      );
    }
    for (const tr of d.transfers ?? []) {
      await txn.runAsync(
        `INSERT INTO transfers (id, from_account_id, to_account_id, amount, notes, date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`,
        [tr.id, tr.from_account_id, tr.to_account_id, tr.amount, tr.notes ?? '', tr.date, tr.created_at ?? null],
      );
    }
    for (const t of d.transactions ?? []) {
      await txn.runAsync(
        `INSERT INTO transactions (id, type, amount, category, payment_type, notes, date, receipt_uri, account_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`,
        [t.id, t.type, t.amount, t.category, t.payment_type, t.notes ?? '', t.date, t.receipt_uri ?? null, t.account_id ?? null, t.created_at ?? null],
      );
    }
    for (const x of d.debts ?? []) {
      await txn.runAsync(
        `INSERT INTO debts (id, type, person_name, amount, paid_amount, notes, due_date, is_paid, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`,
        [x.id, x.type, x.person_name, x.amount, x.paid_amount ?? 0, x.notes ?? '', x.due_date ?? null, x.is_paid ?? 0, x.created_at ?? null],
      );
    }
    for (const b of d.budgets ?? []) {
      await txn.runAsync(
        `INSERT INTO budgets (id, category, amount, month) VALUES (?, ?, ?, ?)`,
        [b.id, b.category, b.amount, b.month],
      );
    }
    for (const r of d.recurring_templates ?? []) {
      await txn.runAsync(
        `INSERT INTO recurring_templates (id, type, amount, category, payment_type, notes, interval, next_due, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`,
        [r.id, r.type, r.amount, r.category, r.payment_type, r.notes ?? '', r.interval, r.next_due, r.is_active ?? 1, r.created_at ?? null],
      );
    }
    for (const g of d.goals ?? []) {
      await txn.runAsync(
        `INSERT INTO goals (id, name, target_amount, saved_amount, target_date, created_at)
         VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`,
        [g.id, g.name, g.target_amount, g.saved_amount ?? 0, g.target_date ?? null, g.created_at ?? null],
      );
    }
    for (const c of d.categories ?? []) {
      await txn.runAsync(
        `INSERT INTO categories (id, name, type, icon, color, created_at)
         VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`,
        [c.id, c.name, c.type, c.icon, c.color, c.created_at ?? null],
      );
    }
    for (const s of d.settings ?? []) {
      await txn.runAsync(
        `INSERT INTO settings (key, value) VALUES (?, ?)`,
        [s.key, s.value],
      );
    }
  });

  // Backup lama mungkin tak punya kategori/akun — pulihkan default bila kosong,
  // sekaligus tempelkan transaksi tanpa akun ke akun default.
  await seedCategories(database);
  await seedAccounts(database);

  return {
    transactions: (d.transactions ?? []).length,
    debts: (d.debts ?? []).length,
    budgets: (d.budgets ?? []).length,
    recurring_templates: (d.recurring_templates ?? []).length,
    goals: (d.goals ?? []).length,
    categories: (d.categories ?? []).length,
    accounts: (d.accounts ?? []).length,
  };
};

// ─── Types ───────────────────────────────────────────────────────
export interface Transaction {
  id: number;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  payment_type: 'cash' | 'debit' | 'kredit' | 'qris';
  notes: string;
  date: string;
  receipt_uri: string | null;
  account_id: number | null;
  created_at: string;
}

export interface Account {
  id: number;
  name: string;
  icon: string;
  color: string;
  initial_balance: number;
  created_at: string;
}

export interface AccountWithBalance extends Account {
  balance: number;
}

export interface Transfer {
  id: number;
  from_account_id: number;
  to_account_id: number;
  amount: number;
  notes: string;
  date: string;
  created_at: string;
}

export interface Debt {
  id: number;
  type: 'utang' | 'piutang';
  person_name: string;
  amount: number;
  paid_amount: number;
  notes: string;
  due_date: string;
  is_paid: number;
  created_at: string;
}

/** Sisa utang/piutang yang belum dibayar (tidak pernah negatif). */
export const debtRemaining = (d: Pick<Debt, 'amount' | 'paid_amount'>): number =>
  Math.max(0, d.amount - (d.paid_amount ?? 0));

export interface RecurringTemplate {
  id: number;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  payment_type: string;
  notes: string;
  interval: 'daily' | 'weekly' | 'monthly';
  next_due: string;
  is_active: number;
  created_at: string;
}

export interface Goal {
  id: number;
  name: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  created_at: string;
}
