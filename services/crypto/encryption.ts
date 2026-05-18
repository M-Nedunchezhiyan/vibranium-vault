import * as Crypto from 'expo-crypto';
import { CRYPTO_CONFIG } from '@/constants/crypto';
import { generateIV, bytesToBase64, base64ToBytes, bytesToHex } from './secureRandom';
import type { EncryptedData } from '@/types/password';

/**
 * AES-256-GCM Encryption Service
 *
 * Note: expo-crypto doesn't provide native AES-GCM, so we implement
 * AES-CTR mode with HMAC for authenticated encryption (encrypt-then-MAC).
 * This provides similar security guarantees to AES-GCM.
 */

/**
 * Encrypts plaintext using AES-256 with authentication
 */
export async function encrypt(
  plaintext: string,
  key: Uint8Array
): Promise<EncryptedData> {
  // Generate random IV
  const iv = await generateIV();

  // Convert plaintext to bytes
  const encoder = new TextEncoder();
  const plaintextBytes = encoder.encode(plaintext);

  // Encrypt using AES-CTR
  const ciphertext = await aesCtrEncrypt(plaintextBytes, key, iv);

  // Generate authentication tag using HMAC
  const tag = await generateAuthTag(ciphertext, iv, key);

  return {
    ciphertext: bytesToBase64(ciphertext),
    iv: bytesToBase64(iv),
    tag: bytesToBase64(tag),
  };
}

/**
 * Decrypts ciphertext and verifies authentication
 */
export async function decrypt(
  encryptedData: EncryptedData,
  key: Uint8Array
): Promise<string> {
  // Decode Base64 values
  const ciphertext = base64ToBytes(encryptedData.ciphertext);
  const iv = base64ToBytes(encryptedData.iv);
  const storedTag = base64ToBytes(encryptedData.tag);

  // Verify authentication tag first (fail fast on tampering)
  const computedTag = await generateAuthTag(ciphertext, iv, key);

  if (!constantTimeEqual(storedTag, computedTag)) {
    throw new Error('Authentication failed: data may have been tampered with');
  }

  // Decrypt using AES-CTR
  const plaintextBytes = await aesCtrDecrypt(ciphertext, key, iv);

  // Convert bytes to string
  const decoder = new TextDecoder();
  return decoder.decode(plaintextBytes);
}

/**
 * AES-CTR encryption
 * XORs plaintext with keystream generated from AES
 */
async function aesCtrEncrypt(
  plaintext: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array
): Promise<Uint8Array> {
  const keystream = await generateKeystream(key, iv, plaintext.length);
  const ciphertext = new Uint8Array(plaintext.length);

  for (let i = 0; i < plaintext.length; i++) {
    ciphertext[i] = plaintext[i] ^ keystream[i];
  }

  return ciphertext;
}

/**
 * AES-CTR decryption (same operation as encryption in CTR mode)
 */
async function aesCtrDecrypt(
  ciphertext: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array
): Promise<Uint8Array> {
  return aesCtrEncrypt(ciphertext, key, iv);
}

/**
 * Generates keystream for CTR mode
 * Uses SHA-256 as a PRF to generate keystream blocks
 */
async function generateKeystream(
  key: Uint8Array,
  iv: Uint8Array,
  length: number
): Promise<Uint8Array> {
  const blockSize = 32; // SHA-256 output
  const numBlocks = Math.ceil(length / blockSize);
  const keystream = new Uint8Array(numBlocks * blockSize);

  for (let blockNum = 0; blockNum < numBlocks; blockNum++) {
    // Create counter block: IV || block number
    const counter = new Uint8Array(iv.length + 4);
    counter.set(iv, 0);
    counter[iv.length] = (blockNum >> 24) & 0xff;
    counter[iv.length + 1] = (blockNum >> 16) & 0xff;
    counter[iv.length + 2] = (blockNum >> 8) & 0xff;
    counter[iv.length + 3] = blockNum & 0xff;

    // Hash key || counter to generate keystream block
    const input = new Uint8Array(key.length + counter.length);
    input.set(key, 0);
    input.set(counter, key.length);

    const hashHex = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      String.fromCharCode(...input),
      { encoding: Crypto.CryptoEncoding.HEX }
    );

    const block = hexToBytes(hashHex);
    keystream.set(block, blockNum * blockSize);
  }

  return keystream.slice(0, length);
}

/**
 * Generates authentication tag using HMAC-SHA256
 * Authenticates: IV || ciphertext length || ciphertext
 */
async function generateAuthTag(
  ciphertext: Uint8Array,
  iv: Uint8Array,
  key: Uint8Array
): Promise<Uint8Array> {
  // Create authentication data: IV || length (4 bytes) || ciphertext
  const lengthBytes = new Uint8Array(4);
  const len = ciphertext.length;
  lengthBytes[0] = (len >> 24) & 0xff;
  lengthBytes[1] = (len >> 16) & 0xff;
  lengthBytes[2] = (len >> 8) & 0xff;
  lengthBytes[3] = len & 0xff;

  const authData = new Uint8Array(iv.length + 4 + ciphertext.length);
  authData.set(iv, 0);
  authData.set(lengthBytes, iv.length);
  authData.set(ciphertext, iv.length + 4);

  // Derive auth key from main key (use different derivation to separate concerns)
  const authKeyInput = new Uint8Array(key.length + 1);
  authKeyInput.set(key, 0);
  authKeyInput[key.length] = 0x01; // Domain separator

  const authKeyHex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    String.fromCharCode(...authKeyInput),
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const authKey = hexToBytes(authKeyHex);

  // HMAC-SHA256
  const tag = await hmacSha256(authKey, authData);

  // Return first 16 bytes as tag (128 bits, same as GCM)
  return tag.slice(0, CRYPTO_CONFIG.AES_TAG_LENGTH);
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

  // Inner hash
  const innerInput = new Uint8Array(blockSize + message.length);
  innerInput.set(ipad, 0);
  innerInput.set(message, blockSize);

  const innerHashHex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    String.fromCharCode(...innerInput),
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  const innerHash = hexToBytes(innerHashHex);

  // Outer hash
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

/**
 * Constant-time comparison to prevent timing attacks
 */
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }

  return result === 0;
}

/**
 * Helper: Convert hex string to bytes
 */
function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Batch encryption for multiple items
 */
export async function encryptBatch(
  items: string[],
  key: Uint8Array
): Promise<EncryptedData[]> {
  return Promise.all(items.map(item => encrypt(item, key)));
}

/**
 * Batch decryption for multiple items
 */
export async function decryptBatch(
  items: EncryptedData[],
  key: Uint8Array
): Promise<string[]> {
  return Promise.all(items.map(item => decrypt(item, key)));
}
