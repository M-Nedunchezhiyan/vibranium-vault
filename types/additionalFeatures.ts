import type { EncryptedData } from './password';

// Password History
export interface PasswordHistoryEntry {
  id: string;
  passwordId: string;
  passwordEncrypted: EncryptedData;
  changedAt: string;
}

export interface DecryptedPasswordHistoryEntry {
  id: string;
  passwordId: string;
  password: string;
  changedAt: string;
}

export interface PasswordHistoryRow {
  id: string;
  password_id: string;
  password_encrypted: string;
  password_iv: string;
  password_tag: string;
  changed_at: string;
}

// Custom Fields
export type CustomFieldType = 'text' | 'password' | 'url' | 'email' | 'phone' | 'date' | 'number';

export interface CustomField {
  id: string;
  passwordId: string;
  fieldName: string;
  fieldValueEncrypted: EncryptedData;
  fieldType: CustomFieldType;
  isHidden: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface DecryptedCustomField {
  id: string;
  passwordId: string;
  fieldName: string;
  fieldValue: string;
  fieldType: CustomFieldType;
  isHidden: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface CustomFieldRow {
  id: string;
  password_id: string;
  field_name: string;
  field_value_encrypted: string;
  field_value_iv: string;
  field_value_tag: string;
  field_type: string;
  is_hidden: number;
  sort_order: number;
  created_at: string;
}

export interface CreateCustomFieldDTO {
  passwordId: string;
  fieldName: string;
  fieldValue: string;
  fieldType?: CustomFieldType;
  isHidden?: boolean;
}

// Tags
export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface TagWithCount extends Tag {
  passwordCount: number;
}

export interface TagRow {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

// Breach Detection
export interface BreachCheckResult {
  isBreached: boolean;
  breachCount: number;
  checkedAt: string;
}

export interface BreachCacheRow {
  password_hash_prefix: string;
  is_breached: number;
  breach_count: number;
  checked_at: string;
}

// Export/Import
export type ExportFormat = 'json' | 'csv';

export interface ExportOptions {
  format: ExportFormat;
  includePasswords: boolean;
  includeCategories: boolean;
  includeCustomFields: boolean;
  includeTags: boolean;
}

export type ImportSource = 'json' | 'csv' | '1password' | 'lastpass' | 'bitwarden' | 'chrome' | 'firefox';

export interface ImportOptions {
  source: ImportSource;
  createCategories: boolean;
  createTags: boolean;
  duplicateHandling: 'skip' | 'replace' | 'rename';
}

export interface ImportResult {
  success: boolean;
  imported: number;
  skipped: number;
  errors: string[];
}

// Auto-backup - BackupFrequency is re-exported from settings.ts
export interface AutoBackupSettings {
  enabled: boolean;
  frequency: 'daily' | 'weekly' | 'monthly';
  lastBackupDate: string | null;
  backupToGoogleDrive: boolean;
}
