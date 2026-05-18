import { getDatabase } from '../index';
import { generateUUID } from '@/services/crypto';
import type { Tag, TagWithCount, TagRow } from '@/types';

function rowToTag(row: TagRow): Tag {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    createdAt: row.created_at,
  };
}

export const tagRepository = {
  /**
   * Create a new tag
   */
  async create(name: string, color?: string): Promise<string> {
    const db = await getDatabase();
    const id = await generateUUID();

    await db.runAsync(
      'INSERT INTO tags (id, name, color) VALUES (?, ?, ?)',
      [id, name, color || '#6366f1']
    );

    return id;
  },

  /**
   * Get all tags
   */
  async findAll(): Promise<Tag[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<TagRow>('SELECT * FROM tags ORDER BY name');
    return rows.map(rowToTag);
  },

  /**
   * Get all tags with password count
   */
  async findAllWithCount(): Promise<TagWithCount[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<TagRow & { password_count: number }>(
      `SELECT t.*, COUNT(pt.password_id) as password_count
       FROM tags t
       LEFT JOIN password_tags pt ON t.id = pt.tag_id
       GROUP BY t.id
       ORDER BY t.name`
    );

    return rows.map(row => ({
      ...rowToTag(row),
      passwordCount: row.password_count,
    }));
  },

  /**
   * Get a tag by ID
   */
  async findById(id: string): Promise<Tag | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<TagRow>('SELECT * FROM tags WHERE id = ?', [id]);
    return row ? rowToTag(row) : null;
  },

  /**
   * Get a tag by name
   */
  async findByName(name: string): Promise<Tag | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<TagRow>('SELECT * FROM tags WHERE name = ?', [name]);
    return row ? rowToTag(row) : null;
  },

  /**
   * Get tags for a password
   */
  async findByPasswordId(passwordId: string): Promise<Tag[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<TagRow>(
      `SELECT t.* FROM tags t
       INNER JOIN password_tags pt ON t.id = pt.tag_id
       WHERE pt.password_id = ?
       ORDER BY t.name`,
      [passwordId]
    );
    return rows.map(rowToTag);
  },

  /**
   * Update a tag
   */
  async update(id: string, data: { name?: string; color?: string }): Promise<void> {
    const db = await getDatabase();
    const updates: string[] = [];
    const values: string[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }

    if (data.color !== undefined) {
      updates.push('color = ?');
      values.push(data.color);
    }

    if (updates.length === 0) return;

    values.push(id);
    await db.runAsync(`UPDATE tags SET ${updates.join(', ')} WHERE id = ?`, values);
  },

  /**
   * Delete a tag
   */
  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM tags WHERE id = ?', [id]);
  },

  /**
   * Add a tag to a password
   */
  async addTagToPassword(passwordId: string, tagId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'INSERT OR IGNORE INTO password_tags (password_id, tag_id) VALUES (?, ?)',
      [passwordId, tagId]
    );
  },

  /**
   * Remove a tag from a password
   */
  async removeTagFromPassword(passwordId: string, tagId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'DELETE FROM password_tags WHERE password_id = ? AND tag_id = ?',
      [passwordId, tagId]
    );
  },

  /**
   * Set tags for a password (replace all existing)
   */
  async setPasswordTags(passwordId: string, tagIds: string[]): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      // Remove existing tags
      await db.runAsync('DELETE FROM password_tags WHERE password_id = ?', [passwordId]);
      // Add new tags
      for (const tagId of tagIds) {
        await db.runAsync(
          'INSERT INTO password_tags (password_id, tag_id) VALUES (?, ?)',
          [passwordId, tagId]
        );
      }
    });
  },

  /**
   * Get passwords by tag
   */
  async getPasswordIdsByTag(tagId: string): Promise<string[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ password_id: string }>(
      'SELECT password_id FROM password_tags WHERE tag_id = ?',
      [tagId]
    );
    return rows.map(r => r.password_id);
  },

  /**
   * Check if tag name exists
   */
  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    const db = await getDatabase();
    let query = 'SELECT COUNT(*) as count FROM tags WHERE name = ?';
    const params: string[] = [name];

    if (excludeId) {
      query += ' AND id != ?';
      params.push(excludeId);
    }

    const result = await db.getFirstAsync<{ count: number }>(query, params);
    return (result?.count ?? 0) > 0;
  },
};
