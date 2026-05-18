import * as FileSystem from 'expo-file-system/legacy';
import { getDatabase } from '../index';
import { encrypt, decrypt, generateUUID } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type { Attachment, AttachmentRow, CreateAttachmentDTO } from '@/types';

const ATTACHMENTS_DIR = `${FileSystem.documentDirectory}attachments/`;

// Ensure attachments directory exists
async function ensureAttachmentsDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(ATTACHMENTS_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(ATTACHMENTS_DIR, { intermediates: true });
  }
}

function rowToAttachment(row: AttachmentRow): Attachment {
  return {
    id: row.id,
    passwordId: row.password_id,
    noteId: row.note_id,
    cardId: row.card_id,
    identityId: row.identity_id,
    fileName: row.file_name,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    encryptedPath: row.encrypted_path,
    thumbnailPath: row.thumbnail_path,
    createdAt: row.created_at,
  };
}

export const attachmentRepository = {
  async findByPasswordId(passwordId: string): Promise<Attachment[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<AttachmentRow>(
      'SELECT * FROM attachments WHERE password_id = ? ORDER BY created_at DESC',
      [passwordId]
    );
    return rows.map(rowToAttachment);
  },

  async findByNoteId(noteId: string): Promise<Attachment[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<AttachmentRow>(
      'SELECT * FROM attachments WHERE note_id = ? ORDER BY created_at DESC',
      [noteId]
    );
    return rows.map(rowToAttachment);
  },

  async findByCardId(cardId: string): Promise<Attachment[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<AttachmentRow>(
      'SELECT * FROM attachments WHERE card_id = ? ORDER BY created_at DESC',
      [cardId]
    );
    return rows.map(rowToAttachment);
  },

  async findByIdentityId(identityId: string): Promise<Attachment[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<AttachmentRow>(
      'SELECT * FROM attachments WHERE identity_id = ? ORDER BY created_at DESC',
      [identityId]
    );
    return rows.map(rowToAttachment);
  },

  async findById(id: string): Promise<Attachment | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<AttachmentRow>(
      'SELECT * FROM attachments WHERE id = ?',
      [id]
    );
    return row ? rowToAttachment(row) : null;
  },

  async create(dto: CreateAttachmentDTO): Promise<string> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    await ensureAttachmentsDir();

    const id = await generateUUID();
    const now = new Date().toISOString();

    // Read the file
    const fileContent = await FileSystem.readAsStringAsync(dto.fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Encrypt the file content
    const encrypted = await encrypt(fileContent, key);
    const encryptedFilePath = `${ATTACHMENTS_DIR}${id}.enc`;

    // Save encrypted file
    await FileSystem.writeAsStringAsync(
      encryptedFilePath,
      JSON.stringify(encrypted),
      { encoding: FileSystem.EncodingType.UTF8 }
    );

    // Create thumbnail for images
    let thumbnailPath: string | null = null;
    if (dto.mimeType.startsWith('image/')) {
      // TODO: Implement image thumbnail generation
      // For now, we skip thumbnail creation
    }

    await db.runAsync(
      `INSERT INTO attachments (
        id, password_id, note_id, card_id, identity_id,
        file_name, file_size, mime_type, encrypted_path, thumbnail_path, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        dto.passwordId || null,
        dto.noteId || null,
        dto.cardId || null,
        dto.identityId || null,
        dto.fileName,
        dto.fileSize,
        dto.mimeType,
        encryptedFilePath,
        thumbnailPath,
        now,
      ]
    );

    return id;
  },

  async getDecryptedContent(id: string): Promise<string | null> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const row = await db.getFirstAsync<AttachmentRow>(
      'SELECT * FROM attachments WHERE id = ?',
      [id]
    );

    if (!row) return null;

    // Read encrypted file
    const encryptedJson = await FileSystem.readAsStringAsync(row.encrypted_path, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    const encrypted = JSON.parse(encryptedJson);
    return decrypt(encrypted, key);
  },

  async saveDecryptedToTemp(id: string): Promise<string | null> {
    const content = await this.getDecryptedContent(id);
    if (!content) return null;

    const attachment = await this.findById(id);
    if (!attachment) return null;

    const tempPath = `${FileSystem.cacheDirectory}${attachment.fileName}`;

    await FileSystem.writeAsStringAsync(tempPath, content, {
      encoding: FileSystem.EncodingType.Base64,
    });

    return tempPath;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDatabase();

    // Get attachment to find file path
    const row = await db.getFirstAsync<AttachmentRow>(
      'SELECT * FROM attachments WHERE id = ?',
      [id]
    );

    if (!row) return false;

    // Delete encrypted file
    try {
      await FileSystem.deleteAsync(row.encrypted_path, { idempotent: true });
      if (row.thumbnail_path) {
        await FileSystem.deleteAsync(row.thumbnail_path, { idempotent: true });
      }
    } catch (error) {
      console.error('Failed to delete attachment files:', error);
    }

    // Delete database record
    const result = await db.runAsync('DELETE FROM attachments WHERE id = ?', [id]);
    return result.changes > 0;
  },

  async deleteAllForPassword(passwordId: string): Promise<void> {
    const attachments = await this.findByPasswordId(passwordId);
    for (const attachment of attachments) {
      await this.delete(attachment.id);
    }
  },

  async deleteAllForNote(noteId: string): Promise<void> {
    const attachments = await this.findByNoteId(noteId);
    for (const attachment of attachments) {
      await this.delete(attachment.id);
    }
  },

  async getTotalSize(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ total: number }>(
      'SELECT COALESCE(SUM(file_size), 0) as total FROM attachments'
    );
    return result?.total || 0;
  },

  async count(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM attachments'
    );
    return result?.count || 0;
  },
};
