import { Stack } from 'expo-router';
import { useTheme } from '@/hooks';

export default function AuthLayout() {
  const { theme } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="create-master" />
      <Stack.Screen name="unlock" />
    </Stack>
  );
}
