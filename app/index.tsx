import { useEffect } from 'react';
import { Redirect } from 'expo-router';
import { useAuthStore } from '@/stores';
import { LoadingSpinner } from '@/components/ui';

export default function Index() {
  const { isFirstTimeUser, isUnlocked, isLoading } = useAuthStore();

  if (isLoading) {
    return <LoadingSpinner fullScreen message="Loading..." />;
  }

  // First time user - go to onboarding
  if (isFirstTimeUser) {
    return <Redirect href="/(auth)/onboarding" />;
  }

  // Vault is unlocked - go to main app
  if (isUnlocked) {
    return <Redirect href="/(main)/(tabs)/vault" />;
  }

  // Vault is locked - go to unlock screen
  return <Redirect href="/(auth)/unlock" />;
}
