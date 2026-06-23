import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import PinPad from '../components/PinPad';
import { RootStackParamList } from '../navigation/AppNavigator';
import { PIN_LENGTH, setPin, isBiometricAvailable, setBiometricEnabled } from '../utils/lock';

export default function SetPinScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPin_] = useState('');
  const [error, setError] = useState(false);

  const finish = async (finalPin: string) => {
    await setPin(finalPin);
    const available = await isBiometricAvailable();
    if (available) {
      Alert.alert('Aktifkan Biometrik?', 'Gunakan sidik jari / wajah untuk membuka aplikasi?', [
        { text: 'Nanti', style: 'cancel', onPress: () => { setBiometricEnabled(false); navigation.goBack(); } },
        { text: 'Aktifkan', onPress: async () => { await setBiometricEnabled(true); navigation.goBack(); } },
      ]);
    } else {
      Alert.alert('PIN tersimpan ✓', 'Kunci aplikasi sudah aktif.');
      navigation.goBack();
    }
  };

  const handleKey = (digit: string) => {
    if (pin.length >= PIN_LENGTH) return;
    setError(false);
    const next = pin + digit;
    setPin_(next);
    if (next.length === PIN_LENGTH) {
      if (step === 'enter') {
        setTimeout(() => { setFirstPin(next); setPin_(''); setStep('confirm'); }, 150);
      } else {
        if (next === firstPin) {
          finish(next);
        } else {
          setError(true);
          setTimeout(() => { setPin_(''); setFirstPin(''); setStep('enter'); setError(false); }, 600);
        }
      }
    }
  };

  const handleDelete = () => { setError(false); setPin_(p => p.slice(0, -1)); };

  const subtitle = error
    ? 'PIN tidak cocok, ulangi dari awal'
    : step === 'enter' ? `Masukkan ${PIN_LENGTH} digit PIN baru` : 'Konfirmasi PIN sekali lagi';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.closeBtn, { backgroundColor: colors.card }]}>
        <Ionicons name="close" size={22} color={colors.text} />
      </TouchableOpacity>

      <View style={styles.content}>
        <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}18` }]}>
          <Ionicons name="keypad" size={32} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          {step === 'enter' ? 'Buat PIN' : 'Konfirmasi PIN'}
        </Text>
        <Text style={[styles.subtitle, { color: error ? colors.expense : colors.textSecondary }]}>{subtitle}</Text>

        <View style={{ height: 32 }} />

        <PinPad
          filledCount={pin.length}
          onKey={handleKey}
          onDelete={handleDelete}
          tint={colors.primary}
          keyBorder={colors.border}
          error={error}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  closeBtn: { position: 'absolute', top: 56, right: 20, zIndex: 10, borderRadius: 12, padding: 8 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  iconWrap: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '800' },
  subtitle: { fontSize: 14, marginTop: 6 },
});
