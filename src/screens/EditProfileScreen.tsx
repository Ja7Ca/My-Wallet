import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, Keyboard, Pressable, Switch, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

import { useTheme, THEMES, THEME_META, ThemeName } from '../context/ThemeContext';
import { getSetting, setSetting, exportAllData, importAllData, getAllDebts } from '../database/database';
import {
  isLockEnabled, isBiometricEnabled, isBiometricAvailable, disableLock, setBiometricEnabled,
} from '../utils/lock';
import {
  ensureNotificationPermission, scheduleDailyReminder, cancelDailyReminder, syncDebtReminders,
} from '../utils/notifications';
import { RootStackParamList } from '../navigation/AppNavigator';

export default function EditProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors, theme, setTheme } = useTheme();

  const [name, setName] = useState('');
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifHour, setNotifHour] = useState(20);
  const [notifMinute, setNotifMinute] = useState(0);
  const [debtReminder, setDebtReminder] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);

  const loadLockState = async () => {
    setLockEnabled(await isLockEnabled());
    setBioEnabled(await isBiometricEnabled());
    setBioAvailable(await isBiometricAvailable());
  };

  useEffect(() => {
    async function loadSettings() {
      const saved = await getSetting('username');
      if (saved) setName(saved);
      const ne = await getSetting('notif_enabled');
      if (ne === '1') setNotifEnabled(true);
      const nh = await getSetting('notif_hour');
      if (nh) setNotifHour(Number(nh));
      const nm = await getSetting('notif_minute');
      if (nm) setNotifMinute(Number(nm));
      setDebtReminder((await getSetting('debt_reminder_enabled')) === '1');
      await loadLockState();
    }
    loadSettings();
    // Refresh status kunci tiap kembali ke layar (mis. setelah set PIN).
    const unsub = navigation.addListener('focus', loadLockState);
    return unsub;
  }, [navigation]);

  const handleSaveName = async () => {
    const trimmed = name.trim();
    if (!trimmed) { Alert.alert('Nama kosong', 'Masukkan nama yang valid'); return; }
    await setSetting('username', trimmed);
    navigation.goBack();
  };

  const handleToggleNotif = async (val: boolean) => {
    if (val) {
      if (!(await ensureNotificationPermission())) {
        Alert.alert('Izin ditolak', 'Aktifkan izin notifikasi di pengaturan HP kamu');
        return;
      }
      await scheduleDailyReminder(notifHour, notifMinute);
      setNotifEnabled(true);
      await setSetting('notif_enabled', '1');
      Alert.alert('Aktif ✓', `Pengingat harian diset pukul ${String(notifHour).padStart(2, '0')}:${String(notifMinute).padStart(2, '0')}`);
    } else {
      await cancelDailyReminder();
      setNotifEnabled(false);
      await setSetting('notif_enabled', '0');
    }
  };

  const adjustHour = async (delta: number) => {
    const h = (notifHour + delta + 24) % 24;
    setNotifHour(h);
    await setSetting('notif_hour', String(h));
    if (notifEnabled) scheduleDailyReminder(h, notifMinute);
  };

  const adjustMinute = async (delta: number) => {
    const m = (notifMinute + delta + 60) % 60;
    setNotifMinute(m);
    await setSetting('notif_minute', String(m));
    if (notifEnabled) scheduleDailyReminder(notifHour, m);
  };

  const handleToggleDebtReminder = async (val: boolean) => {
    if (val && !(await ensureNotificationPermission())) {
      Alert.alert('Izin ditolak', 'Aktifkan izin notifikasi di pengaturan HP kamu');
      return;
    }
    setDebtReminder(val);
    await setSetting('debt_reminder_enabled', val ? '1' : '0');
    // Jadwalkan ulang sesuai status terbaru.
    await syncDebtReminders(await getAllDebts());
    if (val) Alert.alert('Aktif ✓', 'Kamu akan diingatkan saat utang/piutang jatuh tempo.');
  };

  const handleBackup = async () => {
    try {
      const backup = await exportAllData();
      const json = JSON.stringify(backup, null, 2);
      const filename = `my-wallet-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const fileUri = `${(FileSystem as any).cacheDirectory}${filename}`;
      await (FileSystem as any).writeAsStringAsync(fileUri, json, { encoding: (FileSystem as any).EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'application/json', dialogTitle: 'Backup My Wallet' });
      } else {
        Alert.alert('Backup tersimpan', fileUri);
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Gagal', 'Tidak dapat membuat backup');
    }
  };

  const handleRestore = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const content = await (FileSystem as any).readAsStringAsync(res.assets[0].uri, {
        encoding: (FileSystem as any).EncodingType.UTF8,
      });
      const backup = JSON.parse(content);
      Alert.alert(
        'Pulihkan Data?',
        'Semua data saat ini akan DIGANTI dengan isi file backup. Tindakan ini tidak bisa dibatalkan.',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Pulihkan', style: 'destructive', onPress: async () => {
              try {
                const r = await importAllData(backup);
                Alert.alert(
                  'Berhasil ✓',
                  `Dipulihkan ${r.transactions} transaksi, ${r.debts} utang/piutang, ${r.budgets} budget, ${r.recurring_templates} transaksi rutin.\n\nTutup & buka kembali aplikasi agar tema/nama ikut diperbarui.`,
                );
              } catch (err: any) {
                Alert.alert('Gagal', err?.message ?? 'File backup tidak valid');
              }
            },
          },
        ],
      );
    } catch (e) {
      console.error(e);
      Alert.alert('Gagal', 'Tidak dapat membaca file backup');
    }
  };

  const handleToggleLock = async (val: boolean) => {
    if (val) {
      // Buat PIN dulu via layar SetPin; status di-refresh saat kembali fokus.
      navigation.navigate('SetPin');
    } else {
      Alert.alert('Matikan Kunci?', 'Aplikasi tidak akan meminta PIN lagi.', [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Matikan', style: 'destructive', onPress: async () => {
            await disableLock();
            setLockEnabled(false);
            setBioEnabled(false);
          },
        },
      ]);
    }
  };

  const handleToggleBio = async (val: boolean) => {
    if (val && !bioAvailable) {
      Alert.alert('Tidak tersedia', 'Perangkat ini belum punya sidik jari/wajah yang terdaftar.');
      return;
    }
    await setBiometricEnabled(val);
    setBioEnabled(val);
  };

  const themeNames = Object.keys(THEME_META) as ThemeName[];

  return (
    <KeyboardAwareScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid
      extraScrollHeight={24}
    >
      <Pressable onPress={Keyboard.dismiss} style={{ flex: 1 }}>
        {/* Header */}
        <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={24} color={colors.white} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.white }]}>Pengaturan</Text>
          <TouchableOpacity onPress={handleSaveName} style={styles.saveBtn}>
            <Text style={[styles.saveBtnText, { color: colors.white }]}>Simpan</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {/* Avatar */}
          <View style={styles.avatarContainer}>
            <LinearGradient colors={colors.gradientPrimary} style={styles.avatar}>
              <Text style={styles.avatarText}>{name.trim() ? name.trim()[0].toUpperCase() : '?'}</Text>
            </LinearGradient>
            <Text style={[styles.avatarHint, { color: colors.textSecondary }]}>Inisial nama kamu</Text>
          </View>

          {/* Name Field */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Profil</Text>
            <View style={[styles.inputWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name="person" size={18} color={colors.textLight} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={name} onChangeText={setName}
                placeholder="Nama kamu..." placeholderTextColor={colors.textLight}
                maxLength={30} returnKeyType="done" onSubmitEditing={handleSaveName}
              />
              {name.length > 0 && (
                <TouchableOpacity onPress={() => setName('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textLight} />
                </TouchableOpacity>
              )}
            </View>
            <Text style={[styles.charCount, { color: colors.textLight }]}>{name.length}/30</Text>
          </View>

          {/* Theme Picker */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Tema Warna</Text>
            <View style={styles.themeRow}>
              {themeNames.map(t => {
                const meta = THEME_META[t];
                const isActive = theme === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.themeChip, { borderColor: isActive ? meta.color : colors.border, backgroundColor: isActive ? `${meta.color}18` : colors.card }]}
                    onPress={() => setTheme(t)}
                  >
                    <View style={[styles.themeColorDot, { backgroundColor: meta.color }]} />
                    <Text style={[styles.themeLabel, { color: isActive ? meta.color : colors.textSecondary }]}>{meta.label}</Text>
                    {isActive && <Ionicons name="checkmark-circle" size={14} color={meta.color} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Notification Settings */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Pengingat Harian</Text>
            <View style={[styles.notifCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.notifToggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.notifTitle, { color: colors.text }]}>Aktifkan pengingat</Text>
                  <Text style={[styles.notifSub, { color: colors.textSecondary }]}>Notifikasi harian untuk input transaksi</Text>
                </View>
                <Switch
                  value={notifEnabled}
                  onValueChange={handleToggleNotif}
                  trackColor={{ false: colors.border, true: `${colors.primary}88` }}
                  thumbColor={notifEnabled ? colors.primary : colors.textLight}
                />
              </View>

              {/* Time picker */}
              <View style={[styles.timePicker, { borderTopColor: colors.border }]}>
                <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>Waktu pengingat</Text>
                <View style={styles.timeRow}>
                  {/* Hour */}
                  <View style={styles.timeUnit}>
                    <TouchableOpacity onPress={() => adjustHour(1)} style={[styles.timeArrow, { backgroundColor: `${colors.primary}15` }]}>
                      <Ionicons name="chevron-up" size={16} color={colors.primary} />
                    </TouchableOpacity>
                    <Text style={[styles.timeValue, { color: colors.text }]}>{String(notifHour).padStart(2, '0')}</Text>
                    <TouchableOpacity onPress={() => adjustHour(-1)} style={[styles.timeArrow, { backgroundColor: `${colors.primary}15` }]}>
                      <Ionicons name="chevron-down" size={16} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={[styles.timeSep, { color: colors.text }]}>:</Text>
                  {/* Minute */}
                  <View style={styles.timeUnit}>
                    <TouchableOpacity onPress={() => adjustMinute(5)} style={[styles.timeArrow, { backgroundColor: `${colors.primary}15` }]}>
                      <Ionicons name="chevron-up" size={16} color={colors.primary} />
                    </TouchableOpacity>
                    <Text style={[styles.timeValue, { color: colors.text }]}>{String(notifMinute).padStart(2, '0')}</Text>
                    <TouchableOpacity onPress={() => adjustMinute(-5)} style={[styles.timeArrow, { backgroundColor: `${colors.primary}15` }]}>
                      <Ionicons name="chevron-down" size={16} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Pengingat jatuh tempo utang/piutang */}
              <View style={[styles.notifToggleRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.notifTitle, { color: colors.text }]}>Pengingat Jatuh Tempo</Text>
                  <Text style={[styles.notifSub, { color: colors.textSecondary }]}>Ingatkan saat utang/piutang jatuh tempo</Text>
                </View>
                <Switch
                  value={debtReminder}
                  onValueChange={handleToggleDebtReminder}
                  trackColor={{ false: colors.border, true: `${colors.primary}88` }}
                  thumbColor={debtReminder ? colors.primary : colors.textLight}
                />
              </View>
            </View>
          </View>

          {/* Help / Tutorial
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Bantuan</Text>
            <TouchableOpacity
              style={[styles.helpRow, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => {
                navigation.replace('Tutorial', { replay: true });
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.helpIcon, { backgroundColor: `${colors.primary}15` }]}>
                <Ionicons name="rocket-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.helpTitle, { color: colors.text }]}>Lihat Tutorial Lagi</Text>
                <Text style={[styles.helpSub, { color: colors.textSecondary }]}>Kenalan ulang dengan fitur-fitur My Wallet</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
            </TouchableOpacity>
          </View> */}

          {/* Personalisasi */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Personalisasi</Text>
            <TouchableOpacity
              style={[styles.helpRow, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => navigation.navigate('Category')}
              activeOpacity={0.7}
            >
              <View style={[styles.helpIcon, { backgroundColor: `${colors.primary}15` }]}>
                <Ionicons name="pricetags-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.helpTitle, { color: colors.text }]}>Kelola Kategori</Text>
                <Text style={[styles.helpSub, { color: colors.textSecondary }]}>Tambah/edit kategori transaksi</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
            </TouchableOpacity>
          </View>

          {/* Keamanan */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Keamanan</Text>
            <View style={[styles.notifCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.notifToggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.notifTitle, { color: colors.text }]}>Kunci Aplikasi</Text>
                  <Text style={[styles.notifSub, { color: colors.textSecondary }]}>Minta PIN setiap membuka aplikasi</Text>
                </View>
                <Switch
                  value={lockEnabled}
                  onValueChange={handleToggleLock}
                  trackColor={{ false: colors.border, true: `${colors.primary}88` }}
                  thumbColor={lockEnabled ? colors.primary : colors.textLight}
                />
              </View>

              {lockEnabled && (
                <>
                  <View style={[styles.notifToggleRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.notifTitle, { color: colors.text }]}>Buka dengan Biometrik</Text>
                      <Text style={[styles.notifSub, { color: colors.textSecondary }]}>
                        {bioAvailable ? 'Sidik jari / wajah' : 'Tidak tersedia di perangkat ini'}
                      </Text>
                    </View>
                    <Switch
                      value={bioEnabled}
                      onValueChange={handleToggleBio}
                      disabled={!bioAvailable}
                      trackColor={{ false: colors.border, true: `${colors.primary}88` }}
                      thumbColor={bioEnabled ? colors.primary : colors.textLight}
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.notifToggleRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
                    onPress={() => navigation.navigate('SetPin')}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.notifTitle, { color: colors.text }]}>Ubah PIN</Text>
                      <Text style={[styles.notifSub, { color: colors.textSecondary }]}>Ganti PIN 6 digit</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>

          {/* Data & Backup */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Data & Backup</Text>

            <TouchableOpacity
              style={[styles.helpRow, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 10 }]}
              onPress={handleBackup}
              activeOpacity={0.7}
            >
              <View style={[styles.helpIcon, { backgroundColor: `${colors.income}18` }]}>
                <Ionicons name="cloud-upload-outline" size={20} color={colors.income} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.helpTitle, { color: colors.text }]}>Backup Data</Text>
                <Text style={[styles.helpSub, { color: colors.textSecondary }]}>Simpan semua data ke file & bagikan</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.helpRow, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={handleRestore}
              activeOpacity={0.7}
            >
              <View style={[styles.helpIcon, { backgroundColor: `${colors.accentOrange}18` }]}>
                <Ionicons name="cloud-download-outline" size={20} color={colors.accentOrange} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.helpTitle, { color: colors.text }]}>Pulihkan Data</Text>
                <Text style={[styles.helpSub, { color: colors.textSecondary }]}>Ganti data dari file backup</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
            </TouchableOpacity>
          </View>

          {/* Save button */}
          <TouchableOpacity style={[styles.saveFullBtn, { backgroundColor: colors.primary }]} onPress={handleSaveName} activeOpacity={0.85}>
            <Ionicons name="checkmark" size={18} color={colors.white} />
            <Text style={[styles.saveFullBtnText, { color: colors.white }]}>Simpan Perubahan</Text>
          </TouchableOpacity>
        </View>
      </Pressable>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 6 },
  title: { fontSize: 18, fontWeight: '700' },
  saveBtn: { backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  saveBtnText: { fontSize: 14, fontWeight: '700' },
  body: { padding: 20 },
  avatarContainer: { alignItems: 'center', marginBottom: 24 },
  avatar: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 8, elevation: 6, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10 },
  avatarText: { fontSize: 32, fontWeight: '800', color: 'white' },
  avatarHint: { fontSize: 12 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 14, borderWidth: 1.5 },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, paddingVertical: 14, fontWeight: '600' },
  charCount: { fontSize: 11, textAlign: 'right', marginTop: 6 },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1.5 },
  themeColorDot: { width: 12, height: 12, borderRadius: 6 },
  themeLabel: { fontSize: 12, fontWeight: '700' },
  notifCard: { borderRadius: 16, borderWidth: 1.5, overflow: 'hidden' },
  notifToggleRow: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  notifTitle: { fontSize: 14, fontWeight: '700' },
  notifSub: { fontSize: 12, marginTop: 2 },
  timePicker: { padding: 16, borderTopWidth: 1 },
  timeLabel: { fontSize: 12, fontWeight: '600', marginBottom: 10 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  timeUnit: { alignItems: 'center', gap: 6 },
  timeArrow: { borderRadius: 8, padding: 6 },
  timeValue: { fontSize: 28, fontWeight: '800', minWidth: 50, textAlign: 'center' },
  timeSep: { fontSize: 28, fontWeight: '800', marginBottom: 6 },
  saveFullBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, paddingVertical: 16 },
  saveFullBtnText: { fontSize: 15, fontWeight: '800' },
  helpRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1.5, padding: 14 },
  helpIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  helpTitle: { fontSize: 14, fontWeight: '700' },
  helpSub: { fontSize: 12, marginTop: 2 },
});
