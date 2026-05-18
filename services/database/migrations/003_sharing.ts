import type { SQLiteDatabase } from 'expo-sqlite';
import type { Migration } from '@/types/database';

export const migration003Sharing: Migration = {
  version: 3,
  name: 'sharing_and_backup',

  async up(db: SQLiteDatabase): Promise<void> {
    // Shared passwords table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS shared_passwords (
        id TEXT PRIMARY KEY,
        password_id TEXT NOT NULL,
        share_key_encrypted TEXT NOT NULL,
        share_key_iv TEXT NOT NULL,
        share_key_tag TEXT NOT NULL,
        expires_at TEXT,
        max_views INTEGER,
        current_views INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (password_id) REFERENCES passwords(id) ON DELETE CASCADE
      );
    `);

    // Create indexes for shared passwords
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_shared_active ON shared_passwords(is_active);
      CREATE INDEX IF NOT EXISTS idx_shared_expires ON shared_passwords(expires_at);
      CREATE INDEX IF NOT EXISTS idx_shared_password ON shared_passwords(password_id);
    `);

    // Backup history table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS backup_history (
        id TEXT PRIMARY KEY,
        backup_type TEXT NOT NULL,
        file_name TEXT,
        file_size INTEGER,
        google_drive_file_id TEXT,
        status TEXT NOT NULL,
        error_message TEXT,
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Create index for backup history
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_backup_date ON backup_history(created_at);
      CREATE INDEX IF NOT EXISTS idx_backup_status ON backup_history(status);
    `);
  },

  async down(db: SQLiteDatabase): Promise<void> {
    await db.execAsync(`
      DROP TABLE IF EXISTS backup_history;
      DROP TABLE IF EXISTS shared_passwords;
    `);
  },
};
