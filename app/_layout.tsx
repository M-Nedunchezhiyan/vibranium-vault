import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAuthStore, useSettingsStore } from '@/stores';
import { useTheme, useAutoLock } from '@/hooks';
import { LoadingSpinner } from '@/components/ui';

export default function RootLayout() {
  const { theme, isDark } = useTheme();
  const [isReady, setIsReady] = useState(false);

  const initializeAuth = useAuthStore((state) => state.initialize);
  const loadSettings = useSettingsStore((state) => state.loadSettings);

  // Initialize app on mount
  useEffect(() => {
    async function initialize() {
      try {
        await loadSettings();
        await initializeAuth();
      } catch (error) {
        console.error('Failed to initialize app:', error);
      } finally {
        setIsReady(true);
      }
    }

    initialize();
  }, []);

  // Auto-lock hook
  useAutoLock();

  // Only show loading spinner during initial app startup, not during auth operations
  if (!isReady) {
    return (
      <SafeAreaProvider>
        <PaperProvider theme={theme}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <LoadingSpinner fullScreen message="Initializing..." />
            <StatusBar style={isDark ? 'light' : 'dark'} />
          </GestureHandlerRootView>
        </PaperProvider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(main)" />
          </Stack>
          <StatusBar style={isDark ? 'light' : 'dark'} />
        </GestureHandlerRootView>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
