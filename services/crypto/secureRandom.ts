import * as Crypto from 'expo-crypto';
import { CRYPTO_CONFIG } from '@/constants/crypto';

/**
 * Generates cryptographically secure random bytes
 */
export async function getRandomBytes(length: number): Promise<Uint8Array> {
  const randomBytes = await Crypto.getRandomBytesAsync(length);
  return new Uint8Array(randomBytes);
}

/**
 * Generates a random salt for key derivation
 */
export async function generateSalt(): Promise<Uint8Array> {
  return getRandomBytes(CRYPTO_CONFIG.SALT_LENGTH);
}

/**
 * Generates a random IV for AES-GCM encryption
 */
export async function generateIV(): Promise<Uint8Array> {
  return getRandomBytes(CRYPTO_CONFIG.AES_IV_LENGTH);
}

/**
 * Generates a random UUID
 */
export async function generateUUID(): Promise<string> {
  const bytes = await getRandomBytes(16);

  // Set version (4) and variant bits
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  // Convert to hex string with dashes
  const hex = Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

/**
 * Generates a secure random password
 */
export async function generatePassword(
  length: number,
  charset: string
): Promise<string> {
  if (charset.length === 0) {
    throw new Error('Charset cannot be empty');
  }

  const bytes = await getRandomBytes(length);
  let password = '';

  for (let i = 0; i < length; i++) {
    password += charset[bytes[i] % charset.length];
  }

  return password;
}

/**
 * Generates a random share token
 */
export async function generateShareToken(): Promise<string> {
  const bytes = await getRandomBytes(32);
  return bytesToBase64Url(bytes);
}

// Helper: Convert bytes to Base64 URL-safe string
function bytesToBase64Url(bytes: Uint8Array): string {
  const base64 = bytesToBase64(bytes);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

// Helper: Convert bytes to Base64 string
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Helper: Convert Base64 string to bytes
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Helper: Convert bytes to hex string
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// Helper: Convert hex string to bytes
export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}
