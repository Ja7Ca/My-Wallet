import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, Pressable, Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

import { useTheme } from '../context/ThemeContext';
import { addCategory, updateCategory } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { CATEGORY_ICON_OPTIONS, CATEGORY_COLOR_OPTIONS } from '../constants/theme';

type RouteType = RouteProp<RootStackParamList, 'AddCategory'>;

export default function AddCategoryScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteType>();
  const existing = route.params?.category;

  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<'income' | 'expense'>(existing?.type ?? 'expense');
  const [icon, setIcon] = useState(existing?.icon ?? CATEGORY_ICON_OPTIONS[0]);
  const [color, setColor] = useState(existing?.color ?? CATEGORY_COLOR_OPTIONS[0]);

  const handleSave = async () => {
    if (!name.trim()) { Alert.alert('Error', 'Masukkan nama kategori'); return; }
    try {
      if (existing) {
        await updateCategory(existing.id, name.trim(), icon, color);
      } else {
        await addCategory(name.trim(), type, icon, color);
      }
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal menyimpan kategori');
    }
  };

  return (
    <KeyboardAwareScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid
      extraScrollHeight={24}
    >
      <Pressable onPress={Keyboard.dismiss}>
        <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={24} color={colors.white} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.white }]}>
            {existing ? 'Edit Kategori' : 'Kategori Baru'}
          </Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={[styles.saveBtnText, { color: colors.white }]}>Simpan</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {/* Preview */}
          <View style={styles.preview}>
            <View style={[styles.previewIcon, { backgroundColor: `${color}18` }]}>
              <Ionicons name={icon as any} size={32} color={color} />
            </View>
            <Text style={[styles.previewName, { color: colors.text }]}>{name.trim() || 'Nama kategori'}</Text>
          </View>

          {/* Name */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Nama Kategori</Text>
            <View style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={name}
                onChangeText={setName}
                placeholder="Misal: Olahraga, Donasi..."
                placeholderTextColor={colors.textLight}
                maxLength={20}
              />
            </View>
          </View>

          {/* Type (hanya saat buat baru; tipe tidak diubah agar konsisten dgn transaksi lama) */}
          {!existing && (
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Tipe</Text>
              <View style={styles.typeRow}>
                {(['expense', 'income'] as const).map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.typeBtn,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      type === t && { backgroundColor: t === 'income' ? colors.income : colors.expense, borderColor: 'transparent' },
                    ]}
                    onPress={() => setType(t)}
                  >
                    <Text style={[styles.typeText, { color: colors.text }, type === t && { color: colors.white }]}>
                      {t === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Icon picker */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Ikon</Text>
            <View style={styles.grid}>
              {CATEGORY_ICON_OPTIONS.map(ic => (
                <TouchableOpacity
                  key={ic}
                  style={[
                    styles.iconOption,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    icon === ic && { borderColor: color, backgroundColor: `${color}18` },
                  ]}
                  onPress={() => setIcon(ic)}
                >
                  <Ionicons name={ic as any} size={22} color={icon === ic ? color : colors.textSecondary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Color picker */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Warna</Text>
            <View style={styles.grid}>
              {CATEGORY_COLOR_OPTIONS.map(c => (
                <TouchableOpacity
                  key={c}
                  style={[styles.colorOption, { backgroundColor: c }, color === c && styles.colorOptionActive]}
                  onPress={() => setColor(c)}
                >
                  {color === c && <Ionicons name="checkmark" size={18} color="#fff" />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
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
  preview: { alignItems: 'center', marginBottom: 24 },
  previewIcon: { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  previewName: { fontSize: 16, fontWeight: '700' },
  field: { marginBottom: 22 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  inputRow: { borderRadius: 14, paddingHorizontal: 14, borderWidth: 1.5 },
  input: { fontSize: 15, fontWeight: '600', paddingVertical: 14 },
  typeRow: { flexDirection: 'row', gap: 12 },
  typeBtn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1.5 },
  typeText: { fontSize: 14, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  iconOption: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  colorOption: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  colorOptionActive: { borderWidth: 3, borderColor: 'rgba(0,0,0,0.15)' },
});
