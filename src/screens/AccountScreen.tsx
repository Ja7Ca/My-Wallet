import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import {
  getAccountsWithBalance, isAccountInUse, deleteAccount, AccountWithBalance,
} from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';
import { formatCurrency } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function AccountScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);

  const loadData = useCallback(async () => {
    try {
      setAccounts(await getAccountsWithBalance());
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const handleDelete = async (acc: AccountWithBalance) => {
    if (await isAccountInUse(acc.id)) {
      Alert.alert('Tidak bisa dihapus', `Akun "${acc.name}" masih dipakai transaksi/transfer. Pindahkan dulu sebelum menghapus.`);
      return;
    }
    if (accounts.length <= 1) {
      Alert.alert('Tidak bisa dihapus', 'Minimal harus ada satu akun.');
      return;
    }
    Alert.alert('Hapus Akun', `Hapus akun "${acc.name}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive', onPress: async () => {
          try {
            await deleteAccount(acc.id);
            await loadData();
          } catch (err) {
            console.error(err);
          }
        },
      },
    ]);
  };

  const total = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient colors={colors.gradientPrimary} style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <Ionicons name="chevron-down" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Akun & Saldo</Text>
        <TouchableOpacity onPress={() => navigation.navigate('AddAccount')} style={styles.headerBtn}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </LinearGradient>

      <FlatList
        data={accounts}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <View style={[styles.totalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>Total Saldo</Text>
              <Text style={[styles.totalValue, { color: total >= 0 ? colors.income : colors.expense }]}>
                {formatCurrency(total)}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.transferBtn, { borderColor: colors.primary }]}
              onPress={() => navigation.navigate('AddTransfer')}
              activeOpacity={0.8}
              disabled={accounts.length < 2}
            >
              <Ionicons name="swap-horizontal" size={18} color={accounts.length < 2 ? colors.textLight : colors.primary} />
              <Text style={[styles.transferText, { color: accounts.length < 2 ? colors.textLight : colors.primary }]}>
                Transfer antar akun
              </Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: colors.card, borderLeftColor: item.color }]}>
            <View style={[styles.icon, { backgroundColor: `${item.color}18` }]}>
              <Ionicons name={item.icon as any} size={22} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
              <Text style={[styles.balance, { color: item.balance >= 0 ? colors.text : colors.expense }]}>
                {formatCurrency(item.balance)}
              </Text>
            </View>
            <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('AddAccount', { account: item })} activeOpacity={0.7}>
              <Ionicons name="pencil" size={16} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => handleDelete(item)} activeOpacity={0.7}>
              <Ionicons name="trash-outline" size={16} color={colors.expense} />
            </TouchableOpacity>
          </View>
        )}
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
  headerBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, padding: 6 },
  title: { fontSize: 18, fontWeight: '700', color: '#fff' },
  list: { padding: 20 },
  totalCard: { borderRadius: 16, borderWidth: 1.5, padding: 18, alignItems: 'center', marginBottom: 12 },
  totalLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  totalValue: { fontSize: 26, fontWeight: '800' },
  transferBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', paddingVertical: 14, marginBottom: 16 },
  transferText: { fontSize: 14, fontWeight: '700' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 16, marginBottom: 10, borderLeftWidth: 4,
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '700' },
  balance: { fontSize: 16, fontWeight: '800', marginTop: 2 },
  actionBtn: { padding: 6 },
});
