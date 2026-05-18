import { useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useAuthStore, useSettingsStore } from '@/stores';

export function useAutoLock() {
  const { isUnlocked, lock, updateLastActivity, checkAutoLock } = useAuthStore();
  const autoLockTimeout = useSettingsStore((state) => state.autoLockTimeout);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  // Handle app state changes (background/foreground)
  const handleAppStateChange = useCallback(
    (nextAppState: AppStateStatus) => {
      // Lock when going to background (if enabled and unlocked)
      if (
        appStateRef.current === 'active' &&
        nextAppState.match(/inactive|background/) &&
        isUnlocked &&
        autoLockTimeout > 0
      ) {
        // For immediate lock on background, uncomment:
        // lock();
      }

      // Update activity when coming to foreground
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === 'active' &&
        isUnlocked
      ) {
        // Check if should auto-lock based on timeout
        if (checkAutoLock(autoLockTimeout)) {
          lock();
        } else {
          updateLastActivity();
        }
      }

      appStateRef.current = nextAppState;
    },
    [isUnlocked, autoLockTimeout, lock, updateLastActivity, checkAutoLock]
  );

  // Set up app state listener
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [handleAppStateChange]);

  // Set up periodic auto-lock check
  useEffect(() => {
    if (!isUnlocked || autoLockTimeout === 0) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Check every minute
    intervalRef.current = setInterval(() => {
      if (checkAutoLock(autoLockTimeout)) {
        lock();
      }
    }, 60000); // Check every minute

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isUnlocked, autoLockTimeout, checkAutoLock, lock]);

  // Function to manually trigger activity update
  const recordActivity = useCallback(() => {
    if (isUnlocked) {
      updateLastActivity();
    }
  }, [isUnlocked, updateLastActivity]);

  return {
    recordActivity,
    autoLockTimeout,
  };
}
