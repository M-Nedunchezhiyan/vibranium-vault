import type { EncryptedData } from './password';

// ============================================
// TOTP/2FA Codes
// ============================================

export type TOTPAlgorithm = 'SHA1' | 'SHA256' | 'SHA512';

export interface TOTPCode {
  id: string;
  passwordId: string | null;
  name: string;
  secretEncrypted: EncryptedData;
  issuer: string | null;
  algorithm: TOTPAlgorithm;
  digits: number;
  period: number;
  icon: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedTOTPCode {
  id: string;
  passwordId: string | null;
  name: string;
  secret: string;
  issuer: string | null;
  algorithm: TOTPAlgorithm;
  digits: number;
  period: number;
  icon: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TOTPCodeRow {
  id: string;
  password_id: string | null;
  name: string;
  secret_encrypted: string;
  secret_iv: string;
  secret_tag: string;
  issuer: string | null;
  algorithm: string;
  digits: number;
  period: number;
  icon: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CreateTOTPDTO {
  passwordId?: string;
  name: string;
  secret: string;
  issuer?: string;
  algorithm?: TOTPAlgorithm;
  digits?: number;
  period?: number;
  icon?: string;
}

// ============================================
// Passkeys (FIDO2)
// ============================================

export interface Passkey {
  id: string;
  credentialId: string;
  rpId: string;
  rpName: string | null;
  userId: string;
  userName: string | null;
  userDisplayName: string | null;
  publicKeyEncrypted: EncryptedData;
  counter: number;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

export interface DecryptedPasskey {
  id: string;
  credentialId: string;
  rpId: string;
  rpName: string | null;
  userId: string;
  userName: string | null;
  userDisplayName: string | null;
  publicKey: string;
  counter: number;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

export interface PasskeyRow {
  id: string;
  credential_id: string;
  rp_id: string;
  rp_name: string | null;
  user_id: string;
  user_name: string | null;
  user_display_name: string | null;
  public_key_encrypted: string;
  public_key_iv: string;
  public_key_tag: string;
  counter: number;
  transports: string | null;
  created_at: string;
  last_used_at: string | null;
}

// ============================================
// Secure Notes
// ============================================

export interface SecureNote {
  id: string;
  title: string;
  contentEncrypted: EncryptedData;
  categoryId: string | null;
  color: string | null;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedSecureNote {
  id: string;
  title: string;
  content: string;
  categoryId: string | null;
  color: string | null;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
  tagIds?: string[];
}

export interface SecureNoteRow {
  id: string;
  title: string;
  content_encrypted: string;
  content_iv: string;
  content_tag: string;
  category_id: string | null;
  color: string | null;
  is_pinned: number;
  is_favorite: number;
  created_at: string;
  updated_at: string;
}

export interface CreateSecureNoteDTO {
  title: string;
  content: string;
  categoryId?: string;
  color?: string;
  isPinned?: boolean;
  isFavorite?: boolean;
  tagIds?: string[];
}

// ============================================
// File Attachments
// ============================================

export interface Attachment {
  id: string;
  passwordId: string | null;
  noteId: string | null;
  cardId: string | null;
  identityId: string | null;
  fileName: string;
  fileSize: number;
  mimeType: string;
  encryptedPath: string;
  thumbnailPath: string | null;
  createdAt: string;
}

export interface AttachmentRow {
  id: string;
  password_id: string | null;
  note_id: string | null;
  card_id: string | null;
  identity_id: string | null;
  file_name: string;
  file_size: number;
  mime_type: string;
  encrypted_path: string;
  thumbnail_path: string | null;
  created_at: string;
}

export interface CreateAttachmentDTO {
  passwordId?: string;
  noteId?: string;
  cardId?: string;
  identityId?: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  fileUri: string;
}

// ============================================
// Credit Cards
// ============================================

export type CardType = 'visa' | 'mastercard' | 'amex' | 'discover' | 'diners' | 'jcb' | 'unionpay' | 'other';

export interface CreditCard {
  id: string;
  name: string;
  cardholderNameEncrypted: EncryptedData;
  cardNumberEncrypted: EncryptedData;
  expiryMonthEncrypted: EncryptedData;
  expiryYearEncrypted: EncryptedData;
  cvvEncrypted: EncryptedData;
  cardType: CardType | null;
  billingAddressEncrypted: EncryptedData | null;
  pinEncrypted: EncryptedData | null;
  notesEncrypted: EncryptedData | null;
  color: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedCreditCard {
  id: string;
  name: string;
  cardholderName: string;
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  cvv: string;
  cardType: CardType | null;
  billingAddress: string | null;
  pin: string | null;
  notes: string | null;
  color: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreditCardRow {
  id: string;
  name: string;
  cardholder_name_encrypted: string;
  cardholder_name_iv: string;
  cardholder_name_tag: string;
  card_number_encrypted: string;
  card_number_iv: string;
  card_number_tag: string;
  expiry_month_encrypted: string;
  expiry_month_iv: string;
  expiry_month_tag: string;
  expiry_year_encrypted: string;
  expiry_year_iv: string;
  expiry_year_tag: string;
  cvv_encrypted: string;
  cvv_iv: string;
  cvv_tag: string;
  card_type: string | null;
  billing_address_encrypted: string | null;
  billing_address_iv: string | null;
  billing_address_tag: string | null;
  pin_encrypted: string | null;
  pin_iv: string | null;
  pin_tag: string | null;
  notes_encrypted: string | null;
  notes_iv: string | null;
  notes_tag: string | null;
  color: string | null;
  is_favorite: number;
  created_at: string;
  updated_at: string;
}

export interface CreateCreditCardDTO {
  name: string;
  cardholderName: string;
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  cvv: string;
  cardType?: CardType;
  billingAddress?: string;
  pin?: string;
  notes?: string;
  color?: string;
}

// ============================================
// Identity Documents
// ============================================

export type IdentityType =
  | 'passport'
  | 'drivers_license'
  | 'national_id'
  | 'social_security'
  | 'tax_id'
  | 'health_insurance'
  | 'membership'
  | 'other';

export interface Identity {
  id: string;
  name: string;
  identityType: IdentityType;

  // Personal Info
  firstNameEncrypted: EncryptedData | null;
  middleNameEncrypted: EncryptedData | null;
  lastNameEncrypted: EncryptedData | null;

  // Document Info
  documentNumberEncrypted: EncryptedData | null;
  issueDate: string | null;
  expiryDate: string | null;
  issuingAuthority: string | null;
  issuingCountry: string | null;

  // Contact
  emailEncrypted: EncryptedData | null;
  phoneEncrypted: EncryptedData | null;

  // Address
  addressLine1Encrypted: EncryptedData | null;
  addressLine2Encrypted: EncryptedData | null;
  cityEncrypted: EncryptedData | null;
  stateEncrypted: EncryptedData | null;
  postalCodeEncrypted: EncryptedData | null;
  country: string | null;

  // Additional
  dateOfBirthEncrypted: EncryptedData | null;
  gender: string | null;
  nationality: string | null;

  notesEncrypted: EncryptedData | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedIdentity {
  id: string;
  name: string;
  identityType: IdentityType;

  firstName: string | null;
  middleName: string | null;
  lastName: string | null;

  documentNumber: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  issuingAuthority: string | null;
  issuingCountry: string | null;

  email: string | null;
  phone: string | null;

  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;

  dateOfBirth: string | null;
  gender: string | null;
  nationality: string | null;

  notes: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIdentityDTO {
  name: string;
  identityType: IdentityType;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  documentNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  issuingAuthority?: string;
  issuingCountry?: string;
  email?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  dateOfBirth?: string;
  gender?: string;
  nationality?: string;
  notes?: string;
}

// ============================================
// Password Audit
// ============================================

export interface PasswordAuditResult {
  totalPasswords: number;
  weakPasswords: PasswordAuditItem[];
  reusedPasswords: ReusedPasswordGroup[];
  expiringPasswords: PasswordAuditItem[];
  breachedPasswords: PasswordAuditItem[];
  oldPasswords: PasswordAuditItem[];
  auditScore: number; // 0-100
  lastAuditDate: string;
}

export interface PasswordAuditItem {
  id: string;
  title: string;
  issue: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recommendation: string;
}

export interface ReusedPasswordGroup {
  passwordHash: string;
  count: number;
  passwords: { id: string; title: string }[];
}

// ============================================
// Accessibility
// ============================================

export interface AccessibilitySettings {
  fontScale: number;
  highContrast: boolean;
  reduceMotion: boolean;
  screenReaderOptimized: boolean;
  hapticFeedback: boolean;
}

export interface AccessibilitySettingsRow {
  id: string;
  font_scale: number;
  high_contrast: number;
  reduce_motion: number;
  screen_reader_optimized: number;
  haptic_feedback: number;
  updated_at: string;
}
