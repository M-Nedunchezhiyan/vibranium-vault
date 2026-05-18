import type { SQLiteDatabase } from 'expo-sqlite';
import type { Migration, MigrationRecord } from '@/types/database';
import { migration001Initial } from './001_initial';
import { migration002Categories } from './002_categories';
import { migration003Sharing } from './003_sharing';
import { migration004AdditionalFeatures } from './004_additional_features';
import { migration005 } from './005_advanced_features';

const migrations: Migration[] = [
  migration001Initial,
  migration002Categories,
  migration003Sharing,
  migration004AdditionalFeatures,
  migration005,
];

/**
 * Run all pending migrations
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  // Create migrations table if not exists
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Get current version
  const result = await db.getFirstAsync<{ max_version: number | null }>(
    'SELECT MAX(version) as max_version FROM migrations'
  );
  const currentVersion = result?.max_version ?? 0;

  // Run pending migrations
  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      console.log(`Running migration ${migration.version}: ${migration.name}`);

      await db.withTransactionAsync(async () => {
        await migration.up(db);
        await db.runAsync(
          'INSERT INTO migrations (version, name) VALUES (?, ?)',
          [migration.version, migration.name]
        );
      });

      console.log(`Migration ${migration.version} completed`);
    }
  }
}

/**
 * Get migration history
 */
export async function getMigrationHistory(db: SQLiteDatabase): Promise<MigrationRecord[]> {
  const rows = await db.getAllAsync<{
    version: number;
    name: string;
    applied_at: string;
  }>('SELECT version, name, applied_at FROM migrations ORDER BY version');

  return rows.map(row => ({
    version: row.version,
    name: row.name,
    appliedAt: row.applied_at,
  }));
}

/**
 * Get current migration version
 */
export async function getCurrentVersion(db: SQLiteDatabase): Promise<number> {
  const result = await db.getFirstAsync<{ max_version: number | null }>(
    'SELECT MAX(version) as max_version FROM migrations'
  );
  return result?.max_version ?? 0;
}
