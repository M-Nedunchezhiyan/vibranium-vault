// Cryptographic constants
export const CRYPTO_CONFIG = {
  // PBKDF2 settings
  // Note: Lower iterations for JS-based PBKDF2 (async overhead is significant).
  // For production, use react-native-quick-crypto which has native PBKDF2 and can handle 100000+ iterations.
  PBKDF2_ITERATIONS: 1000,
  PBKDF2_KEY_LENGTH: 32,  // 256 bits
  SALT_LENGTH: 32,        // 256 bits

  // AES-GCM settings
  AES_KEY_LENGTH: 256,
  AES_IV_LENGTH: 12,      // 96 bits (recommended for GCM)
  AES_TAG_LENGTH: 16,     // 128 bits

  // Secure store keys
  SECURE_STORE_KEYS: {
    DERIVED_KEY: 'vault_derived_key',
    BIOMETRIC_KEY: 'vault_biometric_key',
    SESSION_ACTIVE: 'vault_session_active',
  },

  // Password generator character sets
  CHARSET: {
    UPPERCASE: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    LOWERCASE: 'abcdefghijklmnopqrstuvwxyz',
    NUMBERS: '0123456789',
    SYMBOLS: '!@#$%^&*()_+-=[]{}|;:,.<>?',
    AMBIGUOUS: 'lI1O0',
  },
} as const;
