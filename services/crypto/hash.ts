import * as Crypto from 'expo-crypto';

/**
 * Hash utilities for non-encryption purposes
 */

/**
 * Computes SHA-1 hash of a string (for HIBP API compatibility)
 */
export async function sha1(input: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA1,
    input,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
}

/**
 * Computes SHA-256 hash of a string
 */
export async function sha256(input: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    input,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
}

/**
 * Computes SHA-256 hash of bytes
 */
export async function sha256Bytes(input: Uint8Array): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    String.fromCharCode(...input),
    { encoding: Crypto.CryptoEncoding.HEX }
  );
}

/**
 * Computes SHA-512 hash of a string
 */
export async function sha512(input: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA512,
    input,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
}

/**
 * Computes a checksum for data integrity verification
 */
export async function computeChecksum(data: string): Promise<string> {
  return sha256(data);
}

/**
 * Verifies a checksum
 */
export async function verifyChecksum(data: string, expectedChecksum: string): Promise<boolean> {
  const computed = await computeChecksum(data);
  return constantTimeEqual(computed, expectedChecksum);
}

/**
 * Constant-time string comparison
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}
