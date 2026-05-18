import { getDatabase } from '../index';
import { generateUUID, bytesToBase64 } from '@/services/crypto';
import type { User, UserRow } from '@/types';

function rowToUser(row: UserRow): User {
  return {
    id: row.id,
    masterPasswordHash: row.master_password_hash,
    salt: row.salt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const userRepository = {
  /**
   * Create a new user with master password
   */
  async create(masterPasswordHash: string, salt: Uint8Array): Promise<User> {
    const db = await getDatabase();
    const id = await generateUUID();
    const saltBase64 = bytesToBase64(salt);
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO users (id, master_password_hash, salt, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      [id, masterPasswordHash, saltBase64, now, now]
    );

    return {
      id,
      masterPasswordHash,
      salt: saltBase64,
      createdAt: now,
      updatedAt: now,
    };
  },

  /**
   * Get the user (there should only be one)
   */
  async get(): Promise<User | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<UserRow>('SELECT * FROM users LIMIT 1');

    if (!row) {
      return null;
    }

    return rowToUser(row);
  },

  /**
   * Update master password hash
   */
  async updateMasterPassword(userId: string, masterPasswordHash: string, salt: Uint8Array): Promise<void> {
    const db = await getDatabase();
    const saltBase64 = bytesToBase64(salt);
    const now = new Date().toISOString();

    await db.runAsync(
      `UPDATE users SET master_password_hash = ?, salt = ?, updated_at = ? WHERE id = ?`,
      [masterPasswordHash, saltBase64, now, userId]
    );
  },

  /**
   * Check if a user exists
   */
  async exists(): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM users'
    );
    return (result?.count ?? 0) > 0;
  },

  /**
   * Delete the user (factory reset)
   */
  async delete(userId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM users WHERE id = ?', [userId]);
  },
};
