import { useColorScheme } from 'react-native';
import { useSettingsStore } from '@/stores';
import { lightTheme, darkTheme } from '@/constants/theme';
import type { MD3Theme } from 'react-native-paper';

export function useTheme(): {
  theme: MD3Theme;
  isDark: boolean;
  colorScheme: 'light' | 'dark';
} {
  const systemColorScheme = useColorScheme();
  const themeSetting = useSettingsStore((state) => state.theme);

  // Determine actual color scheme based on setting
  let colorScheme: 'light' | 'dark';
  if (themeSetting === 'system') {
    colorScheme = systemColorScheme === 'dark' ? 'dark' : 'light';
  } else {
    colorScheme = themeSetting;
  }

  const isDark = colorScheme === 'dark';
  const theme = isDark ? darkTheme : lightTheme;

  return {
    theme,
    isDark,
    colorScheme,
  };
}
