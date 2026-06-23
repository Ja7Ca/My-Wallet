import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { setSetting } from '../database/database';
import { RootStackParamList } from '../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type TutorialRoute = RouteProp<RootStackParamList, 'Tutorial'>;
const { width } = Dimensions.get('window');

const SLIDES = [
  {
    key: '1',
    icon: 'home' as const,
    title: 'Dashboard Lengkap',
    description: 'Pantau saldo, pemasukan, dan pengeluaran bulan ini sekaligus. Skor kesehatan finansial dan streak input transaksi kamu ada di sini.',
    gradient: ['#6C63FF', '#9B8FF7'] as [string, string],
    emoji: '🏠',
  },
  {
    key: '2',
    icon: 'swap-vertical' as const,
    title: 'Catat Transaksi',
    description: 'Input pemasukan & pengeluaran dengan kategori, tipe pembayaran (Cash/Debit/Kredit/QRIS), dan tanggal. Bisa dijadikan transaksi rutin otomatis!',
    gradient: ['#FF6584', '#FF9F43'] as [string, string],
    emoji: '💸',
  },
  {
    key: '3',
    icon: 'pie-chart' as const,
    title: 'Atur Budget',
    description: 'Set batas pengeluaran per kategori. App akan mengingatkan saat mendekati atau melebihi budget yang sudah kamu tentukan.',
    gradient: ['#43E97B', '#38F9D7'] as [string, string],
    emoji: '🎯',
  },
  {
    key: '4',
    icon: 'bar-chart' as const,
    title: 'Ringkasan & Tren',
    description: 'Lihat grafik harian, mingguan, bulanan, atau tahunan. Bandingkan tren bulan ini vs bulan lalu. Export ke PDF atau CSV kapan saja.',
    gradient: ['#38B2F8', '#6C63FF'] as [string, string],
    emoji: '📊',
  },
  {
    key: '5',
    icon: 'people' as const,
    title: 'Utang & Piutang',
    description: 'Catat siapa yang berhutang padamu dan siapa yang kamu hutangi. Lengkap dengan jatuh tempo dan notifikasi terlambat.',
    gradient: ['#FF9F43', '#FECA57'] as [string, string],
    emoji: '🤝',
  },
];

export default function TutorialScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<TutorialRoute>();
  const isReplay = route.params?.replay === true;
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const finishTutorial = async () => {
    await setSetting('tutorial_done', '1');
    if (isReplay) {
      // Opened from Settings: return to the existing tabs instead of stacking a new one
      navigation.navigate('MainTabs');
    } else {
      // First run from Onboarding: no tabs in the stack yet
      navigation.replace('MainTabs');
    }
  };

  const goNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      const next = currentIndex + 1;
      // scrollToOffset is safe even for not-yet-measured items, unlike scrollToIndex
      flatListRef.current?.scrollToOffset({ offset: next * width, animated: true });
      setCurrentIndex(next);
    } else {
      finishTutorial();
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        keyExtractor={s => s.key}
        horizontal
        pagingEnabled
        scrollEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onScrollToIndexFailed={() => {}}
        onMomentumScrollEnd={e => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / width);
          setCurrentIndex(idx);
        }}
        renderItem={({ item }) => (
          <View style={{ width }}>
            <LinearGradient colors={item.gradient} style={styles.slide}>
              {/* Skip button */}
              <TouchableOpacity style={styles.skipBtn} onPress={finishTutorial}>
                <Text style={styles.skipText}>Lewati</Text>
              </TouchableOpacity>

              {/* Icon */}
              <View style={styles.iconWrap}>
                <Text style={styles.emoji}>{item.emoji}</Text>
              </View>

              {/* Text */}
              <View style={styles.textArea}>
                <Text style={styles.slideTitle}>{item.title}</Text>
                <Text style={styles.slideDesc}>{item.description}</Text>
              </View>
            </LinearGradient>
          </View>
        )}
      />

      {/* Bottom controls */}
      <View style={[styles.bottom, { backgroundColor: colors.background }]}>
        {/* Dots */}
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === currentIndex && { backgroundColor: colors.primary, width: 20 },
              ]}
            />
          ))}
        </View>

        {/* Next / Mulai button */}
        <TouchableOpacity style={[styles.nextBtn, { backgroundColor: colors.primary }]} onPress={goNext} activeOpacity={0.85}>
          <Text style={styles.nextBtnText}>
            {currentIndex === SLIDES.length - 1 ? 'Mulai Sekarang 🚀' : 'Selanjutnya'}
          </Text>
          {currentIndex < SLIDES.length - 1 && (
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  slide: { flex: 1, paddingTop: 60, paddingHorizontal: 32, paddingBottom: 32, alignItems: 'center', minHeight: Dimensions.get('window').height * 0.75 },
  skipBtn: { alignSelf: 'flex-end', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 20 },
  skipText: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600' },
  iconWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 96 },
  textArea: { alignItems: 'center', paddingBottom: 16 },
  slideTitle: { fontSize: 26, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 16 },
  slideDesc: { fontSize: 15, color: 'rgba(255,255,255,0.88)', textAlign: 'center', lineHeight: 22 },
  bottom: { paddingHorizontal: 32, paddingTop: 24, paddingBottom: 40, gap: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#CBD5E0' },
  nextBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, paddingVertical: 17 },
  nextBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },
});
