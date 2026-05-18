import type { SQLiteDatabase } from 'expo-sqlite';
import type { Migration } from '@/types/database';

export const migration001Initial: Migration = {
  version: 1,
  name: 'initial_schema',

  async up(db: SQLiteDatabase): Promise<void> {
    // Users table (stores master password hash)
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        master_password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Passwords table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS passwords (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        username TEXT,
        email TEXT,
        password_encrypted TEXT NOT NULL,
        password_iv TEXT NOT NULL,
        password_tag TEXT NOT NULL,
        url TEXT,
        notes_encrypted TEXT,
        notes_iv TEXT,
        notes_tag TEXT,
        category_id TEXT,
        is_favorite INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Create indexes for passwords
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_passwords_title ON passwords(title);
      CREATE INDEX IF NOT EXISTS idx_passwords_category ON passwords(category_id);
      CREATE INDEX IF NOT EXISTS idx_passwords_favorite ON passwords(is_favorite);
      CREATE INDEX IF NOT EXISTS idx_passwords_updated ON passwords(updated_at);
    `);

    // Settings table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    // Full-text search for passwords
    await db.execAsync(`
      CREATE VIRTUAL TABLE IF NOT EXISTS passwords_fts USING fts5(
        id,
        title,
        username,
        email,
        url,
        content='passwords',
        content_rowid='rowid'
      );
    `);

    // Triggers to keep FTS in sync
    await db.execAsync(`
      CREATE TRIGGER IF NOT EXISTS passwords_ai AFTER INSERT ON passwords BEGIN
        INSERT INTO passwords_fts(rowid, id, title, username, email, url)
        VALUES (new.rowid, new.id, new.title, new.username, new.email, new.url);
      END;
    `);

    await db.execAsync(`
      CREATE TRIGGER IF NOT EXISTS passwords_ad AFTER DELETE ON passwords BEGIN
        INSERT INTO passwords_fts(passwords_fts, rowid, id, title, username, email, url)
        VALUES('delete', old.rowid, old.id, old.title, old.username, old.email, old.url);
      END;
    `);

    await db.execAsync(`
      CREATE TRIGGER IF NOT EXISTS passwords_au AFTER UPDATE ON passwords BEGIN
        INSERT INTO passwords_fts(passwords_fts, rowid, id, title, username, email, url)
        VALUES('delete', old.rowid, old.id, old.title, old.username, old.email, old.url);
        INSERT INTO passwords_fts(rowid, id, title, username, email, url)
        VALUES (new.rowid, new.id, new.title, new.username, new.email, new.url);
      END;
    `);
  },

  async down(db: SQLiteDatabase): Promise<void> {
    await db.execAsync(`
      DROP TRIGGER IF EXISTS passwords_au;
      DROP TRIGGER IF EXISTS passwords_ad;
      DROP TRIGGER IF EXISTS passwords_ai;
      DROP TABLE IF EXISTS passwords_fts;
      DROP TABLE IF EXISTS settings;
      DROP TABLE IF EXISTS passwords;
      DROP TABLE IF EXISTS users;
    `);
  },
};
