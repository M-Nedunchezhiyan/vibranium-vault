import { getDatabase } from '../index';
import { encrypt, decrypt, generateUUID } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type {
  SecureNote,
  DecryptedSecureNote,
  SecureNoteRow,
  CreateSecureNoteDTO,
} from '@/types';

function rowToSecureNote(row: SecureNoteRow): SecureNote {
  return {
    id: row.id,
    title: row.title,
    contentEncrypted: {
      ciphertext: row.content_encrypted,
      iv: row.content_iv,
      tag: row.content_tag,
    },
    categoryId: row.category_id,
    color: row.color,
    isPinned: row.is_pinned === 1,
    isFavorite: row.is_favorite === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const secureNoteRepository = {
  async findAll(): Promise<DecryptedSecureNote[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const rows = await db.getAllAsync<SecureNoteRow>(
      'SELECT * FROM secure_notes ORDER BY is_pinned DESC, updated_at DESC'
    );

    const decrypted: DecryptedSecureNote[] = [];
    for (const row of rows) {
      try {
        const note = rowToSecureNote(row);
        const content = await decrypt(note.contentEncrypted, key);

        // Get tags for this note
        const tagRows = await db.getAllAsync<{ tag_id: string }>(
          'SELECT tag_id FROM secure_note_tags WHERE note_id = ?',
          [note.id]
        );

        decrypted.push({
          id: note.id,
          title: note.title,
          content,
          categoryId: note.categoryId,
          color: note.color,
          isPinned: note.isPinned,
          isFavorite: note.isFavorite,
          createdAt: note.createdAt,
          updatedAt: note.updatedAt,
          tagIds: tagRows.map((r: { tag_id: string }) => r.tag_id),
        });
      } catch (error) {
        console.error('Failed to decrypt note:', row.id, error);
      }
    }

    return decrypted;
  },

  async findById(id: string): Promise<DecryptedSecureNote | null> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const row = await db.getFirstAsync<SecureNoteRow>(
      'SELECT * FROM secure_notes WHERE id = ?',
      [id]
    );

    if (!row) return null;

    const note = rowToSecureNote(row);
    const content = await decrypt(note.contentEncrypted, key);

    const tagRows = await db.getAllAsync<{ tag_id: string }>(
      'SELECT tag_id FROM secure_note_tags WHERE note_id = ?',
      [id]
    );

    return {
      id: note.id,
      title: note.title,
      content,
      categoryId: note.categoryId,
      color: note.color,
      isPinned: note.isPinned,
      isFavorite: note.isFavorite,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      tagIds: tagRows.map((r: { tag_id: string }) => r.tag_id),
    };
  },

  async findByCategory(categoryId: string): Promise<DecryptedSecureNote[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const rows = await db.getAllAsync<SecureNoteRow>(
      'SELECT * FROM secure_notes WHERE category_id = ? ORDER BY is_pinned DESC, updated_at DESC',
      [categoryId]
    );

    const decrypted: DecryptedSecureNote[] = [];
    for (const row of rows) {
      try {
        const note = rowToSecureNote(row);
        const content = await decrypt(note.contentEncrypted, key);
        decrypted.push({
          id: note.id,
          title: note.title,
          content,
          categoryId: note.categoryId,
          color: note.color,
          isPinned: note.isPinned,
          isFavorite: note.isFavorite,
          createdAt: note.createdAt,
          updatedAt: note.updatedAt,
        });
      } catch (error) {
        console.error('Failed to decrypt note:', row.id, error);
      }
    }

    return decrypted;
  },

  async search(query: string): Promise<DecryptedSecureNote[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    // Search by title only (content is encrypted)
    const rows = await db.getAllAsync<SecureNoteRow>(
      `SELECT * FROM secure_notes
       WHERE title LIKE ?
       ORDER BY is_pinned DESC, updated_at DESC`,
      [`%${query}%`]
    );

    const decrypted: DecryptedSecureNote[] = [];
    for (const row of rows) {
      try {
        const note = rowToSecureNote(row);
        const content = await decrypt(note.contentEncrypted, key);
        decrypted.push({
          id: note.id,
          title: note.title,
          content,
          categoryId: note.categoryId,
          color: note.color,
          isPinned: note.isPinned,
          isFavorite: note.isFavorite,
          createdAt: note.createdAt,
          updatedAt: note.updatedAt,
        });
      } catch (error) {
        console.error('Failed to decrypt note:', row.id, error);
      }
    }

    return decrypted;
  },

  async create(dto: CreateSecureNoteDTO): Promise<string> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const id = await generateUUID();
    const encrypted = await encrypt(dto.content, key);
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO secure_notes (
        id, title, content_encrypted, content_iv, content_tag,
        category_id, color, is_pinned, is_favorite, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        dto.title,
        encrypted.ciphertext,
        encrypted.iv,
        encrypted.tag,
        dto.categoryId || null,
        dto.color || null,
        dto.isPinned ? 1 : 0,
        dto.isFavorite ? 1 : 0,
        now,
        now,
      ]
    );

    // Add tags if provided
    if (dto.tagIds && dto.tagIds.length > 0) {
      for (const tagId of dto.tagIds) {
        await db.runAsync(
          'INSERT INTO secure_note_tags (note_id, tag_id) VALUES (?, ?)',
          [id, tagId]
        );
      }
    }

    return id;
  },

  async update(id: string, updates: Partial<CreateSecureNoteDTO>): Promise<boolean> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const setClauses: string[] = ['updated_at = ?'];
    const values: any[] = [new Date().toISOString()];

    if (updates.title !== undefined) {
      setClauses.push('title = ?');
      values.push(updates.title);
    }

    if (updates.content !== undefined) {
      const encrypted = await encrypt(updates.content, key);
      setClauses.push('content_encrypted = ?, content_iv = ?, content_tag = ?');
      values.push(encrypted.ciphertext, encrypted.iv, encrypted.tag);
    }

    if (updates.categoryId !== undefined) {
      setClauses.push('category_id = ?');
      values.push(updates.categoryId);
    }

    if (updates.color !== undefined) {
      setClauses.push('color = ?');
      values.push(updates.color);
    }

    if (updates.isPinned !== undefined) {
      setClauses.push('is_pinned = ?');
      values.push(updates.isPinned ? 1 : 0);
    }

    if (updates.isFavorite !== undefined) {
      setClauses.push('is_favorite = ?');
      values.push(updates.isFavorite ? 1 : 0);
    }

    values.push(id);

    const result = await db.runAsync(
      `UPDATE secure_notes SET ${setClauses.join(', ')} WHERE id = ?`,
      values
    );

    // Update tags if provided
    if (updates.tagIds !== undefined) {
      await db.runAsync('DELETE FROM secure_note_tags WHERE note_id = ?', [id]);
      for (const tagId of updates.tagIds) {
        await db.runAsync(
          'INSERT INTO secure_note_tags (note_id, tag_id) VALUES (?, ?)',
          [id, tagId]
        );
      }
    }

    return result.changes > 0;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync('DELETE FROM secure_notes WHERE id = ?', [id]);
    return result.changes > 0;
  },

  async togglePin(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync(
      `UPDATE secure_notes
       SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END,
           updated_at = ?
       WHERE id = ?`,
      [new Date().toISOString(), id]
    );
    return result.changes > 0;
  },

  async toggleFavorite(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync(
      `UPDATE secure_notes
       SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END,
           updated_at = ?
       WHERE id = ?`,
      [new Date().toISOString(), id]
    );
    return result.changes > 0;
  },

  async count(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM secure_notes'
    );
    return result?.count || 0;
  },
};
