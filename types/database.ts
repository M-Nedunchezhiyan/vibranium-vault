import type { SQLiteDatabase } from 'expo-sqlite';

export interface Migration {
  version: number;
  name: string;
  up: (db: SQLiteDatabase) => Promise<void>;
  down: (db: SQLiteDatabase) => Promise<void>;
}

export interface MigrationRecord {
  version: number;
  name: string;
  appliedAt: string;
}

// Raw database row types (before transformation)
export interface UserRow {
  id: string;
  master_password_hash: string;
  salt: string;
  created_at: string;
  updated_at: string;
}

export interface PasswordRow {
  id: string;
  title: string;
  username: string | null;
  email: string | null;
  password_encrypted: string;
  password_iv: string;
  password_tag: string;
  url: string | null;
  notes_encrypted: string | null;
  notes_iv: string | null;
  notes_tag: string | null;
  category_id: string | null;
  is_favorite: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  is_default: number;
  sort_order: number;
  created_at: string;
}

export interface SharedPasswordRow {
  id: string;
  password_id: string;
  share_key_encrypted: string;
  share_key_iv: string;
  share_key_tag: string;
  expires_at: string | null;
  max_views: number | null;
  current_views: number;
  is_active: number;
  created_at: string;
}

export interface BackupHistoryRow {
  id: string;
  backup_type: string;
  file_name: string | null;
  file_size: number | null;
  google_drive_file_id: string | null;
  status: string;
  error_message: string | null;
  created_at: string;
}

export interface SettingRow {
  key: string;
  value: string;
}
