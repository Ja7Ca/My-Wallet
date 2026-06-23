import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PIN_LENGTH } from '../utils/lock';

interface Props {
  filledCount: number;
  onKey: (digit: string) => void;
  onDelete: () => void;
  onBiometric?: () => void;
  showBiometric?: boolean;
  /** Warna teks tombol & titik PIN. */
  tint: string;
  /** Warna border tombol. */
  keyBorder: string;
  error?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export default function PinPad({
  filledCount, onKey, onDelete, onBiometric, showBiometric, tint, keyBorder, error,
}: Props) {
  return (
    <View style={styles.wrap}>
      {/* PIN dots */}
      <View style={styles.dots}>
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              { borderColor: error ? '#FF6584' : tint },
              i < filledCount && { backgroundColor: error ? '#FF6584' : tint },
            ]}
          />
        ))}
      </View>

      {/* Keypad */}
      <View style={styles.pad}>
        {KEYS.map(k => (
          <TouchableOpacity
            key={k}
            style={[styles.key, { borderColor: keyBorder }]}
            onPress={() => onKey(k)}
            activeOpacity={0.6}
          >
            <Text style={[styles.keyText, { color: tint }]}>{k}</Text>
          </TouchableOpacity>
        ))}

        {/* Bottom-left: biometrik atau kosong */}
        {showBiometric ? (
          <TouchableOpacity style={styles.key} onPress={onBiometric} activeOpacity={0.6}>
            <Ionicons name="finger-print" size={28} color={tint} />
          </TouchableOpacity>
        ) : (
          <View style={styles.key} />
        )}

        <TouchableOpacity
          style={[styles.key, { borderColor: keyBorder }]}
          onPress={() => onKey('0')}
          activeOpacity={0.6}
        >
          <Text style={[styles.keyText, { color: tint }]}>0</Text>
        </TouchableOpacity>

        {/* Bottom-right: delete */}
        <TouchableOpacity style={styles.key} onPress={onDelete} activeOpacity={0.6}>
          <Ionicons name="backspace-outline" size={26} color={tint} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 16, marginBottom: 48 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 300, justifyContent: 'space-between', rowGap: 20 },
  key: {
    width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'transparent',
  },
  keyText: { fontSize: 30, fontWeight: '700' },
});
