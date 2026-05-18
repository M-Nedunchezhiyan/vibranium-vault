import { getDatabase } from '../index';
import type { AccessibilitySettings, AccessibilitySettingsRow } from '@/types';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  fontScale: 1.0,
  highContrast: false,
  reduceMotion: false,
  screenReaderOptimized: false,
  hapticFeedback: true,
};

function rowToSettings(row: AccessibilitySettingsRow | null): AccessibilitySettings {
  if (!row) return DEFAULT_SETTINGS;

  return {
    fontScale: row.font_scale,
    highContrast: row.high_contrast === 1,
    reduceMotion: row.reduce_motion === 1,
    screenReaderOptimized: row.screen_reader_optimized === 1,
    hapticFeedback: row.haptic_feedback === 1,
  };
}

export const accessibilityRepository = {
  async getSettings(): Promise<AccessibilitySettings> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<AccessibilitySettingsRow>(
      'SELECT * FROM accessibility_settings WHERE id = ?',
      ['default']
    );
    return rowToSettings(row);
  },

  async updateSettings(updates: Partial<AccessibilitySettings>): Promise<boolean> {
    const db = await getDatabase();
    const setClauses: string[] = ['updated_at = ?'];
    const values: any[] = [new Date().toISOString()];

    if (updates.fontScale !== undefined) {
      setClauses.push('font_scale = ?');
      values.push(updates.fontScale);
    }

    if (updates.highContrast !== undefined) {
      setClauses.push('high_contrast = ?');
      values.push(updates.highContrast ? 1 : 0);
    }

    if (updates.reduceMotion !== undefined) {
      setClauses.push('reduce_motion = ?');
      values.push(updates.reduceMotion ? 1 : 0);
    }

    if (updates.screenReaderOptimized !== undefined) {
      setClauses.push('screen_reader_optimized = ?');
      values.push(updates.screenReaderOptimized ? 1 : 0);
    }

    if (updates.hapticFeedback !== undefined) {
      setClauses.push('haptic_feedback = ?');
      values.push(updates.hapticFeedback ? 1 : 0);
    }

    values.push('default');

    const result = await db.runAsync(
      `UPDATE accessibility_settings SET ${setClauses.join(', ')} WHERE id = ?`,
      values
    );

    return result.changes > 0;
  },

  async resetToDefaults(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `UPDATE accessibility_settings SET
        font_scale = ?,
        high_contrast = ?,
        reduce_motion = ?,
        screen_reader_optimized = ?,
        haptic_feedback = ?,
        updated_at = ?
       WHERE id = ?`,
      [
        DEFAULT_SETTINGS.fontScale,
        DEFAULT_SETTINGS.highContrast ? 1 : 0,
        DEFAULT_SETTINGS.reduceMotion ? 1 : 0,
        DEFAULT_SETTINGS.screenReaderOptimized ? 1 : 0,
        DEFAULT_SETTINGS.hapticFeedback ? 1 : 0,
        new Date().toISOString(),
        'default',
      ]
    );
  },
};
