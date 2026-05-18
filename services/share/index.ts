import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { encrypt, decrypt, generateUUID, bytesToBase64 } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import { APP_CONFIG } from '@/constants/config';
import type { DecryptedPassword, EncryptedShareFile, SharePayload } from '@/types';

/**
 * Create an encrypted share file for a password
 */
export async function createShareFile(
  password: DecryptedPassword
): Promise<{ filePath: string; shareKey: string } | null> {
  try {
    const key = await getEncryptionKey();
    if (!key) {
      throw new Error('Vault is locked');
    }

    // Create share payload
    const payload: SharePayload = {
      version: 1,
      title: password.title,
      username: password.username,
      email: password.email,
      password: password.password,
      url: password.url,
      notes: password.notes,
      createdAt: new Date().toISOString(),
    };

    // Encrypt the payload
    const payloadJson = JSON.stringify(payload);
    const encrypted = await encrypt(payloadJson, key);

    // Create share file structure
    const shareFile: EncryptedShareFile = {
      version: 1,
      format: 'pvs',
      encrypted: {
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        tag: encrypted.tag,
      },
      metadata: {
        title: password.title,
        createdAt: new Date().toISOString(),
      },
    };

    // Generate file name
    const fileName = `${password.title.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}${APP_CONFIG.shareFileExtension}`;
    const filePath = `${FileSystem.cacheDirectory}${fileName}`;

    // Write file
    await FileSystem.writeAsStringAsync(filePath, JSON.stringify(shareFile, null, 2));

    // The share key is derived from the encryption - in this implementation,
    // we use the session key so recipients need the same vault to decrypt
    const shareKey = bytesToBase64(key);

    return { filePath, shareKey };
  } catch (error) {
    console.error('Failed to create share file:', error);
    return null;
  }
}

/**
 * Share a file using the native share dialog
 */
export async function shareFile(filePath: string): Promise<boolean> {
  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('Sharing is not available on this device');
    }

    await Sharing.shareAsync(filePath, {
      mimeType: 'application/json',
      dialogTitle: 'Share Password',
      UTI: 'public.json',
    });

    return true;
  } catch (error) {
    console.error('Failed to share file:', error);
    return false;
  }
}

/**
 * Import a password from a share file
 */
export async function importShareFile(
  filePath: string
): Promise<SharePayload | null> {
  try {
    const key = await getEncryptionKey();
    if (!key) {
      throw new Error('Vault is locked');
    }

    // Read file
    const content = await FileSystem.readAsStringAsync(filePath);
    const shareFile: EncryptedShareFile = JSON.parse(content);

    // Validate format
    if (shareFile.format !== 'pvs' || !shareFile.encrypted) {
      throw new Error('Invalid share file format');
    }

    // Decrypt payload
    const decryptedJson = await decrypt(
      {
        ciphertext: shareFile.encrypted.ciphertext,
        iv: shareFile.encrypted.iv,
        tag: shareFile.encrypted.tag,
      },
      key
    );

    const payload: SharePayload = JSON.parse(decryptedJson);

    return payload;
  } catch (error) {
    console.error('Failed to import share file:', error);
    return null;
  }
}

/**
 * Clean up temporary share files
 */
export async function cleanupShareFiles(): Promise<void> {
  try {
    const cacheDir = FileSystem.cacheDirectory;
    if (!cacheDir) return;

    const files = await FileSystem.readDirectoryAsync(cacheDir);
    const shareFiles = files.filter((f) => f.endsWith(APP_CONFIG.shareFileExtension));

    for (const file of shareFiles) {
      await FileSystem.deleteAsync(`${cacheDir}${file}`, { idempotent: true });
    }
  } catch (error) {
    console.error('Failed to cleanup share files:', error);
  }
}
