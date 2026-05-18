import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import type { MD3Theme } from 'react-native-paper';

// Vibranium Vault — Black Panther / Wakandan color palette
export const VIBRANIUM = {
  // Core purple spectrum
  glowBright: '#C084FC',      // Vibranium bright glow
  glow: '#A855F7',            // Vibranium glow
  royal: '#7C3AED',           // Royal Wakandan purple
  deep: '#6D28D9',            // Deep vibranium
  dark: '#4C1D95',            // Dark purple

  // Backgrounds
  void: '#05020D',            // Near-black void
  abyss: '#0A0514',           // App background dark
  cavern: '#110A24',          // Card surface
  chamber: '#1A1133',         // Surface variant

  // Silvers (Wakandan tech)
  silverBright: '#E2E8F0',
  silver: '#CBD5E1',
  silverMid: '#94A3B8',
  silverDim: '#64748B',

  // Wakandan gold accent
  gold: '#F59E0B',
  goldLight: '#FCD34D',

  // Semantic
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',
  info: '#818CF8',
};

const customColors = {
  primary: VIBRANIUM.glow,
  primaryDark: VIBRANIUM.royal,
  secondary: VIBRANIUM.glowBright,
  success: VIBRANIUM.success,
  warning: VIBRANIUM.warning,
  error: VIBRANIUM.error,
  info: VIBRANIUM.info,
};

// Light theme (silver/purple Wakandan look)
export const lightTheme: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: customColors.primary,
    primaryContainer: '#EDE9FE',
    secondary: customColors.secondary,
    secondaryContainer: '#F3E8FF',
    error: customColors.error,
    background: '#F5F3FF',
    surface: '#FFFFFF',
    surfaceVariant: '#EDE9FE',
    onBackground: '#1E0A3C',
    onSurface: '#2D1B4E',
    onSurfaceVariant: '#5B21B6',
    outline: '#C4B5FD',
    outlineVariant: '#DDD6FE',
    inversePrimary: VIBRANIUM.glowBright,
  },
};

// Dark theme (deep Vibranium / Wakandan tech look)
export const darkTheme: MD3Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: VIBRANIUM.glow,
    primaryContainer: VIBRANIUM.dark,
    secondary: VIBRANIUM.glowBright,
    secondaryContainer: '#2D1B4E',
    tertiary: VIBRANIUM.gold,
    error: customColors.error,
    background: VIBRANIUM.abyss,
    surface: VIBRANIUM.cavern,
    surfaceVariant: VIBRANIUM.chamber,
    onBackground: VIBRANIUM.silverBright,
    onSurface: VIBRANIUM.silver,
    onSurfaceVariant: VIBRANIUM.silverMid,
    outline: '#3B2563',
    outlineVariant: '#2D1B4E',
    inversePrimary: VIBRANIUM.royal,
    elevation: {
      ...MD3DarkTheme.colors.elevation,
      level0: 'transparent',
      level1: '#120820',
      level2: '#1A1133',
      level3: '#1E1440',
      level4: '#221750',
      level5: '#271A5E',
    },
  },
};

// Password strength colors
export const STRENGTH_COLORS = {
  'very-weak': '#EF4444',
  'weak': '#F97316',
  'fair': '#EAB308',
  'strong': '#22C55E',
  'very-strong': '#10B981',
} as const;

// Vibranium-themed category colors
export const CATEGORY_DEFAULT_COLORS = [
  VIBRANIUM.glow,    '#C084FC', '#E879F9', '#D946EF',
  VIBRANIUM.gold,    '#34D399', '#38BDF8', '#818CF8',
  '#F472B6',         VIBRANIUM.royal,    '#A3E635', '#FB923C',
] as const;
