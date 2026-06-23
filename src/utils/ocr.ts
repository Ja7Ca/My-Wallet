import dayjs from 'dayjs';

// Hasil pindai struk. Field bernilai null bila tidak terdeteksi.
export interface ReceiptScan {
  amount: number | null;   // nominal total (rupiah, dibulatkan ke bilangan bulat)
  date: string | null;     // format YYYY-MM-DD
  merchant: string | null; // nama toko/merchant (baris atas struk)
  rawText: string;         // teks mentah hasil OCR (untuk debug/fallback)
}

// Muat modul native secara lazy agar app tetap berjalan walau dev client
// belum di-rebuild (mis. saat dijalankan di Expo Go). Bila tidak tersedia,
// fitur pindai cukup dinonaktifkan, bukan membuat app crash.
const loadRecognizer = (): any | null => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('@react-native-ml-kit/text-recognition').default;
  } catch {
    return null;
  }
};

export const isOcrAvailable = (): boolean => loadRecognizer() != null;

// --- Parsing angka format Indonesia (titik = ribuan, koma = desimal) ---------

const toNumber = (raw: string): number => {
  let s = raw.replace(/[^\d.,]/g, '');
  if (!s) return 0;

  if (s.includes('.') && s.includes(',')) {
    // Ada keduanya → pemisah terakhir adalah desimal.
    s = s.lastIndexOf(',') > s.lastIndexOf('.')
      ? s.replace(/\./g, '').replace(',', '.')   // 1.250.000,50
      : s.replace(/,/g, '');                      // 1,250,000.50 (format lain)
  } else if (s.includes(',')) {
    const parts = s.split(',');
    // Koma diikuti tepat 3 digit → kemungkinan besar pemisah ribuan.
    s = parts[parts.length - 1].length === 3 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (s.includes('.')) {
    const parts = s.split('.');
    // Titik diikuti tepat 2 digit di akhir → desimal; selain itu ribuan.
    s = parts[parts.length - 1].length === 2
      ? parts.slice(0, -1).join('') + '.' + parts[parts.length - 1]
      : s.replace(/\./g, '');
  }

  const n = parseFloat(s);
  return isNaN(n) ? 0 : Math.round(n);
};

// Token uang: opsional "Rp", lalu angka berkelompok (12.500 / 12,500 / 12500,00).
const MONEY_TOKEN = /(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d{4,}(?:[.,]\d{1,2})?/gi;

const extractAmounts = (line: string): number[] =>
  (line.match(MONEY_TOKEN) ?? []).map(toNumber).filter(n => n > 0);

// Baris yang menandakan nominal total yang ingin kita ambil.
const TOTAL_HINT = /(grand\s*total|total\s*(belanja|bayar|tagihan|akhir|harga)?|jumlah\s*(bayar|tagihan)?|tagihan|net(t|to)?)/i;
// Baris yang harus diabaikan (kembalian, subtotal, info kartu/npwp, dll).
const TOTAL_SKIP = /(kembali|change|sub\s*total|npwp|no\.?\s|kartu|card|points?|poin)/i;

const parseAmount = (text: string): number | null => {
  const lines = text.split(/\r?\n/);
  const totals: number[] = [];

  for (const line of lines) {
    if (TOTAL_SKIP.test(line)) continue;
    if (TOTAL_HINT.test(line)) totals.push(...extractAmounts(line));
  }

  // Prioritaskan nominal dari baris "total"; ambil yang terbesar.
  if (totals.length) return Math.max(...totals);

  // Fallback: nominal uang terbesar di seluruh struk (total biasanya terbesar).
  const all = lines.filter(l => !TOTAL_SKIP.test(l)).flatMap(extractAmounts);
  return all.length ? Math.max(...all) : null;
};

// --- Parsing tanggal ---------------------------------------------------------

const parseDate = (text: string): string | null => {
  // DD/MM/YYYY, DD-MM-YY, DD.MM.YYYY
  const dmy = text.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
  if (dmy) {
    let [, d, m, y] = dmy;
    if (y.length === 2) y = `20${y}`;
    const parsed = dayjs(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, 'YYYY-M-D', true);
    if (parsed.isValid() && !parsed.isAfter(dayjs())) return parsed.format('YYYY-MM-DD');
  }
  // YYYY-MM-DD
  const ymd = text.match(/\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/);
  if (ymd) {
    const parsed = dayjs(`${ymd[1]}-${ymd[2]}-${ymd[3]}`, 'YYYY-M-D', true);
    if (parsed.isValid() && !parsed.isAfter(dayjs())) return parsed.format('YYYY-MM-DD');
  }
  return null;
};

// --- Parsing nama merchant (baris paling atas yang berupa teks) --------------

const parseMerchant = (text: string): string | null => {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    // Lewati baris kosong / yang didominasi angka (alamat, nominal, dsb).
    if (line.length < 3) continue;
    const letters = (line.match(/[a-zA-Z]/g) ?? []).length;
    if (letters < 3) continue;
    if (/^(jl\.?|jalan|telp|no\.?|npwp)/i.test(line)) continue;
    return line.replace(/\s{2,}/g, ' ').slice(0, 40);
  }
  return null;
};

// Pindai struk dari URI gambar. Mengembalikan null bila modul OCR tak tersedia.
export const scanReceipt = async (uri: string): Promise<ReceiptScan | null> => {
  const TextRecognition = loadRecognizer();
  if (!TextRecognition) return null;

  const result = await TextRecognition.recognize(uri);
  const rawText: string = result?.text ?? '';
  return {
    amount: parseAmount(rawText),
    date: parseDate(rawText),
    merchant: parseMerchant(rawText),
    rawText,
  };
};
