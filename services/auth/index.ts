import * as SecureStore from 'expo-secure-store';
import { CRYPTO_CONFIG } from '@/constants/crypto';
import {
  deriveKey,
  createVerificationHash,
  verifyPassword,
  serializeKey,
  deserializeKey,
  base64ToBytes,
} from '@/services/crypto';
import { userRepository } from '@/services/database';
import {
  getBiometricStatus,
  authenticateWithBiometrics,
  storeBiometricKey,
  getBiometricKey,
  removeBiometricKey,
  hasBiometricKey,
  getBiometricTypeName,
} from './biometric';
import {
  getLockoutInfo,
  recordFailedAttempt,
  resetLockout,
  isLockedOut,
} from './lockout';

export {
  getBiometricStatus,
  getBiometricTypeName,
  authenticateWithBiometrics,
  getLockoutInfo,
  isLockedOut,
};

export interface AuthResult {
  success: boolean;
  error?: string;
}

/**
 * Check if a user has been created (app has been set up)
 */
export async function isAppSetUp(): Promise<boolean> {
  return userRepository.exists();
}

/**
 * Create the master password for first-time setup
 */
export async function createMasterPassword(password: string): Promise<AuthResult> {
  try {
    // Check if user already exists
    const exists = await userRepository.exists();
    if (exists) {
      return { success: false, error: 'Master password already exists' };
    }

    // Derive key from password
    const { key, salt } = await deriveKey(password);

    // Create verification hash
    const hash = await createVerificationHash(key);

    // Store user in database
    await userRepository.create(hash, salt);

    // Store derived key in SecureStore for the session
    await storeSessionKey(key);

    return { success: true };
  } catch (error) {
    console.error('Failed to create master password:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create master password',
    };
  }
}

/**
 * Unlock the vault with master password
 */
export async function unlockWithPassword(password: string): Promise<AuthResult> {
  try {
    // Check lockout
    if (await isLockedOut()) {
      const info = await getLockoutInfo();
      return {
        success: false,
        error: `Too many failed attempts. Try again in ${formatTime(info.remainingTime)}.`,
      };
    }

    // Get user
    const user = await userRepository.get();
    if (!user) {
      return { success: false, error: 'No master password has been set' };
    }

    // Verify password
    const salt = base64ToBytes(user.salt);
    const { isValid, derivedKey } = await verifyPassword(
      password,
      user.masterPasswordHash,
      salt
    );

    if (!isValid || !derivedKey) {
      // Record failed attempt
      const lockoutInfo = await recordFailedAttempt();
      const remaining = lockoutInfo.maxAttempts - lockoutInfo.attempts;

      if (lockoutInfo.isLockedOut) {
        return {
          success: false,
          error: `Too many failed attempts. Try again in ${formatTime(lockoutInfo.remainingTime)}.`,
        };
      }

      return {
        success: false,
        error: `Incorrect password. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`,
      };
    }

    // Reset lockout on success
    await resetLockout();

    // Store derived key for the session
    await storeSessionKey(derivedKey);

    return { success: true };
  } catch (error) {
    console.error('Failed to unlock with password:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to unlock vault',
    };
  }
}

/**
 * Unlock the vault with biometrics
 */
export async function unlockWithBiometrics(): Promise<AuthResult> {
  try {
    // Check if biometric key exists
    const hasKey = await hasBiometricKey();
    if (!hasKey) {
      return {
        success: false,
        error: 'Biometric unlock is not set up',
      };
    }

    // Get the key (this will trigger biometric prompt)
    const serializedKey = await getBiometricKey();
    if (!serializedKey) {
      return {
        success: false,
        error: 'Biometric authentication failed',
      };
    }

    // Store in session
    const key = deserializeKey(serializedKey);
    await storeSessionKey(key);

    return { success: true };
  } catch (error) {
    console.error('Failed to unlock with biometrics:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Biometric authentication failed',
    };
  }
}

/**
 * Enable biometric unlock
 * Must be called when vault is already unlocked
 */
export async function enableBiometricUnlock(): Promise<AuthResult> {
  try {
    // Check if biometrics are available
    const status = await getBiometricStatus();
    if (!status.isEnrolled) {
      return {
        success: false,
        error: 'Biometric authentication is not available or not set up on this device',
      };
    }

    // Get current session key
    const key = await getSessionKey();
    if (!key) {
      return {
        success: false,
        error: 'Vault is not unlocked',
      };
    }

    // Store key with biometric protection
    const serializedKey = serializeKey(key);
    const stored = await storeBiometricKey(serializedKey);

    if (!stored) {
      return {
        success: false,
        error: 'Failed to enable biometric unlock',
      };
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to enable biometric unlock:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to enable biometric unlock',
    };
  }
}

/**
 * Disable biometric unlock
 */
export async function disableBiometricUnlock(): Promise<AuthResult> {
  try {
    const removed = await removeBiometricKey();
    if (!removed) {
      return {
        success: false,
        error: 'Failed to disable biometric unlock',
      };
    }
    return { success: true };
  } catch (error) {
    console.error('Failed to disable biometric unlock:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to disable biometric unlock',
    };
  }
}

/**
 * Check if biometric unlock is enabled
 */
export async function isBiometricUnlockEnabled(): Promise<boolean> {
  return hasBiometricKey();
}

/**
 * Change the master password
 * Requires current password verification and re-encryption of all data
 */
export async function changeMasterPassword(
  currentPassword: string,
  newPassword: string
): Promise<AuthResult> {
  try {
    // Get user
    const user = await userRepository.get();
    if (!user) {
      return { success: false, error: 'No master password has been set' };
    }

    // Verify current password
    const salt = base64ToBytes(user.salt);
    const { isValid } = await verifyPassword(
      currentPassword,
      user.masterPasswordHash,
      salt
    );

    if (!isValid) {
      return { success: false, error: 'Current password is incorrect' };
    }

    // Derive new key
    const { key: newKey, salt: newSalt } = await deriveKey(newPassword);
    const newHash = await createVerificationHash(newKey);

    // Update user with new password
    await userRepository.updateMasterPassword(user.id, newHash, newSalt);

    // Update session key
    await storeSessionKey(newKey);

    // Update biometric key if enabled
    if (await hasBiometricKey()) {
      const serializedKey = serializeKey(newKey);
      await storeBiometricKey(serializedKey);
    }

    // Note: Password re-encryption would happen in the vault store
    // as it has access to all passwords

    return { success: true };
  } catch (error) {
    console.error('Failed to change master password:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to change master password',
    };
  }
}

/**
 * Lock the vault (clear session)
 */
export async function lockVault(): Promise<void> {
  await clearSessionKey();
}

/**
 * Check if vault is unlocked
 */
export async function isVaultUnlocked(): Promise<boolean> {
  const key = await getSessionKey();
  return key !== null;
}

/**
 * Get the current encryption key for the session
 */
export async function getEncryptionKey(): Promise<Uint8Array | null> {
  return getSessionKey();
}

// Private helpers

async function storeSessionKey(key: Uint8Array): Promise<void> {
  const serialized = serializeKey(key);
  await SecureStore.setItemAsync(CRYPTO_CONFIG.SECURE_STORE_KEYS.DERIVED_KEY, serialized);
}

async function getSessionKey(): Promise<Uint8Array | null> {
  const serialized = await SecureStore.getItemAsync(
    CRYPTO_CONFIG.SECURE_STORE_KEYS.DERIVED_KEY
  );
  if (!serialized) {
    return null;
  }
  return deserializeKey(serialized);
}

async function clearSessionKey(): Promise<void> {
  await SecureStore.deleteItemAsync(CRYPTO_CONFIG.SECURE_STORE_KEYS.DERIVED_KEY);
}

function formatTime(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} second${seconds !== 1 ? 's' : ''}`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
}
