import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';

const RECEIPT_DIR = `${(FileSystem as any).documentDirectory}receipts/`;

const ensureDir = async () => {
  const info = await (FileSystem as any).getInfoAsync(RECEIPT_DIR);
  if (!info.exists) {
    await (FileSystem as any).makeDirectoryAsync(RECEIPT_DIR, { intermediates: true });
  }
};

// Salin gambar terpilih ke folder permanen app agar tidak hilang dari cache.
const persist = async (uri: string): Promise<string> => {
  await ensureDir();
  const dest = `${RECEIPT_DIR}receipt-${Date.now()}.jpg`;
  await (FileSystem as any).copyAsync({ from: uri, to: dest });
  return dest;
};

export const pickReceiptFromLibrary = async (): Promise<string | null> => {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.5,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  return persist(res.assets[0].uri);
};

export const captureReceipt = async (): Promise<string | null> => {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchCameraAsync({ quality: 0.5 });
  if (res.canceled || !res.assets?.[0]) return null;
  return persist(res.assets[0].uri);
};

// Hapus file struk (abaikan bila gagal/sudah tidak ada).
export const deleteReceipt = async (uri?: string | null) => {
  if (!uri || !uri.startsWith(RECEIPT_DIR)) return;
  await (FileSystem as any).deleteAsync(uri, { idempotent: true }).catch(() => {});
};
