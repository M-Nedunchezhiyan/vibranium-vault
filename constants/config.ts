// App configuration constants
export const APP_CONFIG = {
  name: 'SecureVault',
  version: '1.0.0',
  scheme: 'securevault',

  // Database
  databaseName: 'securevault.db',

  // Backup
  backupFileExtension: '.pvb',
  shareFileExtension: '.pvs',

  // Google Drive
  googleDriveFolder: 'SecureVault Backups',
  googleDriveScopes: [
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.appdata',
  ],
} as const;
