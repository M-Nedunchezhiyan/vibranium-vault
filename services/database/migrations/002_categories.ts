import type { SQLiteDatabase } from 'expo-sqlite';
import type { Migration } from '@/types/database';

export const migration002Categories: Migration = {
  version: 2,
  name: 'categories',

  async up(db: SQLiteDatabase): Promise<void> {
    // Categories table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        is_default INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Create index for categories
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_categories_sort ON categories(sort_order);
    `);

    // Add foreign key constraint to passwords table
    // SQLite doesn't support adding FK to existing table, so we need to enable it via PRAGMA
    // The FK was already defined in migration 001, just not enforced

    // Seed default categories
    const defaultCategories = [
      { name: 'Social', icon: 'account-group', color: '#3498db', sortOrder: 1 },
      { name: 'Banking', icon: 'bank', color: '#27ae60', sortOrder: 2 },
      { name: 'Email', icon: 'email', color: '#e74c3c', sortOrder: 3 },
      { name: 'Shopping', icon: 'cart', color: '#f39c12', sortOrder: 4 },
      { name: 'Work', icon: 'briefcase', color: '#9b59b6', sortOrder: 5 },
      { name: 'Personal', icon: 'account', color: '#1abc9c', sortOrder: 6 },
    ];

    for (const cat of defaultCategories) {
      const id = generateUUID();
      await db.runAsync(
        `INSERT OR IGNORE INTO categories (id, name, icon, color, is_default, sort_order)
         VALUES (?, ?, ?, ?, 1, ?)`,
        [id, cat.name, cat.icon, cat.color, cat.sortOrder]
      );
    }
  },

  async down(db: SQLiteDatabase): Promise<void> {
    await db.execAsync(`
      DROP TABLE IF EXISTS categories;
    `);
  },
};

// Simple UUID generator for migration
function generateUUID(): string {
  const hex = '0123456789abcdef';
  let uuid = '';

  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) {
      uuid += '-';
    } else if (i === 14) {
      uuid += '4';
    } else if (i === 19) {
      uuid += hex[(Math.random() * 4) | 8];
    } else {
      uuid += hex[(Math.random() * 16) | 0];
    }
  }

  return uuid;
}
