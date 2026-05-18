import { create } from 'zustand';
import { settingsRepository } from '@/services/database';
import { DEFAULT_SETTINGS } from '@/types/settings';
import type { AppSettings, ThemeMode, AutoLockTimeout, BackupFrequency, ClipboardTimeout } from '@/types/settings';

interface SettingsStore extends AppSettings {
  isLoading: boolean;
  error: string | null;

  // Actions
  loadSettings: () => Promise<void>;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => Promise<void>;
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;

  // Convenience setters
  setAutoLockTimeout: (timeout: AutoLockTimeout) => Promise<void>;
  setClipboardTimeout: (timeout: ClipboardTimeout) => Promise<void>;
  setBiometricEnabled: (enabled: boolean) => Promise<void>;
  setScreenshotPrevention: (enabled: boolean) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setAutoBackup: (enabled: boolean, frequency?: BackupFrequency) => Promise<void>;
  setGoogleDriveConnected: (connected: boolean) => Promise<void>;
  setLastBackupDate: (date: string | null) => Promise<void>;
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  // Initial state (defaults)
  ...DEFAULT_SETTINGS,
  isLoading: true,
  error: null,

  // Load settings from database
  loadSettings: async () => {
    set({ isLoading: true, error: null });

    try {
      await settingsRepository.initializeDefaults();
      const settings = await settingsRepository.getAll();
      set({ ...settings, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load settings',
      });
    }
  },

  // Update a single setting
  updateSetting: async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    try {
      await settingsRepository.set(key, value);
      set({ [key]: value } as Partial<AppSettings>);
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to update setting',
      });
    }
  },

  // Update multiple settings
  updateSettings: async (settings: Partial<AppSettings>) => {
    try {
      await settingsRepository.setMany(settings);
      set(settings);
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to update settings',
      });
    }
  },

  // Reset all settings
  resetSettings: async () => {
    try {
      await settingsRepository.resetAll();
      set({ ...DEFAULT_SETTINGS });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to reset settings',
      });
    }
  },

  // Convenience setters
  setAutoLockTimeout: async (timeout: AutoLockTimeout) => {
    await get().updateSetting('autoLockTimeout', timeout);
  },

  setClipboardTimeout: async (timeout: ClipboardTimeout) => {
    await get().updateSetting('clipboardTimeout', timeout);
  },

  setBiometricEnabled: async (enabled: boolean) => {
    await get().updateSetting('isBiometricEnabled', enabled);
  },

  setScreenshotPrevention: async (enabled: boolean) => {
    await get().updateSetting('isScreenshotPreventionEnabled', enabled);
  },

  setTheme: async (theme: ThemeMode) => {
    await get().updateSetting('theme', theme);
  },

  setAutoBackup: async (enabled: boolean, frequency?: BackupFrequency) => {
    const updates: Partial<AppSettings> = { autoBackupEnabled: enabled };
    if (frequency) {
      updates.autoBackupFrequency = frequency;
    }
    await get().updateSettings(updates);
  },

  setGoogleDriveConnected: async (connected: boolean) => {
    await get().updateSetting('googleDriveConnected', connected);
  },

  setLastBackupDate: async (date: string | null) => {
    await get().updateSetting('lastBackupDate', date);
  },
}));
