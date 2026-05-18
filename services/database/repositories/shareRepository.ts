import { getDatabase } from '../index';
import { generateUUID } from '@/services/crypto';
import type { SharedPassword, EncryptedData, SharedPasswordRow } from '@/types';

function rowToSharedPassword(row: SharedPasswordRow): SharedPassword {
  return {
    id: row.id,
    passwordId: row.password_id,
    shareKeyEncrypted: {
      ciphertext: row.share_key_encrypted,
      iv: row.share_key_iv,
      tag: row.share_key_tag,
    },
    expiresAt: row.expires_at,
    maxViews: row.max_views,
    currentViews: row.current_views,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

export const shareRepository = {
  /**
   * Create a new share entry
   */
  async create(data: {
    passwordId: string;
    shareKeyEncrypted: EncryptedData;
    expiresAt?: string | null;
    maxViews?: number | null;
  }): Promise<string> {
    const db = await getDatabase();
    const id = await generateUUID();
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO shared_passwords (
        id, password_id, share_key_encrypted, share_key_iv, share_key_tag,
        expires_at, max_views, current_views, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?)`,
      [
        id,
        data.passwordId,
        data.shareKeyEncrypted.ciphertext,
        data.shareKeyEncrypted.iv,
        data.shareKeyEncrypted.tag,
        data.expiresAt ?? null,
        data.maxViews ?? null,
        now,
      ]
    );

    return id;
  },

  /**
   * Get a share by ID
   */
  async findById(id: string): Promise<SharedPassword | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<SharedPasswordRow>(
      'SELECT * FROM shared_passwords WHERE id = ?',
      [id]
    );

    if (!row) {
      return null;
    }

    return rowToSharedPassword(row);
  },

  /**
   * Get all shares for a password
   */
  async findByPasswordId(passwordId: string): Promise<SharedPassword[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<SharedPasswordRow>(
      'SELECT * FROM shared_passwords WHERE password_id = ? ORDER BY created_at DESC',
      [passwordId]
    );

    return rows.map(rowToSharedPassword);
  },

  /**
   * Get all active shares
   */
  async findAllActive(): Promise<SharedPassword[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<SharedPasswordRow>(
      `SELECT * FROM shared_passwords
       WHERE is_active = 1
       AND (expires_at IS NULL OR expires_at > datetime('now'))
       ORDER BY created_at DESC`
    );

    return rows.map(rowToSharedPassword);
  },

  /**
   * Increment view count
   */
  async incrementViewCount(id: string): Promise<{ currentViews: number; isValid: boolean }> {
    const db = await getDatabase();

    const share = await db.getFirstAsync<{
      current_views: number;
      max_views: number | null;
      expires_at: string | null;
      is_active: number;
    }>('SELECT current_views, max_views, expires_at, is_active FROM shared_passwords WHERE id = ?', [id]);

    if (!share || share.is_active !== 1) {
      return { currentViews: 0, isValid: false };
    }

    // Check expiration
    if (share.expires_at && new Date(share.expires_at) < new Date()) {
      await this.deactivate(id);
      return { currentViews: share.current_views, isValid: false };
    }

    // Check view limit
    if (share.max_views !== null && share.current_views >= share.max_views) {
      await this.deactivate(id);
      return { currentViews: share.current_views, isValid: false };
    }

    // Increment view count
    const newViewCount = share.current_views + 1;
    await db.runAsync(
      'UPDATE shared_passwords SET current_views = ? WHERE id = ?',
      [newViewCount, id]
    );

    // Deactivate if max views reached
    if (share.max_views !== null && newViewCount >= share.max_views) {
      await this.deactivate(id);
    }

    return { currentViews: newViewCount, isValid: true };
  },

  /**
   * Deactivate a share
   */
  async deactivate(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'UPDATE shared_passwords SET is_active = 0 WHERE id = ?',
      [id]
    );
  },

  /**
   * Delete a share
   */
  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM shared_passwords WHERE id = ?', [id]);
  },

  /**
   * Delete all shares for a password
   */
  async deleteByPasswordId(passwordId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM shared_passwords WHERE password_id = ?', [passwordId]);
  },

  /**
   * Clean up expired shares
   */
  async cleanupExpired(): Promise<number> {
    const db = await getDatabase();
    const result = await db.runAsync(
      `UPDATE shared_passwords SET is_active = 0
       WHERE is_active = 1 AND expires_at IS NOT NULL AND expires_at < datetime('now')`
    );
    return result.changes;
  },
};
