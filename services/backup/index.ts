import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { encrypt, decrypt, computeChecksum, verifyChecksum, bytesToBase64, generateUUID } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import { exportDatabaseData, passwordRepository, categoryRepository, settingsRepository, getDatabase } from '@/services/database';
import { backupRepository } from '@/services/database/repositories/backupRepository';
import { APP_CONFIG } from '@/constants/config';
import type { BackupFile, BackupFileMetadata, RestoreOptions, PasswordRow, CategoryRow } from '@/types';

const APP_VERSION = '1.0.0';

/**
 * Create a backup of the vault
 */
export async function createBackup(): Promise<{
  filePath: string;
  fileName: string;
} | null> {
  const backupId = await backupRepository.create({
    backupType: 'manual',
    status: 'in_progress',
  });

  try {
    const key = await getEncryptionKey();
    if (!key) {
      throw new Error('Vault is locked');
    }

    // Export data
    const data = await exportDatabaseData();

    // Stringify and compute checksum of original data
    const passwordsJson = JSON.stringify(data.passwords);
    const categoriesJson = JSON.stringify(data.categories);
    const settingsJson = JSON.stringify(data.settings);

    const combinedData = passwordsJson + categoriesJson + settingsJson;
    const checksum = await computeChecksum(combinedData);

    // Encrypt each section
    const encryptedPasswords = await encrypt(passwordsJson, key);
    const encryptedCategories = await encrypt(categoriesJson, key);
    const encryptedSettings = await encrypt(settingsJson, key);

    // Create backup file
    const metadata: BackupFileMetadata = {
      version: 1,
      format: 'pvb',
      appVersion: APP_VERSION,
      createdAt: new Date().toISOString(),
      encryption: {
        algorithm: 'AES-256-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations: 100000,
        salt: bytesToBase64(new Uint8Array(32)), // Placeholder - actual salt is in user record
      },
      stats: {
        passwordCount: (data.passwords as unknown[]).length,
        categoryCount: (data.categories as unknown[]).length,
      },
    };

    const backupFile: BackupFile = {
      metadata,
      data: {
        passwords: JSON.stringify(encryptedPasswords),
        categories: JSON.stringify(encryptedCategories),
        settings: JSON.stringify(encryptedSettings),
      },
      checksum,
    };

    // Generate file name
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `SecureVault_Backup_${timestamp}${APP_CONFIG.backupFileExtension}`;
    const filePath = `${FileSystem.documentDirectory}${fileName}`;

    // Write file
    await FileSystem.writeAsStringAsync(filePath, JSON.stringify(backupFile, null, 2));

    // Get file info
    const fileInfo = await FileSystem.getInfoAsync(filePath);
    const fileSize = (fileInfo as { size?: number }).size || 0;

    // Update backup history
    await backupRepository.updateStatus(backupId, 'success');

    // Create success record
    await backupRepository.create({
      backupType: 'manual',
      fileName,
      fileSize,
      status: 'success',
    });

    return { filePath, fileName };
  } catch (error) {
    console.error('Failed to create backup:', error);
    await backupRepository.updateStatus(
      backupId,
      'failed',
      error instanceof Error ? error.message : 'Unknown error'
    );
    return null;
  }
}

/**
 * Share a backup file
 */
export async function shareBackup(filePath: string): Promise<boolean> {
  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('Sharing is not available on this device');
    }

    await Sharing.shareAsync(filePath, {
      mimeType: 'application/json',
      dialogTitle: 'Save Backup',
      UTI: 'public.json',
    });

    return true;
  } catch (error) {
    console.error('Failed to share backup:', error);
    return false;
  }
}

/**
 * Pick a backup file from the device
 */
export async function pickBackupFile(): Promise<{ success: boolean; filePath?: string; error?: string }> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { success: false, error: 'No file selected' };
    }

    const file = result.assets[0];

    // Validate file extension
    if (!file.name.endsWith(APP_CONFIG.backupFileExtension) && !file.name.endsWith('.json')) {
      return { success: false, error: 'Invalid backup file type' };
    }

    return { success: true, filePath: file.uri };
  } catch (error) {
    console.error('Failed to pick backup file:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to pick file',
    };
  }
}

/**
 * Preview a backup file without restoring
 */
export async function previewBackup(filePath: string): Promise<{
  success: boolean;
  metadata?: BackupFileMetadata;
  error?: string;
}> {
  try {
    const content = await FileSystem.readAsStringAsync(filePath);
    const backupFile: BackupFile = JSON.parse(content);

    if (backupFile.metadata.format !== 'pvb') {
      return { success: false, error: 'Invalid backup file format' };
    }

    return { success: true, metadata: backupFile.metadata };
  } catch (error) {
    console.error('Failed to preview backup:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to read backup file',
    };
  }
}

/**
 * Restore from a backup file
 */
export async function restoreFromBackup(
  filePath: string,
  options: RestoreOptions = {
    mode: 'replace',
    includePasswords: true,
    includeCategories: true,
    includeSettings: true,
  }
): Promise<{ success: boolean; error?: string; stats?: { passwords: number; categories: number } }> {
  try {
    const key = await getEncryptionKey();
    if (!key) {
      return { success: false, error: 'Vault is locked' };
    }

    // Read backup file
    const content = await FileSystem.readAsStringAsync(filePath);
    const backupFile: BackupFile = JSON.parse(content);

    // Validate format
    if (backupFile.metadata.format !== 'pvb') {
      return { success: false, error: 'Invalid backup file format' };
    }

    // Decrypt data
    const encryptedPasswords = JSON.parse(backupFile.data.passwords);
    const encryptedCategories = JSON.parse(backupFile.data.categories);
    const encryptedSettings = JSON.parse(backupFile.data.settings);

    const passwordsJson = await decrypt(encryptedPasswords, key);
    const categoriesJson = await decrypt(encryptedCategories, key);
    const settingsJson = await decrypt(encryptedSettings, key);

    // Verify checksum
    const combinedData = passwordsJson + categoriesJson + settingsJson;
    const isValid = await verifyChecksum(combinedData, backupFile.checksum);

    if (!isValid) {
      return { success: false, error: 'Backup file is corrupted or was modified' };
    }

    // Parse decrypted data
    const passwords: PasswordRow[] = JSON.parse(passwordsJson);
    const categories: CategoryRow[] = JSON.parse(categoriesJson);
    const settings: Record<string, string> = JSON.parse(settingsJson);

    const db = await getDatabase();

    // Start restore process
    await db.withTransactionAsync(async () => {
      // Restore categories first (passwords depend on them)
      if (options.includeCategories) {
        if (options.mode === 'replace') {
          // Delete non-default categories
          await db.runAsync('DELETE FROM categories WHERE is_default = 0');
        }

        for (const category of categories) {
          if (category.is_default === 1) continue; // Skip default categories

          if (options.mode === 'merge') {
            // Check if category with same name exists
            const existing = await db.getFirstAsync<{ id: string }>(
              'SELECT id FROM categories WHERE name = ?',
              [category.name]
            );
            if (existing) continue; // Skip if exists
          }

          const newId = await generateUUID();
          await db.runAsync(
            `INSERT INTO categories (id, name, icon, color, is_default, sort_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [newId, category.name, category.icon, category.color, 0, category.sort_order, category.created_at]
          );
        }
      }

      // Restore passwords
      if (options.includePasswords) {
        if (options.mode === 'replace') {
          await db.runAsync('DELETE FROM passwords');
        }

        for (const password of passwords) {
          if (options.mode === 'merge') {
            // Check if password with same title exists
            const existing = await db.getFirstAsync<{ id: string }>(
              'SELECT id FROM passwords WHERE title = ?',
              [password.title]
            );
            if (existing) continue; // Skip if exists
          }

          // Find category ID (may have changed if merged)
          let categoryId = password.category_id;
          if (categoryId && options.includeCategories) {
            const category = categories.find(c => c.id === categoryId);
            if (category) {
              const existingCategory = await db.getFirstAsync<{ id: string }>(
                'SELECT id FROM categories WHERE name = ?',
                [category.name]
              );
              categoryId = existingCategory?.id || null;
            }
          }

          const newId = await generateUUID();
          await db.runAsync(
            `INSERT INTO passwords (
              id, title, username, email,
              password_encrypted, password_iv, password_tag,
              url, notes_encrypted, notes_iv, notes_tag,
              category_id, is_favorite, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              newId,
              password.title,
              password.username,
              password.email,
              password.password_encrypted,
              password.password_iv,
              password.password_tag,
              password.url,
              password.notes_encrypted,
              password.notes_iv,
              password.notes_tag,
              categoryId,
              password.is_favorite,
              password.created_at,
              password.updated_at,
            ]
          );
        }
      }

      // Restore settings
      if (options.includeSettings) {
        for (const [key, value] of Object.entries(settings)) {
          // Skip certain settings that shouldn't be restored
          if (['googleDriveConnected', 'lastBackupDate'].includes(key)) continue;

          await db.runAsync(
            `INSERT INTO settings (key, value) VALUES (?, ?)
             ON CONFLICT(key) DO UPDATE SET value = ?`,
            [key, value, value]
          );
        }
      }
    });

    return {
      success: true,
      stats: {
        passwords: passwords.length,
        categories: categories.filter(c => c.is_default !== 1).length,
      },
    };
  } catch (error) {
    console.error('Failed to restore backup:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to restore backup',
    };
  }
}

/**
 * List available local backups
 */
export async function listLocalBackups(): Promise<
  { fileName: string; filePath: string; modifiedTime: number }[]
> {
  try {
    const docDir = FileSystem.documentDirectory;
    if (!docDir) return [];

    const files = await FileSystem.readDirectoryAsync(docDir);
    const backupFiles = files.filter((f) => f.endsWith(APP_CONFIG.backupFileExtension));

    const backups = await Promise.all(
      backupFiles.map(async (fileName) => {
        const filePath = `${docDir}${fileName}`;
        const info = await FileSystem.getInfoAsync(filePath);
        return {
          fileName,
          filePath,
          modifiedTime: (info as { modificationTime?: number }).modificationTime || 0,
        };
      })
    );

    // Sort by modification time (newest first)
    return backups.sort((a, b) => b.modifiedTime - a.modifiedTime);
  } catch (error) {
    console.error('Failed to list backups:', error);
    return [];
  }
}

/**
 * Delete a local backup
 */
export async function deleteLocalBackup(filePath: string): Promise<boolean> {
  try {
    await FileSystem.deleteAsync(filePath, { idempotent: true });
    return true;
  } catch (error) {
    console.error('Failed to delete backup:', error);
    return false;
  }
}

// Re-export Google Drive functions
export {
  authenticateWithGoogle,
  isGoogleDriveConnected,
  disconnectGoogleDrive,
  uploadToGoogleDrive,
  listGoogleDriveBackups,
  downloadFromGoogleDrive,
  deleteFromGoogleDrive,
} from './googleDrive';
