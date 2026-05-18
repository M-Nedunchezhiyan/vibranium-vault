import * as SecureStore from 'expo-secure-store';
import { STORAGE_KEYS } from '@/constants/storage';
import { MAX_FAILED_ATTEMPTS, LOCKOUT_DURATION_MS } from '@/types/auth';
import type { LockoutInfo } from '@/types/auth';

/**
 * Get current lockout status
 */
export async function getLockoutInfo(): Promise<LockoutInfo> {
  const attemptsStr = await SecureStore.getItemAsync(STORAGE_KEYS.FAILED_ATTEMPTS);
  const lockoutUntilStr = await SecureStore.getItemAsync(STORAGE_KEYS.LOCKOUT_UNTIL);

  const attempts = attemptsStr ? parseInt(attemptsStr, 10) : 0;
  const lockoutUntil = lockoutUntilStr ? parseInt(lockoutUntilStr, 10) : 0;
  const now = Date.now();

  // Check if lockout has expired
  if (lockoutUntil > 0 && lockoutUntil <= now) {
    // Lockout expired, reset attempts
    await resetLockout();
    return {
      isLockedOut: false,
      remainingTime: 0,
      attempts: 0,
      maxAttempts: MAX_FAILED_ATTEMPTS,
    };
  }

  const isLockedOut = lockoutUntil > now;
  const remainingTime = isLockedOut ? Math.ceil((lockoutUntil - now) / 1000) : 0;

  return {
    isLockedOut,
    remainingTime,
    attempts,
    maxAttempts: MAX_FAILED_ATTEMPTS,
  };
}

/**
 * Record a failed login attempt
 * Returns lockout info after recording the attempt
 */
export async function recordFailedAttempt(): Promise<LockoutInfo> {
  const attemptsStr = await SecureStore.getItemAsync(STORAGE_KEYS.FAILED_ATTEMPTS);
  const currentAttempts = attemptsStr ? parseInt(attemptsStr, 10) : 0;
  const newAttempts = currentAttempts + 1;

  await SecureStore.setItemAsync(STORAGE_KEYS.FAILED_ATTEMPTS, newAttempts.toString());

  // Check if we should lock out
  if (newAttempts >= MAX_FAILED_ATTEMPTS) {
    const lockoutUntil = Date.now() + LOCKOUT_DURATION_MS;
    await SecureStore.setItemAsync(STORAGE_KEYS.LOCKOUT_UNTIL, lockoutUntil.toString());

    return {
      isLockedOut: true,
      remainingTime: Math.ceil(LOCKOUT_DURATION_MS / 1000),
      attempts: newAttempts,
      maxAttempts: MAX_FAILED_ATTEMPTS,
    };
  }

  return {
    isLockedOut: false,
    remainingTime: 0,
    attempts: newAttempts,
    maxAttempts: MAX_FAILED_ATTEMPTS,
  };
}

/**
 * Reset lockout state (called after successful login or lockout expiry)
 */
export async function resetLockout(): Promise<void> {
  await SecureStore.deleteItemAsync(STORAGE_KEYS.FAILED_ATTEMPTS);
  await SecureStore.deleteItemAsync(STORAGE_KEYS.LOCKOUT_UNTIL);
}

/**
 * Check if currently locked out
 */
export async function isLockedOut(): Promise<boolean> {
  const info = await getLockoutInfo();
  return info.isLockedOut;
}

/**
 * Get remaining lockout time in seconds
 */
export async function getRemainingLockoutTime(): Promise<number> {
  const info = await getLockoutInfo();
  return info.remainingTime;
}

/**
 * Get remaining attempts before lockout
 */
export async function getRemainingAttempts(): Promise<number> {
  const info = await getLockoutInfo();
  return Math.max(0, MAX_FAILED_ATTEMPTS - info.attempts);
}
