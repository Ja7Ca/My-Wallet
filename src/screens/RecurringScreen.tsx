import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';

import { useTheme } from '../context/ThemeContext';
import {
  getAllRecurringTemplates, deleteRecurringTemplate, RecurringTemplate,
} from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { RECURRING_INTERVAL_LABELS } from '../constants/theme';
import { formatCurrency } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function RecurringScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const [templates, setTemplates] = useState<RecurringTemplate[]>([]);

  const loadData = useCallback(async () => {
    try {
      setTemplates(await getAllRecurringTemplates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const handleDelete = (item: RecurringTemplate) => {
    Alert.alert(
      'Hapus Transaksi Rutin',
      `Hentikan "${item.category}" (${RECURRING_INTERVAL_LABELS[item.interval].toLowerCase()})? Transaksi yang sudah tercatat tidak terhapus.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hentikan', style: 'destructive', onPress: async () => {
            try {
              await deleteRecurringTemplate(item.id);
              await loadData();
            } catch (err) {
              console.error(err);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Transaksi Rutin</Text>
        <View style={{ width: 36 }} />
      </LinearGradient>

      <FlatList
        data={templates}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          templates.length > 0 ? (
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              Saat jatuh tempo, aplikasi akan menanyakan apakah transaksi ini ingin ditambahkan.
            </Text>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="repeat" size={52} color={colors.textLight} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Belum ada transaksi rutin</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Aktifkan "Transaksi Rutin" saat menambah transaksi untuk membuatnya otomatis berulang.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isIncome = item.type === 'income';
          const typeColor = isIncome ? colors.income : colors.expense;
          const overdue = dayjs(item.next_due).isBefore(dayjs(), 'day');
          return (
            <View style={[styles.card, { backgroundColor: colors.card, borderLeftColor: typeColor }]}>
              <View style={styles.cardTop}>
                <View style={[styles.badge, { backgroundColor: `${typeColor}18` }]}>
                  <Ionicons name={isIncome ? 'arrow-down-circle' : 'arrow-up-circle'} size={12} color={typeColor} />
                  <Text style={[styles.badgeText, { color: typeColor }]}>
                    {isIncome ? 'PEMASUKAN' : 'PENGELUARAN'}
                  </Text>
                </View>
                <View style={[styles.intervalBadge, { backgroundColor: `${colors.primary}15` }]}>
                  <Ionicons name="repeat" size={11} color={colors.primary} />
                  <Text style={[styles.intervalText, { color: colors.primary }]}>{RECURRING_INTERVAL_LABELS[item.interval]}</Text>
                </View>
              </View>

              <View style={styles.cardMain}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.category, { color: colors.text }]} numberOfLines={1}>{item.category}</Text>
                  {item.notes ? (
                    <Text style={[styles.notes, { color: colors.textSecondary }]} numberOfLines={1}>{item.notes}</Text>
                  ) : null}
                </View>
                <Text style={[styles.amount, { color: typeColor }]}>{formatCurrency(item.amount)}</Text>
              </View>

              <View style={[styles.cardBottom, { borderTopColor: colors.border }]}>
                <View style={styles.dueRow}>
                  <Ionicons name="calendar-outline" size={13} color={overdue ? colors.expense : colors.textSecondary} />
                  <Text style={[styles.dueText, { color: overdue ? colors.expense : colors.textSecondary }]}>
                    {overdue ? 'Jatuh tempo: ' : 'Berikutnya: '}{dayjs(item.next_due).format('D MMM YYYY')}
                  </Text>
                </View>
                <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item)} activeOpacity={0.8}>
                  <Ionicons name="trash-outline" size={15} color={colors.expense} />
                  <Text style={[styles.deleteText, { color: colors.expense }]}>Hentikan</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  backBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 6 },
  title: { fontSize: 18, fontWeight: '700', color: '#fff' },
  list: { padding: 20 },
  hint: { fontSize: 12, marginBottom: 16, lineHeight: 17 },

  card: {
    borderRadius: 16, padding: 16, marginBottom: 12, borderLeftWidth: 4,
    elevation: 3, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  intervalBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  intervalText: { fontSize: 11, fontWeight: '700' },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  category: { fontSize: 15, fontWeight: '700' },
  notes: { fontSize: 12, marginTop: 2 },
  amount: { fontSize: 17, fontWeight: '800' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingTop: 12 },
  dueRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dueText: { fontSize: 12, fontWeight: '600' },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  deleteText: { fontSize: 12, fontWeight: '700' },

  emptyState: { alignItems: 'center', paddingVertical: 64, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySubtitle: { fontSize: 13, textAlign: 'center', lineHeight: 19, paddingHorizontal: 24 },
});
