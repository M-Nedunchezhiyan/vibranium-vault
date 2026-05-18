export type ThemeMode = 'light' | 'dark' | 'system';
export type AutoLockTimeout = 0 | 1 | 5 | 15 | 30;  // minutes, 0 = disabled
export type BackupFrequency = 'daily' | 'weekly' | 'monthly';
export type ClipboardTimeout = 15 | 30 | 60 | 120;  // seconds

export interface AppSettings {
  // Security
  autoLockTimeout: AutoLockTimeout;
  clipboardTimeout: ClipboardTimeout;
  isBiometricEnabled: boolean;
  isScreenshotPreventionEnabled: boolean;

  // Appearance
  theme: ThemeMode;

  // Backup
  autoBackupEnabled: boolean;
  autoBackupFrequency: BackupFrequency;
  lastBackupDate: string | null;
  googleDriveConnected: boolean;

  // Password Generator defaults
  generatorLength: number;
  generatorUppercase: boolean;
  generatorLowercase: boolean;
  generatorNumbers: boolean;
  generatorSymbols: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  autoLockTimeout: 5,
  clipboardTimeout: 30,
  isBiometricEnabled: false,
  isScreenshotPreventionEnabled: true,
  theme: 'system',
  autoBackupEnabled: false,
  autoBackupFrequency: 'weekly',
  lastBackupDate: null,
  googleDriveConnected: false,
  generatorLength: 16,
  generatorUppercase: true,
  generatorLowercase: true,
  generatorNumbers: true,
  generatorSymbols: true,
};
