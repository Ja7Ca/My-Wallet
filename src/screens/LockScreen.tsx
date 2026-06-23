import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../context/ThemeContext';
import PinPad from '../components/PinPad';
import {
  PIN_LENGTH, verifyPin, isBiometricEnabled, isBiometricAvailable, promptBiometric,
} from '../utils/lock';

export default function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { colors } = useTheme();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [showBio, setShowBio] = useState(false);
  const busy = useRef(false);

  const tryBiometric = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const ok = await promptBiometric();
    busy.current = false;
    if (ok) onUnlock();
  }, [onUnlock]);

  // Cek ketersediaan biometrik & tawarkan otomatis saat terbuka.
  useEffect(() => {
    (async () => {
      const enabled = await isBiometricEnabled();
      const available = enabled && (await isBiometricAvailable());
      setShowBio(available);
      if (available) tryBiometric();
    })();
  }, [tryBiometric]);

  const handleKey = (digit: string) => {
    if (pin.length >= PIN_LENGTH) return;
    setError(false);
    const next = pin + digit;
    setPin(next);
    if (next.length === PIN_LENGTH) {
      verifyPin(next).then(ok => {
        if (ok) {
          onUnlock();
        } else {
          setError(true);
          setTimeout(() => { setPin(''); }, 400);
        }
      });
    }
  };

  const handleDelete = () => {
    setError(false);
    setPin(p => p.slice(0, -1));
  };

  return (
    <LinearGradient colors={colors.gradientPrimary} style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name="lock-closed" size={36} color="#fff" />
      </View>
      <Text style={styles.title}>My Wallet Terkunci</Text>
      <Text style={styles.subtitle}>
        {error ? 'PIN salah, coba lagi' : 'Masukkan PIN untuk membuka'}
      </Text>

      <View style={{ height: 32 }} />

      <PinPad
        filledCount={pin.length}
        onKey={handleKey}
        onDelete={handleDelete}
        onBiometric={tryBiometric}
        showBiometric={showBio}
        tint="#fff"
        keyBorder="rgba(255,255,255,0.35)"
        error={error}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  iconWrap: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 14, color: 'rgba(255,255,255,0.85)', marginTop: 6 },
});
