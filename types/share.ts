export type ShareExpiration = '1h' | '24h' | '7d' | '30d' | 'never';
export type ShareViewLimit = 1 | 5 | 10 | 0;  // 0 = unlimited

export interface SharedPassword {
  id: string;
  passwordId: string;
  shareKeyEncrypted: EncryptedData;  // One-time key encrypted with master key
  expiresAt: string | null;
  maxViews: number | null;
  currentViews: number;
  isActive: boolean;
  createdAt: string;
}

export interface ShareConfig {
  expiration: ShareExpiration;
  maxViews: ShareViewLimit;
}

export interface SharePayload {
  version: number;
  title: string;
  username: string | null;
  email: string | null;
  password: string;  // Plaintext in the encrypted payload
  url: string | null;
  notes: string | null;
  createdAt: string;
}

export interface EncryptedShareFile {
  version: number;
  format: 'pvs';  // Password Vault Share
  encrypted: {
    ciphertext: string;
    iv: string;
    tag: string;
  };
  metadata: {
    title: string;  // Visible before decryption
    createdAt: string;
  };
}

// For the encrypted data reference
interface EncryptedData {
  ciphertext: string;
  iv: string;
  tag: string;
}
