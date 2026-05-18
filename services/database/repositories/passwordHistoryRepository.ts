import { getDatabase } from '../index';
import { generateUUID, encrypt, decrypt } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type { PasswordHistoryEntry, PasswordHistoryRow, DecryptedPasswordHistoryEntry, EncryptedData } from '@/types';

function rowToEntry(row: PasswordHistoryRow): PasswordHistoryEntry {
  return {
    id: row.id,
    passwordId: row.password_id,
    passwordEncrypted: {
      ciphertext: row.password_encrypted,
      iv: row.password_iv,
      tag: row.password_tag,
    },
    changedAt: row.changed_at,
  };
}

export const passwordHistoryRepository = {
  /**
   * Add a password to history (called when password is changed)
   */
  async addToHistory(passwordId: string, encryptedPassword: EncryptedData): Promise<string> {
    const db = await getDatabase();
    const id = await generateUUID();

    await db.runAsync(
      `INSERT INTO password_history (id, password_id, password_encrypted, password_iv, password_tag)
       VALUES (?, ?, ?, ?, ?)`,
      [id, passwordId, encryptedPassword.ciphertext, encryptedPassword.iv, encryptedPassword.tag]
    );

    // Keep only last 10 history entries per password
    await db.runAsync(
      `DELETE FROM password_history WHERE password_id = ? AND id NOT IN (
        SELECT id FROM password_history WHERE password_id = ? ORDER BY changed_at DESC LIMIT 10
      )`,
      [passwordId, passwordId]
    );

    return id;
  },

  /**
   * Get password history for a password entry
   */
  async getHistory(passwordId: string): Promise<PasswordHistoryEntry[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<PasswordHistoryRow>(
      'SELECT * FROM password_history WHERE password_id = ? ORDER BY changed_at DESC',
      [passwordId]
    );

    return rows.map(rowToEntry);
  },

  /**
   * Get decrypted password history
   */
  async getDecryptedHistory(passwordId: string): Promise<DecryptedPasswordHistoryEntry[]> {
    const key = await getEncryptionKey();
    if (!key) {
      throw new Error('Vault is locked');
    }

    const history = await this.getHistory(passwordId);
    const decrypted: DecryptedPasswordHistoryEntry[] = [];

    for (const entry of history) {
      try {
        const password = await decrypt(entry.passwordEncrypted, key);
        decrypted.push({
          id: entry.id,
          passwordId: entry.passwordId,
          password,
          changedAt: entry.changedAt,
        });
      } catch (error) {
        console.error(`Failed to decrypt history entry ${entry.id}:`, error);
      }
    }

    return decrypted;
  },

  /**
   * Delete all history for a password
   */
  async deleteHistory(passwordId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM password_history WHERE password_id = ?', [passwordId]);
  },

  /**
   * Get history count for a password
   */
  async getHistoryCount(passwordId: string): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM password_history WHERE password_id = ?',
      [passwordId]
    );
    return result?.count ?? 0;
  },
};
