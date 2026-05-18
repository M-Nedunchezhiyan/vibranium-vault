import { encrypt, decrypt, generateUUID, bytesToBase64, base64ToBytes } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type { DecryptedPassword, SharePayload } from '@/types';

// QR code has limited capacity, so we use a compact format
// Maximum recommended QR code data: ~2KB for reliable scanning
const MAX_QR_DATA_SIZE = 2000;

export interface QRShareData {
  v: number;           // Version
  t: string;           // Title
  u?: string;          // Username
  e?: string;          // Email
  p: string;           // Password (encrypted)
  r?: string;          // URL
  n?: string;          // Notes (truncated)
  iv: string;          // Initialization vector
  tag: string;         // Auth tag
  exp?: number;        // Expiration timestamp
}

/**
 * Generate QR code data for a password
 * The data is encrypted with a one-time key that is displayed separately
 */
export async function generateQRShareData(
  password: DecryptedPassword,
  options: {
    includeNotes?: boolean;
    expirationMinutes?: number;
  } = {}
): Promise<{ qrData: string; shareKey: string } | null> {
  try {
    const key = await getEncryptionKey();
    if (!key) {
      throw new Error('Vault is locked');
    }

    // Generate a one-time share key
    const shareKeyBytes = new Uint8Array(16);
    crypto.getRandomValues(shareKeyBytes);
    const shareKey = bytesToBase64(shareKeyBytes);

    // Create share payload
    const payload: SharePayload = {
      version: 1,
      title: password.title,
      username: password.username,
      email: password.email,
      password: password.password,
      url: password.url,
      notes: options.includeNotes ? (password.notes?.substring(0, 200) ?? null) : null,
      createdAt: new Date().toISOString(),
    };

    // Encrypt the payload with the share key
    const payloadJson = JSON.stringify(payload);
    const encrypted = await encrypt(payloadJson, shareKeyBytes);

    // Create compact QR data
    const qrShareData: QRShareData = {
      v: 1,
      t: password.title,
      u: password.username || undefined,
      e: password.email || undefined,
      p: encrypted.ciphertext,
      r: password.url || undefined,
      iv: encrypted.iv,
      tag: encrypted.tag,
    };

    if (options.expirationMinutes) {
      qrShareData.exp = Date.now() + options.expirationMinutes * 60 * 1000;
    }

    const qrData = JSON.stringify(qrShareData);

    // Check size limit
    if (qrData.length > MAX_QR_DATA_SIZE) {
      // Remove optional fields to reduce size
      delete qrShareData.n;
      delete qrShareData.e;
      delete qrShareData.r;

      const reducedData = JSON.stringify(qrShareData);
      if (reducedData.length > MAX_QR_DATA_SIZE) {
        throw new Error('Password data too large for QR code');
      }
      return { qrData: reducedData, shareKey };
    }

    return { qrData, shareKey };
  } catch (error) {
    console.error('Failed to generate QR share data:', error);
    return null;
  }
}

/**
 * Parse and decrypt QR code data
 */
export async function parseQRShareData(
  qrData: string,
  shareKey: string
): Promise<SharePayload | null> {
  try {
    const data: QRShareData = JSON.parse(qrData);

    // Check version
    if (data.v !== 1) {
      throw new Error('Unsupported QR code version');
    }

    // Check expiration
    if (data.exp && Date.now() > data.exp) {
      throw new Error('This shared password has expired');
    }

    // Decrypt the password
    const shareKeyBytes = base64ToBytes(shareKey);
    const decryptedJson = await decrypt(
      {
        ciphertext: data.p,
        iv: data.iv,
        tag: data.tag,
      },
      shareKeyBytes
    );

    const payload: SharePayload = JSON.parse(decryptedJson);

    return payload;
  } catch (error) {
    console.error('Failed to parse QR share data:', error);
    return null;
  }
}

/**
 * Generate a simple QR code URL (for sharing URLs only, no encryption)
 */
export function generateURLQRData(url: string): string {
  return url;
}

/**
 * Check if data is a valid SecureVault QR share
 */
export function isSecureVaultQR(data: string): boolean {
  try {
    const parsed = JSON.parse(data);
    return parsed.v === 1 && parsed.p && parsed.iv && parsed.tag;
  } catch {
    return false;
  }
}
