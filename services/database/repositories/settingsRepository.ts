import { getDatabase } from '../index';
import { DEFAULT_SETTINGS } from '@/types/settings';
import type { AppSettings } from '@/types/settings';

export const settingsRepository = {
  /**
   * Get a single setting value
   */
  async get<T>(key: string, defaultValue: T): Promise<T> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM settings WHERE key = ?',
      [key]
    );

    if (!row) {
      return defaultValue;
    }

    try {
      return JSON.parse(row.value) as T;
    } catch {
      return row.value as unknown as T;
    }
  },

  /**
   * Set a single setting value
   */
  async set<T>(key: string, value: T): Promise<void> {
    const db = await getDatabase();
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);

    await db.runAsync(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = ?`,
      [key, serialized, serialized]
    );
  },

  /**
   * Delete a setting
   */
  async delete(key: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM settings WHERE key = ?', [key]);
  },

  /**
   * Get all settings
   */
  async getAll(): Promise<AppSettings> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      'SELECT * FROM settings'
    );

    const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };

    for (const row of rows) {
      try {
        settings[row.key] = JSON.parse(row.value);
      } catch {
        settings[row.key] = row.value;
      }
    }

    return settings as unknown as AppSettings;
  },

  /**
   * Set multiple settings at once
   */
  async setMany(settings: Partial<AppSettings>): Promise<void> {
    const db = await getDatabase();

    await db.withTransactionAsync(async () => {
      for (const [key, value] of Object.entries(settings)) {
        if (value !== undefined) {
          const serialized = typeof value === 'string' ? value : JSON.stringify(value);
          await db.runAsync(
            `INSERT INTO settings (key, value) VALUES (?, ?)
             ON CONFLICT(key) DO UPDATE SET value = ?`,
            [key, serialized, serialized]
          );
        }
      }
    });
  },

  /**
   * Reset all settings to defaults
   */
  async resetAll(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM settings');
    await this.setMany(DEFAULT_SETTINGS);
  },

  /**
   * Initialize settings with defaults if they don't exist
   */
  async initializeDefaults(): Promise<void> {
    const db = await getDatabase();
    const count = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM settings'
    );

    if ((count?.count ?? 0) === 0) {
      await this.setMany(DEFAULT_SETTINGS);
    }
  },
};
