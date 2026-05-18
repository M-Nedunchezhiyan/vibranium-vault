import type { SQLiteDatabase } from 'expo-sqlite';
import type { Migration } from '@/types/database';

export const migration004AdditionalFeatures: Migration = {
  version: 4,
  name: 'additional_features',

  async up(db: SQLiteDatabase): Promise<void> {
    // Password history table - tracks previous passwords
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS password_history (
        id TEXT PRIMARY KEY,
        password_id TEXT NOT NULL,
        password_encrypted TEXT NOT NULL,
        password_iv TEXT NOT NULL,
        password_tag TEXT NOT NULL,
        changed_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (password_id) REFERENCES passwords(id) ON DELETE CASCADE
      );
    `);

    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_password_history_password_id ON password_history(password_id);
    `);

    // Custom fields table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS custom_fields (
        id TEXT PRIMARY KEY,
        password_id TEXT NOT NULL,
        field_name TEXT NOT NULL,
        field_value_encrypted TEXT NOT NULL,
        field_value_iv TEXT NOT NULL,
        field_value_tag TEXT NOT NULL,
        field_type TEXT DEFAULT 'text',
        is_hidden INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (password_id) REFERENCES passwords(id) ON DELETE CASCADE
      );
    `);

    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_custom_fields_password_id ON custom_fields(password_id);
    `);

    // Tags table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS tags (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        color TEXT DEFAULT '#6366f1',
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Password-tags junction table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS password_tags (
        password_id TEXT NOT NULL,
        tag_id TEXT NOT NULL,
        PRIMARY KEY (password_id, tag_id),
        FOREIGN KEY (password_id) REFERENCES passwords(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
      );
    `);

    // Breach check cache table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS breach_cache (
        password_hash_prefix TEXT PRIMARY KEY,
        is_breached INTEGER NOT NULL,
        breach_count INTEGER DEFAULT 0,
        checked_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Auto-backup settings - add to settings if not exists
    await db.execAsync(`
      INSERT OR IGNORE INTO settings (key, value) VALUES ('autoBackupEnabled', 'false');
      INSERT OR IGNORE INTO settings (key, value) VALUES ('autoBackupFrequency', '"weekly"');
      INSERT OR IGNORE INTO settings (key, value) VALUES ('lastAutoBackupDate', 'null');
    `);
  },

  async down(db: SQLiteDatabase): Promise<void> {
    await db.execAsync(`
      DROP TABLE IF EXISTS password_tags;
      DROP TABLE IF EXISTS tags;
      DROP TABLE IF EXISTS custom_fields;
      DROP TABLE IF EXISTS password_history;
      DROP TABLE IF EXISTS breach_cache;
    `);
  },
};
