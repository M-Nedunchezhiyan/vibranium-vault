import * as SQLite from 'expo-sqlite';
import { APP_CONFIG } from '@/constants/config';
import { runMigrations } from './migrations';

let db: SQLite.SQLiteDatabase | null = null;

/**
 * Initialize and get the database connection
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (db) {
    return db;
  }

  db = await SQLite.openDatabaseAsync(APP_CONFIG.databaseName);

  // Enable foreign keys
  await db.execAsync('PRAGMA foreign_keys = ON;');

  // Run migrations
  await runMigrations(db);

  return db;
}

/**
 * Close the database connection
 */
export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.closeAsync();
    db = null;
  }
}

/**
 * Execute a transaction
 */
export async function withTransaction<T>(
  callback: (db: SQLite.SQLiteDatabase) => Promise<T>
): Promise<T> {
  const database = await getDatabase();
  let result: T;
  await database.withTransactionAsync(async () => {
    result = await callback(database);
  });
  return result!;
}

/**
 * Check if database has been initialized (has user)
 */
export async function isDatabaseInitialized(): Promise<boolean> {
  const database = await getDatabase();
  const result = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM users'
  );
  return (result?.count ?? 0) > 0;
}

/**
 * Reset the database (for testing or factory reset)
 */
export async function resetDatabase(): Promise<void> {
  const database = await getDatabase();

  await database.execAsync(`
    DELETE FROM shared_passwords;
    DELETE FROM passwords;
    DELETE FROM categories;
    DELETE FROM backup_history;
    DELETE FROM settings;
    DELETE FROM users;
  `);
}

/**
 * Export database for backup
 */
export async function exportDatabaseData(): Promise<{
  passwords: unknown[];
  categories: unknown[];
  settings: Record<string, string>;
}> {
  const database = await getDatabase();

  const passwords = await database.getAllAsync('SELECT * FROM passwords');
  const categories = await database.getAllAsync('SELECT * FROM categories');
  const settingsRows = await database.getAllAsync<{ key: string; value: string }>(
    'SELECT * FROM settings'
  );

  const settings: Record<string, string> = {};
  for (const row of settingsRows) {
    settings[row.key] = row.value;
  }

  return { passwords, categories, settings };
}

// Re-export repositories
export { userRepository } from './repositories/userRepository';
export { passwordRepository } from './repositories/passwordRepository';
export { categoryRepository } from './repositories/categoryRepository';
export { settingsRepository } from './repositories/settingsRepository';
export { shareRepository } from './repositories/shareRepository';
export { backupRepository } from './repositories/backupRepository';
export { passwordHistoryRepository } from './repositories/passwordHistoryRepository';
export { customFieldRepository } from './repositories/customFieldRepository';
export { tagRepository } from './repositories/tagRepository';
export { totpRepository } from './repositories/totpRepository';
export { secureNoteRepository } from './repositories/secureNoteRepository';
export { creditCardRepository, maskCardNumber, formatCardNumber, detectCardType } from './repositories/creditCardRepository';
export { identityRepository } from './repositories/identityRepository';
export { attachmentRepository } from './repositories/attachmentRepository';
export { accessibilityRepository } from './repositories/accessibilityRepository';
