import { getDatabase } from '../index';
import { generateUUID } from '@/services/crypto';
import type { BackupHistoryEntry, BackupType, BackupStatus, BackupHistoryRow } from '@/types';

function rowToBackupHistoryEntry(row: BackupHistoryRow): BackupHistoryEntry {
  return {
    id: row.id,
    backupType: row.backup_type as BackupType,
    fileName: row.file_name,
    fileSize: row.file_size,
    googleDriveFileId: row.google_drive_file_id,
    status: row.status as BackupStatus,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  };
}

export const backupRepository = {
  /**
   * Create a new backup history entry
   */
  async create(data: {
    backupType: BackupType;
    fileName?: string | null;
    fileSize?: number | null;
    googleDriveFileId?: string | null;
    status: BackupStatus;
    errorMessage?: string | null;
  }): Promise<string> {
    const db = await getDatabase();
    const id = await generateUUID();
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO backup_history (
        id, backup_type, file_name, file_size,
        google_drive_file_id, status, error_message, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.backupType,
        data.fileName ?? null,
        data.fileSize ?? null,
        data.googleDriveFileId ?? null,
        data.status,
        data.errorMessage ?? null,
        now,
      ]
    );

    return id;
  },

  /**
   * Update backup status
   */
  async updateStatus(
    id: string,
    status: BackupStatus,
    errorMessage?: string | null
  ): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'UPDATE backup_history SET status = ?, error_message = ? WHERE id = ?',
      [status, errorMessage ?? null, id]
    );
  },

  /**
   * Get a backup entry by ID
   */
  async findById(id: string): Promise<BackupHistoryEntry | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<BackupHistoryRow>(
      'SELECT * FROM backup_history WHERE id = ?',
      [id]
    );

    if (!row) {
      return null;
    }

    return rowToBackupHistoryEntry(row);
  },

  /**
   * Get all backup history
   */
  async findAll(limit?: number): Promise<BackupHistoryEntry[]> {
    const db = await getDatabase();
    let query = 'SELECT * FROM backup_history ORDER BY created_at DESC';

    if (limit) {
      query += ` LIMIT ${limit}`;
    }

    const rows = await db.getAllAsync<BackupHistoryRow>(query);
    return rows.map(rowToBackupHistoryEntry);
  },

  /**
   * Get successful backups
   */
  async findSuccessful(limit?: number): Promise<BackupHistoryEntry[]> {
    const db = await getDatabase();
    let query = `SELECT * FROM backup_history WHERE status = 'success' ORDER BY created_at DESC`;

    if (limit) {
      query += ` LIMIT ${limit}`;
    }

    const rows = await db.getAllAsync<BackupHistoryRow>(query);
    return rows.map(rowToBackupHistoryEntry);
  },

  /**
   * Get last successful backup
   */
  async findLastSuccessful(): Promise<BackupHistoryEntry | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<BackupHistoryRow>(
      `SELECT * FROM backup_history WHERE status = 'success' ORDER BY created_at DESC LIMIT 1`
    );

    if (!row) {
      return null;
    }

    return rowToBackupHistoryEntry(row);
  },

  /**
   * Get last backup of any type
   */
  async findLast(): Promise<BackupHistoryEntry | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<BackupHistoryRow>(
      'SELECT * FROM backup_history ORDER BY created_at DESC LIMIT 1'
    );

    if (!row) {
      return null;
    }

    return rowToBackupHistoryEntry(row);
  },

  /**
   * Delete a backup entry
   */
  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM backup_history WHERE id = ?', [id]);
  },

  /**
   * Delete old backup entries (keep last N)
   */
  async cleanupOld(keepCount: number = 10): Promise<number> {
    const db = await getDatabase();

    // Get IDs to keep
    const toKeep = await db.getAllAsync<{ id: string }>(
      `SELECT id FROM backup_history ORDER BY created_at DESC LIMIT ?`,
      [keepCount]
    );

    if (toKeep.length === 0) {
      return 0;
    }

    const idsToKeep = toKeep.map(r => `'${r.id}'`).join(',');
    const result = await db.runAsync(
      `DELETE FROM backup_history WHERE id NOT IN (${idsToKeep})`
    );

    return result.changes;
  },

  /**
   * Get backup count
   */
  async count(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM backup_history'
    );
    return result?.count ?? 0;
  },
};
