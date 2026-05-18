export interface User {
  id: string;
  masterPasswordHash: string;
  salt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthState {
  isUnlocked: boolean;
  isFirstTimeUser: boolean;
  isLoading: boolean;
  isBiometricEnabled: boolean;
  isBiometricAvailable: boolean;
  failedAttempts: number;
  lockoutUntil: number | null;
  lastActivityTime: number;
  error: string | null;
}

export interface LockoutInfo {
  isLockedOut: boolean;
  remainingTime: number;  // seconds
  attempts: number;
  maxAttempts: number;
}

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000;  // 5 minutes
