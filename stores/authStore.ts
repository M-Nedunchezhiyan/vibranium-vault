import { create } from 'zustand';
import {
  isAppSetUp,
  createMasterPassword,
  unlockWithPassword,
  unlockWithBiometrics,
  enableBiometricUnlock,
  disableBiometricUnlock,
  isBiometricUnlockEnabled,
  getBiometricStatus,
  lockVault,
  isVaultUnlocked,
  changeMasterPassword,
  getLockoutInfo,
} from '@/services/auth';
import type { AuthState, LockoutInfo } from '@/types/auth';

interface AuthStore extends AuthState {
  // Actions
  initialize: () => Promise<void>;
  createMasterPassword: (password: string) => Promise<{ success: boolean; error?: string }>;
  unlockWithPassword: (password: string) => Promise<{ success: boolean; error?: string }>;
  unlockWithBiometrics: () => Promise<{ success: boolean; error?: string }>;
  enableBiometric: () => Promise<{ success: boolean; error?: string }>;
  disableBiometric: () => Promise<{ success: boolean; error?: string }>;
  changeMasterPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ success: boolean; error?: string }>;
  lock: () => Promise<void>;
  updateLastActivity: () => void;
  checkAutoLock: (timeoutMinutes: number) => boolean;
  getLockoutInfo: () => Promise<LockoutInfo>;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  // Initial state
  isUnlocked: false,
  isFirstTimeUser: true,
  isLoading: true,
  isBiometricEnabled: false,
  isBiometricAvailable: false,
  failedAttempts: 0,
  lockoutUntil: null,
  lastActivityTime: Date.now(),
  error: null,

  // Initialize auth state
  initialize: async () => {
    set({ isLoading: true, error: null });

    try {
      const [isSetUp, isUnlocked, biometricStatus, biometricEnabled] = await Promise.all([
        isAppSetUp(),
        isVaultUnlocked(),
        getBiometricStatus(),
        isBiometricUnlockEnabled(),
      ]);

      set({
        isFirstTimeUser: !isSetUp,
        isUnlocked,
        isBiometricAvailable: biometricStatus.isEnrolled,
        isBiometricEnabled: biometricEnabled,
        isLoading: false,
        lastActivityTime: Date.now(),
      });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to initialize',
      });
    }
  },

  // Create master password
  createMasterPassword: async (password: string) => {
    set({ isLoading: true, error: null });

    const result = await createMasterPassword(password);

    if (result.success) {
      set({
        isUnlocked: true,
        isFirstTimeUser: false,
        isLoading: false,
        lastActivityTime: Date.now(),
      });
    } else {
      set({
        isLoading: false,
        error: result.error,
      });
    }

    return result;
  },

  // Unlock with password
  unlockWithPassword: async (password: string) => {
    set({ isLoading: true, error: null });

    const result = await unlockWithPassword(password);

    if (result.success) {
      set({
        isUnlocked: true,
        failedAttempts: 0,
        lockoutUntil: null,
        isLoading: false,
        lastActivityTime: Date.now(),
      });
    } else {
      // Update lockout info
      const lockoutInfo = await getLockoutInfo();
      set({
        isLoading: false,
        error: result.error,
        failedAttempts: lockoutInfo.attempts,
        lockoutUntil: lockoutInfo.isLockedOut
          ? Date.now() + lockoutInfo.remainingTime * 1000
          : null,
      });
    }

    return result;
  },

  // Unlock with biometrics
  unlockWithBiometrics: async () => {
    set({ isLoading: true, error: null });

    const result = await unlockWithBiometrics();

    if (result.success) {
      set({
        isUnlocked: true,
        isLoading: false,
        lastActivityTime: Date.now(),
      });
    } else {
      set({
        isLoading: false,
        error: result.error,
      });
    }

    return result;
  },

  // Enable biometric
  enableBiometric: async () => {
    set({ isLoading: true, error: null });

    const result = await enableBiometricUnlock();

    if (result.success) {
      set({
        isBiometricEnabled: true,
        isLoading: false,
      });
    } else {
      set({
        isLoading: false,
        error: result.error,
      });
    }

    return result;
  },

  // Disable biometric
  disableBiometric: async () => {
    set({ isLoading: true, error: null });

    const result = await disableBiometricUnlock();

    if (result.success) {
      set({
        isBiometricEnabled: false,
        isLoading: false,
      });
    } else {
      set({
        isLoading: false,
        error: result.error,
      });
    }

    return result;
  },

  // Change master password
  changeMasterPassword: async (currentPassword: string, newPassword: string) => {
    set({ isLoading: true, error: null });

    const result = await changeMasterPassword(currentPassword, newPassword);

    set({
      isLoading: false,
      error: result.success ? null : result.error,
    });

    return result;
  },

  // Lock the vault
  lock: async () => {
    await lockVault();
    set({
      isUnlocked: false,
      lastActivityTime: Date.now(),
    });
  },

  // Update last activity time
  updateLastActivity: () => {
    set({ lastActivityTime: Date.now() });
  },

  // Check if should auto-lock
  checkAutoLock: (timeoutMinutes: number) => {
    if (timeoutMinutes === 0) return false; // Disabled

    const { lastActivityTime, isUnlocked } = get();
    if (!isUnlocked) return false;

    const timeoutMs = timeoutMinutes * 60 * 1000;
    const elapsed = Date.now() - lastActivityTime;

    return elapsed >= timeoutMs;
  },

  // Get lockout info
  getLockoutInfo: async () => {
    return getLockoutInfo();
  },

  // Clear error
  clearError: () => {
    set({ error: null });
  },
}));
