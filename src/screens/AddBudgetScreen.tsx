import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert, Pressable, Keyboard, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, useFocusEffect, RouteProp } from '@react-navigation/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { TextInput } from 'react-native';
import dayjs from 'dayjs';

import { useTheme } from '../context/ThemeContext';
import { setBudget, deleteBudget, getCategories, Category } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatAmountInput, parseAmountInput } from '../utils/format';

type RouteType = RouteProp<RootStackParamList, 'AddBudget'>;

// 6 bulan ke belakang + bulan ini + 5 bulan ke depan = 12 bulan
const ALL_MONTHS = Array.from({ length: 12 }, (_, i) => {
  const d = dayjs().subtract(6, 'month').add(i, 'month');
  return {
    value: d.format('YYYY-MM'),
    label: d.format('MMM YYYY'),
    isCurrent: d.format('YYYY-MM') === dayjs().format('YYYY-MM'),
  };
});

export default function AddBudgetScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteType>();
  const existing = route.params?.budget;

  const [category, setCategory] = useState(existing?.category ?? '');
  const [amountDisplay, setAmountDisplay] = useState(existing ? formatAmountInput(String(existing.amount)) : '');
  const [month, setMonth] = useState(existing?.month === 'all' ? dayjs().format('YYYY-MM') : (existing?.month ?? dayjs().format('YYYY-MM')));
  const [applyAll, setApplyAll] = useState(existing?.month === 'all');
  const [categories, setCategories] = useState<Category[]>([]);

  useFocusEffect(useCallback(() => {
    getCategories('expense').then(setCategories).catch(console.error);
  }, []));

  const handleSave = async () => {
    if (!category) { Alert.alert('Error', 'Pilih kategori'); return; }
    const raw = parseAmountInput(amountDisplay);
    if (!raw || Number(raw) <= 0) { Alert.alert('Error', 'Masukkan jumlah budget'); return; }
    try {
      await setBudget(category, Number(raw), applyAll ? 'all' : month);
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal menyimpan budget');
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
            {existing ? 'Edit Budget' : 'Tambah Budget'}
          </Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={[styles.saveBtnText, { color: colors.white }]}>Simpan</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {/* Category */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Kategori Pengeluaran</Text>
            <View style={styles.categoryGrid}>
              {categories.map(cat => {
                const selected = category === cat.name;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.catChip,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      selected && { backgroundColor: cat.color, borderColor: 'transparent' },
                    ]}
                    onPress={() => setCategory(cat.name)}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={14}
                      color={selected ? colors.white : cat.color}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.catLabel, { color: colors.text }, selected && { color: colors.white }]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Amount */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Batas Budget</Text>
            <View style={[styles.amountContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>Rp</Text>
              <TextInput
                style={[styles.amountInput, { color: colors.text }]}
                keyboardType="numeric"
                value={amountDisplay}
                onChangeText={text => setAmountDisplay(formatAmountInput(text))}
                placeholder="0"
                placeholderTextColor={colors.textLight}
              />
            </View>
          </View>

          {/* Apply to all months toggle */}
          <View style={styles.field}>
            <TouchableOpacity
              style={[styles.toggleRow, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => setApplyAll(v => !v)}
              activeOpacity={0.8}
            >
              <View>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>Berlaku semua bulan</Text>
                <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>Budget ini dipakai setiap bulan</Text>
              </View>
              <View style={[
                styles.toggleKnob,
                { backgroundColor: applyAll ? colors.primary : colors.border },
              ]}>
                <View style={[styles.knobCircle, applyAll && styles.knobRight]} />
              </View>
            </TouchableOpacity>
          </View>

          {/* Month selector (only if not applyAll) */}
          {!applyAll && (
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Bulan</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.monthScroll}
              >
                {ALL_MONTHS.map(m => {
                  const isSelected = month === m.value;
                  return (
                    <TouchableOpacity
                      key={m.value}
                      style={[
                        styles.monthChip,
                        { backgroundColor: colors.card, borderColor: m.isCurrent ? colors.primary : colors.border },
                        isSelected && { backgroundColor: colors.primary, borderColor: 'transparent' },
                      ]}
                      onPress={() => setMonth(m.value)}
                    >
                      <Text style={[
                        styles.monthLabel,
                        { color: m.isCurrent && !isSelected ? colors.primary : colors.text },
                        isSelected && { color: colors.white },
                      ]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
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
  field: { marginBottom: 22 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  catLabel: { fontSize: 13, fontWeight: '600' },
  amountContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 16, borderWidth: 1.5 },
  currencyPrefix: { fontSize: 18, fontWeight: '700', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 26, fontWeight: '800', paddingVertical: 14 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, padding: 16, borderWidth: 1.5 },
  toggleTitle: { fontSize: 14, fontWeight: '700' },
  toggleSub: { fontSize: 12, marginTop: 2 },
  toggleKnob: { width: 46, height: 26, borderRadius: 13, padding: 2 },
  knobCircle: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'white' },
  knobRight: { marginLeft: 'auto' },
  monthScroll: { flexDirection: 'row', gap: 8, paddingRight: 4 },
  monthChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  monthLabel: { fontSize: 13, fontWeight: '700' },
});
