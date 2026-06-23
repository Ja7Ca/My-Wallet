import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getSetting, setSetting } from '../database/database';

export interface ThemeColors {
  primary: string;
  primaryDark: string;
  secondary: string;
  accent: string;
  accentBlue: string;
  accentOrange: string;
  accentYellow: string;
  income: string;
  expense: string;
  utang: string;
  piutang: string;
  white: string;
  background: string;
  card: string;
  border: string;
  text: string;
  textSecondary: string;
  textLight: string;
  gradientPrimary: [string, string];
  gradientIncome: [string, string];
  gradientExpense: [string, string];
  gradientDebt: [string, string];
  gradientReceivable: [string, string];
}

const BASE: ThemeColors = {
  secondary: '#FF6584',
  accent: '#43E97B',
  accentBlue: '#38B2F8',
  accentOrange: '#FF9F43',
  accentYellow: '#FECA57',
  income: '#43E97B',
  expense: '#FF6584',
  utang: '#FF9F43',
  piutang: '#38B2F8',
  white: '#FFFFFF',
  background: '#F8F9FF',
  card: '#FFFFFF',
  border: '#EEF0FF',
  text: '#2D3748',
  textSecondary: '#718096',
  textLight: '#A0AEC0',
  gradientIncome: ['#43E97B', '#38F9D7'],
  gradientExpense: ['#FF6584', '#FF9F43'],
  gradientDebt: ['#FF9F43', '#FECA57'],
  gradientReceivable: ['#38B2F8', '#6C63FF'],
  // overridden per theme:
  primary: '#6C63FF',
  primaryDark: '#5A52D5',
  gradientPrimary: ['#6C63FF', '#9B8FF7'],
};

export type ThemeName = 'purple' | 'blue' | 'green' | 'rose' | 'orange' | 'dark';

export const THEMES: Record<ThemeName, ThemeColors> = {
  purple: {
    ...BASE,
    primary: '#6C63FF',
    primaryDark: '#5A52D5',
    gradientPrimary: ['#6C63FF', '#9B8FF7'],
  },
  blue: {
    ...BASE,
    primary: '#0EA5E9',
    primaryDark: '#0284C7',
    gradientPrimary: ['#0EA5E9', '#38BDF8'],
    border: '#E0F2FE',
    background: '#F0F9FF',
  },
  green: {
    ...BASE,
    primary: '#10B981',
    primaryDark: '#059669',
    gradientPrimary: ['#10B981', '#34D399'],
    border: '#D1FAE5',
    background: '#F0FDF4',
  },
  rose: {
    ...BASE,
    primary: '#F43F5E',
    primaryDark: '#E11D48',
    gradientPrimary: ['#F43F5E', '#FB7185'],
    border: '#FFE4E6',
    background: '#FFF1F2',
  },
  orange: {
    ...BASE,
    primary: '#F97316',
    primaryDark: '#EA580C',
    gradientPrimary: ['#F97316', '#FB923C'],
    border: '#FFEDD5',
    background: '#FFF7ED',
  },
  dark: {
    ...BASE,
    primary: '#818CF8',
    primaryDark: '#6366F1',
    gradientPrimary: ['#4F46E5', '#818CF8'],
    white: '#1E293B',
    background: '#0F172A',
    card: '#1E293B',
    border: '#334155',
    text: '#F1F5F9',
    textSecondary: '#94A3B8',
    textLight: '#475569',
  },
};

export const THEME_META: Record<ThemeName, { label: string; color: string; emoji: string }> = {
  purple: { label: 'Purple', color: '#6C63FF', emoji: '💜' },
  blue:   { label: 'Blue',   color: '#0EA5E9', emoji: '💙' },
  green:  { label: 'Green',  color: '#10B981', emoji: '💚' },
  rose:   { label: 'Rose',   color: '#F43F5E', emoji: '🌸' },
  orange: { label: 'Orange', color: '#F97316', emoji: '🧡' },
  dark:   { label: 'Dark',   color: '#4F46E5', emoji: '🌙' },
};

interface ThemeContextType {
  theme: ThemeName;
  colors: ThemeColors;
  setTheme: (name: ThemeName) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'purple',
  colors: THEMES.purple,
  setTheme: () => {},
});

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<ThemeName>('purple');

  useEffect(() => {
    async function loadTheme() {
      const saved = await getSetting('theme') as ThemeName | null;
      if (saved && THEMES[saved]) setThemeState(saved);
    }
    loadTheme();
  }, []);

  const setTheme = async (name: ThemeName) => {
    setThemeState(name);
    await setSetting('theme', name);
  };

  return (
    <ThemeContext.Provider value={{ theme, colors: THEMES[theme], setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
