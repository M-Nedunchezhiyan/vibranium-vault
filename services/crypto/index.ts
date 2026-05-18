/**
 * Crypto Service - Main entry point for all cryptographic operations
 *
 * Security Architecture:
 * - PBKDF2-SHA256 with 100,000 iterations for key derivation
 * - AES-256 with CTR mode + HMAC-SHA256 for authenticated encryption
 * - Cryptographically secure random number generation
 */

export {
  // Secure random
  getRandomBytes,
  generateSalt,
  generateIV,
  generateUUID,
  generatePassword,
  generateShareToken,
  bytesToBase64,
  base64ToBytes,
  bytesToHex,
  hexToBytes,
} from './secureRandom';

export {
  // Key derivation
  deriveKey,
  createVerificationHash,
  verifyPassword,
  serializeKey,
  deserializeKey,
} from './keyDerivation';

export {
  // Encryption
  encrypt,
  decrypt,
  encryptBatch,
  decryptBatch,
} from './encryption';

export {
  // Hashing
  sha1,
  sha256,
  sha256Bytes,
  sha512,
  computeChecksum,
  verifyChecksum,
} from './hash';

// Re-export types
export type { EncryptedData } from '@/types/password';
