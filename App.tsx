import React, { useState, useEffect, useRef, useCallback } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator, Alert, AppState, StyleSheet } from 'react-native';
import {
  initDatabase, getSetting, getDueRecurringTemplates,
  addTransaction, advanceRecurringTemplate, getAllDebts,
} from './src/database/database';
import { isLockEnabled } from './src/utils/lock';
import { syncDebtReminders } from './src/utils/notifications';
import { formatCurrency } from './src/utils/format';
import AppNavigator from './src/navigation/AppNavigator';
import LockScreen from './src/screens/LockScreen';
import { COLORS, RECURRING_INTERVAL_LABELS } from './src/constants/theme';
import { ThemeProvider } from './src/context/ThemeContext';

export default function App() {
  const [ready, setReady] = useState(false);
  const [initialRoute, setInitialRoute] = useState<'Onboarding' | 'MainTabs'>('Onboarding');
  const [locked, setLocked] = useState(false);
  const recurringDone = useRef(false);

  useEffect(() => {
    async function prepare() {
      try {
        await initDatabase();
        const name = await getSetting('username');
        setInitialRoute(name ? 'MainTabs' : 'Onboarding');
        // Mulai dalam keadaan terkunci jika kunci aplikasi aktif.
        setLocked(await isLockEnabled());
        // Selaraskan pengingat jatuh tempo (no-op bila fitur nonaktif).
        syncDebtReminders(await getAllDebts()).catch(console.warn);
      } catch (e) {
        console.warn(e);
      } finally {
        setReady(true);
      }
    }
    prepare();
  }, []);

  // Kunci ulang otomatis saat aplikasi kembali dari background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async state => {
      if (state === 'background' || state === 'inactive') {
        if (await isLockEnabled()) setLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  // Prompt transaksi rutin — dijalankan setelah app terbuka (tidak terkunci).
  const runRecurringChecks = useCallback(async () => {
    try {
      const due = await getDueRecurringTemplates();
      for (const tmpl of due) {
        await new Promise<void>(resolve => {
          const intervalLabel = RECURRING_INTERVAL_LABELS[tmpl.interval].toLowerCase();
          Alert.alert(
            '🔄 Transaksi Rutin',
            `Tambah ${tmpl.type === 'income' ? 'pemasukan' : 'pengeluaran'} ${intervalLabel}?\n\n${tmpl.category} · ${formatCurrency(tmpl.amount)}`,
            [
              { text: 'Lewati', style: 'cancel', onPress: () => resolve() },
              {
                text: 'Tambah', onPress: async () => {
                  const dayjs = (await import('dayjs')).default;
                  await addTransaction(tmpl.type, tmpl.amount, tmpl.category, tmpl.payment_type as any, tmpl.notes ?? '', dayjs().format('YYYY-MM-DD'));
                  await advanceRecurringTemplate(tmpl.id, tmpl.interval);
                  resolve();
                },
              },
            ],
          );
        });
      }
    } catch (e) {
      console.warn(e);
    }
  }, []);

  useEffect(() => {
    if (ready && !locked && !recurringDone.current && initialRoute === 'MainTabs') {
      recurringDone.current = true;
      runRecurringChecks();
    }
  }, [ready, locked, initialRoute, runRecurringChecks]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary }}>
        <ActivityIndicator size="large" color={COLORS.white} />
      </View>
    );
  }

  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <NavigationContainer>
          <StatusBar style="light" />
          <AppNavigator initialRoute={initialRoute} />
        </NavigationContainer>
        {locked && (
          <View style={StyleSheet.absoluteFill}>
            <LockScreen onUnlock={() => setLocked(false)} />
          </View>
        )}
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
