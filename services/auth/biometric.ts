import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { CRYPTO_CONFIG } from '@/constants/crypto';

export interface BiometricStatus {
  isAvailable: boolean;
  biometricTypes: LocalAuthentication.AuthenticationType[];
  isEnrolled: boolean;
}

/**
 * Check if biometric authentication is available on the device
 */
export async function getBiometricStatus(): Promise<BiometricStatus> {
  const isAvailable = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  const biometricTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();

  return {
    isAvailable,
    biometricTypes,
    isEnrolled: isAvailable && isEnrolled,
  };
}

/**
 * Get human-readable name for biometric type
 */
export function getBiometricTypeName(types: LocalAuthentication.AuthenticationType[]): string {
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
    return 'Face ID';
  }
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
    return 'Fingerprint';
  }
  if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
    return 'Iris';
  }
  return 'Biometric';
}

/**
 * Authenticate using biometrics
 */
export async function authenticateWithBiometrics(
  promptMessage: string = 'Authenticate to unlock your vault'
): Promise<{ success: boolean; error?: string }> {
  try {
    const status = await getBiometricStatus();

    if (!status.isEnrolled) {
      return {
        success: false,
        error: 'Biometric authentication is not set up on this device',
      };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancel',
      disableDeviceFallback: true, // Don't fall back to PIN/password
      fallbackLabel: '', // Hide fallback option
    });

    if (result.success) {
      return { success: true };
    }

    return {
      success: false,
      error: result.error || 'Authentication failed',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Biometric authentication failed',
    };
  }
}

/**
 * Store the encryption key protected by biometrics
 * This allows unlocking the vault with biometrics instead of master password
 */
export async function storeBiometricKey(key: string): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(
      CRYPTO_CONFIG.SECURE_STORE_KEYS.BIOMETRIC_KEY,
      key,
      {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
        requireAuthentication: true,
        authenticationPrompt: 'Authenticate to enable biometric unlock',
      }
    );
    return true;
  } catch (error) {
    console.error('Failed to store biometric key:', error);
    return false;
  }
}

/**
 * Retrieve the encryption key using biometric authentication
 */
export async function getBiometricKey(): Promise<string | null> {
  try {
    const key = await SecureStore.getItemAsync(
      CRYPTO_CONFIG.SECURE_STORE_KEYS.BIOMETRIC_KEY,
      {
        requireAuthentication: true,
        authenticationPrompt: 'Authenticate to unlock your vault',
      }
    );
    return key;
  } catch (error) {
    console.error('Failed to get biometric key:', error);
    return null;
  }
}

/**
 * Remove the biometric key (disable biometric unlock)
 */
export async function removeBiometricKey(): Promise<boolean> {
  try {
    await SecureStore.deleteItemAsync(CRYPTO_CONFIG.SECURE_STORE_KEYS.BIOMETRIC_KEY);
    return true;
  } catch (error) {
    console.error('Failed to remove biometric key:', error);
    return false;
  }
}

/**
 * Check if biometric key is stored
 */
export async function hasBiometricKey(): Promise<boolean> {
  try {
    // Try to check without authentication first
    // This is a workaround since SecureStore doesn't have a "exists" method
    const key = await SecureStore.getItemAsync(
      CRYPTO_CONFIG.SECURE_STORE_KEYS.BIOMETRIC_KEY
    );
    return key !== null;
  } catch {
    // If it fails, it might be because authentication is required
    // In that case, we assume the key exists
    return true;
  }
}
