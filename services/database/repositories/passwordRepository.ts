import { getDatabase } from '../index';
import { generateUUID } from '@/services/crypto';
import type { PasswordEntry, EncryptedData, PasswordRow } from '@/types';

function rowToPasswordEntry(row: PasswordRow): PasswordEntry {
  return {
    id: row.id,
    title: row.title,
    username: row.username,
    email: row.email,
    passwordEncrypted: {
      ciphertext: row.password_encrypted,
      iv: row.password_iv,
      tag: row.password_tag,
    },
    url: row.url,
    notesEncrypted: row.notes_encrypted
      ? {
          ciphertext: row.notes_encrypted,
          iv: row.notes_iv!,
          tag: row.notes_tag!,
        }
      : null,
    categoryId: row.category_id,
    isFavorite: row.is_favorite === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const passwordRepository = {
  /**
   * Create a new password entry
   */
  async create(data: {
    title: string;
    username?: string | null;
    email?: string | null;
    passwordEncrypted: EncryptedData;
    url?: string | null;
    notesEncrypted?: EncryptedData | null;
    categoryId?: string | null;
    isFavorite?: boolean;
  }): Promise<string> {
    const db = await getDatabase();
    const id = await generateUUID();
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO passwords (
        id, title, username, email,
        password_encrypted, password_iv, password_tag,
        url, notes_encrypted, notes_iv, notes_tag,
        category_id, is_favorite, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.title,
        data.username ?? null,
        data.email ?? null,
        data.passwordEncrypted.ciphertext,
        data.passwordEncrypted.iv,
        data.passwordEncrypted.tag,
        data.url ?? null,
        data.notesEncrypted?.ciphertext ?? null,
        data.notesEncrypted?.iv ?? null,
        data.notesEncrypted?.tag ?? null,
        data.categoryId ?? null,
        data.isFavorite ? 1 : 0,
        now,
        now,
      ]
    );

    return id;
  },

  /**
   * Get a password by ID
   */
  async findById(id: string): Promise<PasswordEntry | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<PasswordRow>(
      'SELECT * FROM passwords WHERE id = ?',
      [id]
    );

    if (!row) {
      return null;
    }

    return rowToPasswordEntry(row);
  },

  /**
   * Get all passwords
   */
  async findAll(): Promise<PasswordEntry[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<PasswordRow>(
      'SELECT * FROM passwords ORDER BY updated_at DESC'
    );

    return rows.map(rowToPasswordEntry);
  },

  /**
   * Get passwords by category
   */
  async findByCategory(categoryId: string): Promise<PasswordEntry[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<PasswordRow>(
      'SELECT * FROM passwords WHERE category_id = ? ORDER BY title',
      [categoryId]
    );

    return rows.map(rowToPasswordEntry);
  },

  /**
   * Get favorite passwords
   */
  async findFavorites(): Promise<PasswordEntry[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<PasswordRow>(
      'SELECT * FROM passwords WHERE is_favorite = 1 ORDER BY title'
    );

    return rows.map(rowToPasswordEntry);
  },

  /**
   * Search passwords using full-text search
   */
  async search(query: string): Promise<PasswordEntry[]> {
    const db = await getDatabase();

    // Use FTS5 for search
    const rows = await db.getAllAsync<PasswordRow>(
      `SELECT p.* FROM passwords p
       INNER JOIN passwords_fts fts ON p.id = fts.id
       WHERE passwords_fts MATCH ?
       ORDER BY rank`,
      [`${query}*`]
    );

    return rows.map(rowToPasswordEntry);
  },

  /**
   * Update a password
   */
  async update(
    id: string,
    data: {
      title?: string;
      username?: string | null;
      email?: string | null;
      passwordEncrypted?: EncryptedData;
      url?: string | null;
      notesEncrypted?: EncryptedData | null;
      categoryId?: string | null;
      isFavorite?: boolean;
    }
  ): Promise<void> {
    const db = await getDatabase();
    const now = new Date().toISOString();

    const updates: string[] = [];
    const values: (string | number | null)[] = [];

    if (data.title !== undefined) {
      updates.push('title = ?');
      values.push(data.title);
    }

    if (data.username !== undefined) {
      updates.push('username = ?');
      values.push(data.username);
    }

    if (data.email !== undefined) {
      updates.push('email = ?');
      values.push(data.email);
    }

    if (data.passwordEncrypted !== undefined) {
      updates.push('password_encrypted = ?, password_iv = ?, password_tag = ?');
      values.push(
        data.passwordEncrypted.ciphertext,
        data.passwordEncrypted.iv,
        data.passwordEncrypted.tag
      );
    }

    if (data.url !== undefined) {
      updates.push('url = ?');
      values.push(data.url);
    }

    if (data.notesEncrypted !== undefined) {
      updates.push('notes_encrypted = ?, notes_iv = ?, notes_tag = ?');
      values.push(
        data.notesEncrypted?.ciphertext ?? null,
        data.notesEncrypted?.iv ?? null,
        data.notesEncrypted?.tag ?? null
      );
    }

    if (data.categoryId !== undefined) {
      updates.push('category_id = ?');
      values.push(data.categoryId);
    }

    if (data.isFavorite !== undefined) {
      updates.push('is_favorite = ?');
      values.push(data.isFavorite ? 1 : 0);
    }

    if (updates.length === 0) {
      return;
    }

    updates.push('updated_at = ?');
    values.push(now);
    values.push(id);

    await db.runAsync(
      `UPDATE passwords SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
  },

  /**
   * Toggle favorite status
   */
  async toggleFavorite(id: string): Promise<boolean> {
    const db = await getDatabase();
    const now = new Date().toISOString();

    const current = await db.getFirstAsync<{ is_favorite: number }>(
      'SELECT is_favorite FROM passwords WHERE id = ?',
      [id]
    );

    if (!current) {
      throw new Error('Password not found');
    }

    const newValue = current.is_favorite === 1 ? 0 : 1;

    await db.runAsync(
      'UPDATE passwords SET is_favorite = ?, updated_at = ? WHERE id = ?',
      [newValue, now, id]
    );

    return newValue === 1;
  },

  /**
   * Delete a password
   */
  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM passwords WHERE id = ?', [id]);
  },

  /**
   * Delete all passwords by category
   */
  async deleteByCategory(categoryId: string): Promise<number> {
    const db = await getDatabase();
    const result = await db.runAsync(
      'DELETE FROM passwords WHERE category_id = ?',
      [categoryId]
    );
    return result.changes;
  },

  /**
   * Get password count
   */
  async count(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM passwords'
    );
    return result?.count ?? 0;
  },

  /**
   * Get password count by category
   */
  async countByCategory(categoryId: string): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM passwords WHERE category_id = ?',
      [categoryId]
    );
    return result?.count ?? 0;
  },
};
