export type BackupType = 'manual' | 'auto' | 'google_drive';
export type BackupStatus = 'success' | 'failed' | 'in_progress';

export interface BackupHistoryEntry {
  id: string;
  backupType: BackupType;
  fileName: string | null;
  fileSize: number | null;
  googleDriveFileId: string | null;
  status: BackupStatus;
  errorMessage: string | null;
  createdAt: string;
}

export interface BackupFileMetadata {
  version: number;
  format: 'pvb';  // Password Vault Backup
  appVersion: string;
  createdAt: string;
  encryption: {
    algorithm: 'AES-256-GCM';
    kdf: 'PBKDF2-SHA256';
    iterations: number;
    salt: string;
  };
  stats: {
    passwordCount: number;
    categoryCount: number;
  };
}

export interface BackupFile {
  metadata: BackupFileMetadata;
  data: {
    passwords: string;    // Encrypted JSON array
    categories: string;   // Encrypted JSON array
    settings: string;     // Encrypted JSON object
  };
  checksum: string;       // SHA-256 of decrypted data
}

export interface RestoreOptions {
  mode: 'replace' | 'merge';
  includePasswords: boolean;
  includeCategories: boolean;
  includeSettings: boolean;
}

export interface GoogleDriveFile {
  id: string;
  name: string;
  size: number;
  createdTime: string;
  modifiedTime: string;
}
