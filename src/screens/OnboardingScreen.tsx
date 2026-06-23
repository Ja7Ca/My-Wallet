import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, Keyboard, Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

import { COLORS } from '../constants/theme';
import { setSetting } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function OnboardingScreen() {
  const navigation = useNavigation<Nav>();
  const [name, setName] = useState('');

  const handleStart = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Oops', 'Masukkan nama kamu dulu ya 😊');
      return;
    }
    try {
      await setSetting('username', trimmed);
      navigation.replace('Tutorial');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={{ flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid
      enableAutomaticScroll
      extraScrollHeight={24}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient colors={['#6C63FF', '#9B8FF7', '#FF6584']} style={styles.container} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>

        {/* Illustration area */}
        <View style={styles.topArea}>
          <View style={styles.iconCircle}>
            <Ionicons name="wallet" size={56} color={COLORS.primary} />
          </View>
          <View style={styles.decorDot1} />
          <View style={styles.decorDot2} />
          <View style={styles.decorDot3} />
        </View>

        {/* Card */}
        <Pressable onPress={Keyboard.dismiss}>
        <View style={styles.card}>
          <Text style={styles.welcomeTitle}>Halo! 👋</Text>
          <Text style={styles.welcomeSubtitle}>
            Selamat datang di <Text style={styles.appName}>My Wallet</Text>.{'\n'}
            Siapa nama kamu?
          </Text>

          <View style={styles.inputWrapper}>
            <Ionicons name="person" size={20} color={COLORS.primary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Nama kamu..."
              placeholderTextColor={COLORS.textLight}
              value={name}
              onChangeText={setName}
              maxLength={30}
              returnKeyType="done"
              onSubmitEditing={handleStart}
            />
          </View>

          <TouchableOpacity style={styles.startBtn} onPress={handleStart} activeOpacity={0.85}>
            <LinearGradient colors={COLORS.gradientPrimary} style={styles.startBtnGrad}>
              <Text style={styles.startBtnText}>Mulai Sekarang</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.hint}>Nama ini ditampilkan di dashboard kamu</Text>
        </View>
        </Pressable>

      </LinearGradient>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: COLORS.white,
    alignItems: 'center', justifyContent: 'center',
    elevation: 12, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16,
  },
  decorDot1: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.4)', top: 60, left: 60 },
  decorDot2: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.25)', bottom: 80, right: 50 },
  decorDot3: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.5)', top: 100, right: 80 },
  card: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 32, borderTopRightRadius: 32,
    padding: 32, paddingBottom: 48,
  },
  welcomeTitle: { fontSize: 30, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  welcomeSubtitle: { fontSize: 15, color: COLORS.textSecondary, lineHeight: 22, marginBottom: 28 },
  appName: { color: COLORS.primary, fontWeight: '700' },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 16, paddingHorizontal: 16,
    borderWidth: 2, borderColor: COLORS.border, marginBottom: 20,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, color: COLORS.text, paddingVertical: 16, fontWeight: '600' },
  startBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  startBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 17 },
  startBtnText: { fontSize: 16, fontWeight: '800', color: COLORS.white },
  hint: { textAlign: 'center', fontSize: 12, color: COLORS.textLight },
});
