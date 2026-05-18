export interface EncryptedData {
  ciphertext: string;  // Base64 encoded
  iv: string;          // Base64 encoded (12 bytes for GCM)
  tag: string;         // Base64 encoded (16 bytes for GCM)
}

export interface PasswordEntry {
  id: string;
  title: string;
  username: string | null;
  email: string | null;
  passwordEncrypted: EncryptedData;
  url: string | null;
  notesEncrypted: EncryptedData | null;
  categoryId: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedPassword {
  id: string;
  title: string;
  username: string | null;
  email: string | null;
  password: string;
  url: string | null;
  notes: string | null;
  categoryId: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
  expiryDate?: string | null;
  expiryReminderDays?: number;
}

export interface CreatePasswordDTO {
  title: string;
  username?: string;
  email?: string;
  password: string;
  url?: string;
  notes?: string;
  categoryId?: string;
  isFavorite?: boolean;
}

export interface UpdatePasswordDTO {
  title?: string;
  username?: string | null;
  email?: string | null;
  password?: string;
  url?: string | null;
  notes?: string | null;
  categoryId?: string | null;
  isFavorite?: boolean;
}

export interface PasswordStrengthResult {
  score: number;  // 0-4
  level: 'very-weak' | 'weak' | 'fair' | 'strong' | 'very-strong';
  feedback: string[];
}

export interface GeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  customSymbols?: string;
}

export const DEFAULT_GENERATOR_OPTIONS: GeneratorOptions = {
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
};
