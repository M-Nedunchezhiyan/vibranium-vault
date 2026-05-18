import { getDatabase } from '../index';
import { encrypt, decrypt, generateUUID } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type {
  CreditCard,
  DecryptedCreditCard,
  CreditCardRow,
  CreateCreditCardDTO,
  CardType,
  EncryptedData,
} from '@/types';

function parseEncryptedField(
  ciphertext: string | null,
  iv: string | null,
  tag: string | null
): EncryptedData | null {
  if (!ciphertext || !iv || !tag) return null;
  return { ciphertext, iv, tag };
}

function rowToCreditCard(row: CreditCardRow): CreditCard {
  return {
    id: row.id,
    name: row.name,
    cardholderNameEncrypted: {
      ciphertext: row.cardholder_name_encrypted,
      iv: row.cardholder_name_iv,
      tag: row.cardholder_name_tag,
    },
    cardNumberEncrypted: {
      ciphertext: row.card_number_encrypted,
      iv: row.card_number_iv,
      tag: row.card_number_tag,
    },
    expiryMonthEncrypted: {
      ciphertext: row.expiry_month_encrypted,
      iv: row.expiry_month_iv,
      tag: row.expiry_month_tag,
    },
    expiryYearEncrypted: {
      ciphertext: row.expiry_year_encrypted,
      iv: row.expiry_year_iv,
      tag: row.expiry_year_tag,
    },
    cvvEncrypted: {
      ciphertext: row.cvv_encrypted,
      iv: row.cvv_iv,
      tag: row.cvv_tag,
    },
    cardType: row.card_type as CardType | null,
    billingAddressEncrypted: parseEncryptedField(
      row.billing_address_encrypted,
      row.billing_address_iv,
      row.billing_address_tag
    ),
    pinEncrypted: parseEncryptedField(row.pin_encrypted, row.pin_iv, row.pin_tag),
    notesEncrypted: parseEncryptedField(row.notes_encrypted, row.notes_iv, row.notes_tag),
    color: row.color,
    isFavorite: row.is_favorite === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function decryptCard(card: CreditCard, key: Uint8Array): Promise<DecryptedCreditCard> {
  return {
    id: card.id,
    name: card.name,
    cardholderName: await decrypt(card.cardholderNameEncrypted, key),
    cardNumber: await decrypt(card.cardNumberEncrypted, key),
    expiryMonth: await decrypt(card.expiryMonthEncrypted, key),
    expiryYear: await decrypt(card.expiryYearEncrypted, key),
    cvv: await decrypt(card.cvvEncrypted, key),
    cardType: card.cardType,
    billingAddress: card.billingAddressEncrypted
      ? await decrypt(card.billingAddressEncrypted, key)
      : null,
    pin: card.pinEncrypted ? await decrypt(card.pinEncrypted, key) : null,
    notes: card.notesEncrypted ? await decrypt(card.notesEncrypted, key) : null,
    color: card.color,
    isFavorite: card.isFavorite,
    createdAt: card.createdAt,
    updatedAt: card.updatedAt,
  };
}

/**
 * Detect card type from card number
 */
export function detectCardType(cardNumber: string): CardType {
  const cleaned = cardNumber.replace(/\s/g, '');

  if (/^4/.test(cleaned)) return 'visa';
  if (/^5[1-5]/.test(cleaned) || /^2[2-7]/.test(cleaned)) return 'mastercard';
  if (/^3[47]/.test(cleaned)) return 'amex';
  if (/^6(?:011|5)/.test(cleaned)) return 'discover';
  if (/^3(?:0[0-5]|[68])/.test(cleaned)) return 'diners';
  if (/^35/.test(cleaned)) return 'jcb';
  if (/^62/.test(cleaned)) return 'unionpay';

  return 'other';
}

/**
 * Format card number with spaces
 */
export function formatCardNumber(cardNumber: string): string {
  const cleaned = cardNumber.replace(/\s/g, '');
  const chunks = cleaned.match(/.{1,4}/g) || [];
  return chunks.join(' ');
}

/**
 * Mask card number for display
 */
export function maskCardNumber(cardNumber: string): string {
  const cleaned = cardNumber.replace(/\s/g, '');
  if (cleaned.length < 4) return cleaned;
  const lastFour = cleaned.slice(-4);
  const masked = '*'.repeat(cleaned.length - 4);
  return formatCardNumber(masked + lastFour);
}

export const creditCardRepository = {
  async findAll(): Promise<DecryptedCreditCard[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const rows = await db.getAllAsync<CreditCardRow>(
      'SELECT * FROM credit_cards ORDER BY is_favorite DESC, updated_at DESC'
    );

    const decrypted: DecryptedCreditCard[] = [];
    for (const row of rows) {
      try {
        const card = rowToCreditCard(row);
        decrypted.push(await decryptCard(card, key));
      } catch (error) {
        console.error('Failed to decrypt credit card:', row.id, error);
      }
    }

    return decrypted;
  },

  async findById(id: string): Promise<DecryptedCreditCard | null> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const row = await db.getFirstAsync<CreditCardRow>(
      'SELECT * FROM credit_cards WHERE id = ?',
      [id]
    );

    if (!row) return null;

    const card = rowToCreditCard(row);
    return decryptCard(card, key);
  },

  async create(dto: CreateCreditCardDTO): Promise<string> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const id = await generateUUID();
    const now = new Date().toISOString();

    // Encrypt required fields
    const cardholderNameEnc = await encrypt(dto.cardholderName, key);
    const cardNumberEnc = await encrypt(dto.cardNumber, key);
    const expiryMonthEnc = await encrypt(dto.expiryMonth, key);
    const expiryYearEnc = await encrypt(dto.expiryYear, key);
    const cvvEnc = await encrypt(dto.cvv, key);

    // Encrypt optional fields
    const billingAddressEnc = dto.billingAddress
      ? await encrypt(dto.billingAddress, key)
      : null;
    const pinEnc = dto.pin ? await encrypt(dto.pin, key) : null;
    const notesEnc = dto.notes ? await encrypt(dto.notes, key) : null;

    // Auto-detect card type if not provided
    const cardType = dto.cardType || detectCardType(dto.cardNumber);

    await db.runAsync(
      `INSERT INTO credit_cards (
        id, name,
        cardholder_name_encrypted, cardholder_name_iv, cardholder_name_tag,
        card_number_encrypted, card_number_iv, card_number_tag,
        expiry_month_encrypted, expiry_month_iv, expiry_month_tag,
        expiry_year_encrypted, expiry_year_iv, expiry_year_tag,
        cvv_encrypted, cvv_iv, cvv_tag,
        card_type,
        billing_address_encrypted, billing_address_iv, billing_address_tag,
        pin_encrypted, pin_iv, pin_tag,
        notes_encrypted, notes_iv, notes_tag,
        color, is_favorite, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        dto.name,
        cardholderNameEnc.ciphertext,
        cardholderNameEnc.iv,
        cardholderNameEnc.tag,
        cardNumberEnc.ciphertext,
        cardNumberEnc.iv,
        cardNumberEnc.tag,
        expiryMonthEnc.ciphertext,
        expiryMonthEnc.iv,
        expiryMonthEnc.tag,
        expiryYearEnc.ciphertext,
        expiryYearEnc.iv,
        expiryYearEnc.tag,
        cvvEnc.ciphertext,
        cvvEnc.iv,
        cvvEnc.tag,
        cardType,
        billingAddressEnc?.ciphertext || null,
        billingAddressEnc?.iv || null,
        billingAddressEnc?.tag || null,
        pinEnc?.ciphertext || null,
        pinEnc?.iv || null,
        pinEnc?.tag || null,
        notesEnc?.ciphertext || null,
        notesEnc?.iv || null,
        notesEnc?.tag || null,
        dto.color || null,
        0,
        now,
        now,
      ]
    );

    return id;
  },

  async update(id: string, updates: Partial<CreateCreditCardDTO>): Promise<boolean> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const setClauses: string[] = ['updated_at = ?'];
    const values: any[] = [new Date().toISOString()];

    if (updates.name !== undefined) {
      setClauses.push('name = ?');
      values.push(updates.name);
    }

    if (updates.cardholderName !== undefined) {
      const enc = await encrypt(updates.cardholderName, key);
      setClauses.push(
        'cardholder_name_encrypted = ?, cardholder_name_iv = ?, cardholder_name_tag = ?'
      );
      values.push(enc.ciphertext, enc.iv, enc.tag);
    }

    if (updates.cardNumber !== undefined) {
      const enc = await encrypt(updates.cardNumber, key);
      setClauses.push('card_number_encrypted = ?, card_number_iv = ?, card_number_tag = ?');
      values.push(enc.ciphertext, enc.iv, enc.tag);

      // Update card type
      const cardType = updates.cardType || detectCardType(updates.cardNumber);
      setClauses.push('card_type = ?');
      values.push(cardType);
    }

    if (updates.expiryMonth !== undefined) {
      const enc = await encrypt(updates.expiryMonth, key);
      setClauses.push('expiry_month_encrypted = ?, expiry_month_iv = ?, expiry_month_tag = ?');
      values.push(enc.ciphertext, enc.iv, enc.tag);
    }

    if (updates.expiryYear !== undefined) {
      const enc = await encrypt(updates.expiryYear, key);
      setClauses.push('expiry_year_encrypted = ?, expiry_year_iv = ?, expiry_year_tag = ?');
      values.push(enc.ciphertext, enc.iv, enc.tag);
    }

    if (updates.cvv !== undefined) {
      const enc = await encrypt(updates.cvv, key);
      setClauses.push('cvv_encrypted = ?, cvv_iv = ?, cvv_tag = ?');
      values.push(enc.ciphertext, enc.iv, enc.tag);
    }

    if (updates.billingAddress !== undefined) {
      if (updates.billingAddress) {
        const enc = await encrypt(updates.billingAddress, key);
        setClauses.push(
          'billing_address_encrypted = ?, billing_address_iv = ?, billing_address_tag = ?'
        );
        values.push(enc.ciphertext, enc.iv, enc.tag);
      } else {
        setClauses.push(
          'billing_address_encrypted = NULL, billing_address_iv = NULL, billing_address_tag = NULL'
        );
      }
    }

    if (updates.pin !== undefined) {
      if (updates.pin) {
        const enc = await encrypt(updates.pin, key);
        setClauses.push('pin_encrypted = ?, pin_iv = ?, pin_tag = ?');
        values.push(enc.ciphertext, enc.iv, enc.tag);
      } else {
        setClauses.push('pin_encrypted = NULL, pin_iv = NULL, pin_tag = NULL');
      }
    }

    if (updates.notes !== undefined) {
      if (updates.notes) {
        const enc = await encrypt(updates.notes, key);
        setClauses.push('notes_encrypted = ?, notes_iv = ?, notes_tag = ?');
        values.push(enc.ciphertext, enc.iv, enc.tag);
      } else {
        setClauses.push('notes_encrypted = NULL, notes_iv = NULL, notes_tag = NULL');
      }
    }

    if (updates.color !== undefined) {
      setClauses.push('color = ?');
      values.push(updates.color);
    }

    values.push(id);

    const result = await db.runAsync(
      `UPDATE credit_cards SET ${setClauses.join(', ')} WHERE id = ?`,
      values
    );

    return result.changes > 0;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync('DELETE FROM credit_cards WHERE id = ?', [id]);
    return result.changes > 0;
  },

  async toggleFavorite(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync(
      `UPDATE credit_cards
       SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END,
           updated_at = ?
       WHERE id = ?`,
      [new Date().toISOString(), id]
    );
    return result.changes > 0;
  },

  async count(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM credit_cards'
    );
    return result?.count || 0;
  },
};
