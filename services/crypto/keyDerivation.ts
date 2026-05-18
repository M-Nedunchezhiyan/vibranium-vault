import * as Crypto from 'expo-crypto';
import { CRYPTO_CONFIG } from '@/constants/crypto';
import { generateSalt, bytesToBase64, base64ToBytes, bytesToHex } from './secureRandom';

/**
 * Derives a cryptographic key from a password using PBKDF2
 *
 * @param password - The master password
 * @param salt - Salt for key derivation (generated if not provided)
 * @returns Object containing the derived key and salt
 */
export async function deriveKey(
  password: string,
  salt?: Uint8Array
): Promise<{ key: Uint8Array; salt: Uint8Array }> {
  // Generate salt if not provided
  const useSalt = salt || await generateSalt();

  // Convert password to bytes
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);

  // Use PBKDF2 to derive key
  // expo-crypto doesn't have direct PBKDF2, so we implement it using digest
  const derivedKey = await pbkdf2(
    passwordBytes,
    useSalt,
    CRYPTO_CONFIG.PBKDF2_ITERATIONS,
    CRYPTO_CONFIG.PBKDF2_KEY_LENGTH
  );

  return {
    key: derivedKey,
    salt: useSalt,
  };
}

/**
 * PBKDF2 implementation using HMAC-SHA256
 */
async function pbkdf2(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  keyLength: number
): Promise<Uint8Array> {
  const hashLength = 32; // SHA-256 produces 32 bytes
  const numBlocks = Math.ceil(keyLength / hashLength);
  const derivedKey = new Uint8Array(numBlocks * hashLength);

  for (let blockNum = 1; blockNum <= numBlocks; blockNum++) {
    const block = await pbkdf2Block(password, salt, iterations, blockNum);
    derivedKey.set(block, (blockNum - 1) * hashLength);
  }

  return derivedKey.slice(0, keyLength);
}

/**
 * Computes a single PBKDF2 block
 */
async function pbkdf2Block(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  blockNum: number
): Promise<Uint8Array> {
  // INT(i) - 4 byte big-endian representation of block number
  const intBytes = new Uint8Array(4);
  intBytes[0] = (blockNum >> 24) & 0xff;
  intBytes[1] = (blockNum >> 16) & 0xff;
  intBytes[2] = (blockNum >> 8) & 0xff;
  intBytes[3] = blockNum & 0xff;

  // U1 = PRF(Password, Salt || INT(i))
  const u1Input = new Uint8Array(salt.length + 4);
  u1Input.set(salt, 0);
  u1Input.set(intBytes, salt.length);

  let u = await hmacSha256(password, u1Input);
  const result = new Uint8Array(u);

  // U2 = PRF(Password, U1), U3 = PRF(Password, U2), ...
  for (let i = 1; i < iterations; i++) {
    u = await hmacSha256(password, u);
    // XOR into result
    for (let j = 0; j < result.length; j++) {
      result[j] ^= u[j];
    }
  }

  return result;
}

/**
 * HMAC-SHA256 implementation
 */
async function hmacSha256(key: Uint8Array, message: Uint8Array): Promise<Uint8Array> {
  const blockSize = 64;

  // If key is longer than block size, hash it
  let processedKey = key;
  if (key.length > blockSize) {
    const hashHex = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      String.fromCharCode(...key),
      { encoding: Crypto.CryptoEncoding.HEX }
    );
    processedKey = hexToBytes(hashHex);
  }

  // Pad key to block size
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(processedKey, 0);

  // Create inner and outer padding
  const ipad = new Uint8Array(blockSize);
  const opad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    ipad[i] = paddedKey[i] ^ 0x36;
    opad[i] = paddedKey[i] ^ 0x5c;
  }

  // Inner hash: H(K XOR ipad || message)
  const innerInput = new Uint8Array(blockSize + message.length);
  innerInput.set(ipad, 0);
  innerInput.set(message, blockSize);

  const innerHashHex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    String.fromCharCode(...innerInput),
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const innerHash = hexToBytes(innerHashHex);

  // Outer hash: H(K XOR opad || inner_hash)
  const outerInput = new Uint8Array(blockSize + innerHash.length);
  outerInput.set(opad, 0);
  outerInput.set(innerHash, blockSize);

  const outerHashHex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    String.fromCharCode(...outerInput),
    { encoding: Crypto.CryptoEncoding.HEX }
  );

  return hexToBytes(outerHashHex);
}

// Helper to convert hex to bytes
function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Creates a verification hash from the derived key
 * This hash is stored in the database to verify the master password
 */
export async function createVerificationHash(derivedKey: Uint8Array): Promise<string> {
  const hashHex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    String.fromCharCode(...derivedKey),
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  return hashHex;
}

/**
 * Verifies a password against a stored hash
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
  salt: Uint8Array
): Promise<{ isValid: boolean; derivedKey: Uint8Array | null }> {
  const { key } = await deriveKey(password, salt);
  const hash = await createVerificationHash(key);

  if (hash === storedHash) {
    return { isValid: true, derivedKey: key };
  }

  return { isValid: false, derivedKey: null };
}

/**
 * Serializes a key for storage
 */
export function serializeKey(key: Uint8Array): string {
  return bytesToBase64(key);
}

/**
 * Deserializes a key from storage
 */
export function deserializeKey(serializedKey: string): Uint8Array {
  return base64ToBytes(serializedKey);
}
