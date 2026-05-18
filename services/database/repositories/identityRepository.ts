import { getDatabase } from '../index';
import { encrypt, decrypt, generateUUID } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type {
  Identity,
  DecryptedIdentity,
  CreateIdentityDTO,
  IdentityType,
  EncryptedData,
} from '@/types';

interface IdentityRow {
  id: string;
  name: string;
  identity_type: string;
  first_name_encrypted: string | null;
  first_name_iv: string | null;
  first_name_tag: string | null;
  middle_name_encrypted: string | null;
  middle_name_iv: string | null;
  middle_name_tag: string | null;
  last_name_encrypted: string | null;
  last_name_iv: string | null;
  last_name_tag: string | null;
  document_number_encrypted: string | null;
  document_number_iv: string | null;
  document_number_tag: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  issuing_authority: string | null;
  issuing_country: string | null;
  email_encrypted: string | null;
  email_iv: string | null;
  email_tag: string | null;
  phone_encrypted: string | null;
  phone_iv: string | null;
  phone_tag: string | null;
  address_line1_encrypted: string | null;
  address_line1_iv: string | null;
  address_line1_tag: string | null;
  address_line2_encrypted: string | null;
  address_line2_iv: string | null;
  address_line2_tag: string | null;
  city_encrypted: string | null;
  city_iv: string | null;
  city_tag: string | null;
  state_encrypted: string | null;
  state_iv: string | null;
  state_tag: string | null;
  postal_code_encrypted: string | null;
  postal_code_iv: string | null;
  postal_code_tag: string | null;
  country: string | null;
  date_of_birth_encrypted: string | null;
  date_of_birth_iv: string | null;
  date_of_birth_tag: string | null;
  gender: string | null;
  nationality: string | null;
  notes_encrypted: string | null;
  notes_iv: string | null;
  notes_tag: string | null;
  is_favorite: number;
  created_at: string;
  updated_at: string;
}

function parseEncryptedField(
  ciphertext: string | null,
  iv: string | null,
  tag: string | null
): EncryptedData | null {
  if (!ciphertext || !iv || !tag) return null;
  return { ciphertext, iv, tag };
}

async function decryptOptionalField(
  field: EncryptedData | null,
  key: Uint8Array
): Promise<string | null> {
  if (!field) return null;
  return decrypt(field, key);
}

export const identityRepository = {
  async findAll(): Promise<DecryptedIdentity[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const rows = await db.getAllAsync<IdentityRow>(
      'SELECT * FROM identities ORDER BY is_favorite DESC, updated_at DESC'
    );

    const decrypted: DecryptedIdentity[] = [];
    for (const row of rows) {
      try {
        decrypted.push(await decryptIdentityRow(row, key));
      } catch (error) {
        console.error('Failed to decrypt identity:', row.id, error);
      }
    }

    return decrypted;
  },

  async findById(id: string): Promise<DecryptedIdentity | null> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const row = await db.getFirstAsync<IdentityRow>(
      'SELECT * FROM identities WHERE id = ?',
      [id]
    );

    if (!row) return null;
    return decryptIdentityRow(row, key);
  },

  async findByType(type: IdentityType): Promise<DecryptedIdentity[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const rows = await db.getAllAsync<IdentityRow>(
      'SELECT * FROM identities WHERE identity_type = ? ORDER BY updated_at DESC',
      [type]
    );

    const decrypted: DecryptedIdentity[] = [];
    for (const row of rows) {
      try {
        decrypted.push(await decryptIdentityRow(row, key));
      } catch (error) {
        console.error('Failed to decrypt identity:', row.id, error);
      }
    }

    return decrypted;
  },

  async findExpiring(daysAhead: number = 30): Promise<DecryptedIdentity[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    const rows = await db.getAllAsync<IdentityRow>(
      `SELECT * FROM identities
       WHERE expiry_date IS NOT NULL
         AND expiry_date <= ?
         AND expiry_date >= date('now')
       ORDER BY expiry_date ASC`,
      [futureDate.toISOString().split('T')[0]]
    );

    const decrypted: DecryptedIdentity[] = [];
    for (const row of rows) {
      try {
        decrypted.push(await decryptIdentityRow(row, key));
      } catch (error) {
        console.error('Failed to decrypt identity:', row.id, error);
      }
    }

    return decrypted;
  },

  async create(dto: CreateIdentityDTO): Promise<string> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const id = await generateUUID();
    const now = new Date().toISOString();

    // Encrypt all optional fields
    const firstNameEnc = dto.firstName ? await encrypt(dto.firstName, key) : null;
    const middleNameEnc = dto.middleName ? await encrypt(dto.middleName, key) : null;
    const lastNameEnc = dto.lastName ? await encrypt(dto.lastName, key) : null;
    const documentNumberEnc = dto.documentNumber
      ? await encrypt(dto.documentNumber, key)
      : null;
    const emailEnc = dto.email ? await encrypt(dto.email, key) : null;
    const phoneEnc = dto.phone ? await encrypt(dto.phone, key) : null;
    const addressLine1Enc = dto.addressLine1 ? await encrypt(dto.addressLine1, key) : null;
    const addressLine2Enc = dto.addressLine2 ? await encrypt(dto.addressLine2, key) : null;
    const cityEnc = dto.city ? await encrypt(dto.city, key) : null;
    const stateEnc = dto.state ? await encrypt(dto.state, key) : null;
    const postalCodeEnc = dto.postalCode ? await encrypt(dto.postalCode, key) : null;
    const dateOfBirthEnc = dto.dateOfBirth ? await encrypt(dto.dateOfBirth, key) : null;
    const notesEnc = dto.notes ? await encrypt(dto.notes, key) : null;

    await db.runAsync(
      `INSERT INTO identities (
        id, name, identity_type,
        first_name_encrypted, first_name_iv, first_name_tag,
        middle_name_encrypted, middle_name_iv, middle_name_tag,
        last_name_encrypted, last_name_iv, last_name_tag,
        document_number_encrypted, document_number_iv, document_number_tag,
        issue_date, expiry_date, issuing_authority, issuing_country,
        email_encrypted, email_iv, email_tag,
        phone_encrypted, phone_iv, phone_tag,
        address_line1_encrypted, address_line1_iv, address_line1_tag,
        address_line2_encrypted, address_line2_iv, address_line2_tag,
        city_encrypted, city_iv, city_tag,
        state_encrypted, state_iv, state_tag,
        postal_code_encrypted, postal_code_iv, postal_code_tag,
        country,
        date_of_birth_encrypted, date_of_birth_iv, date_of_birth_tag,
        gender, nationality,
        notes_encrypted, notes_iv, notes_tag,
        is_favorite, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        dto.name,
        dto.identityType,
        firstNameEnc?.ciphertext || null,
        firstNameEnc?.iv || null,
        firstNameEnc?.tag || null,
        middleNameEnc?.ciphertext || null,
        middleNameEnc?.iv || null,
        middleNameEnc?.tag || null,
        lastNameEnc?.ciphertext || null,
        lastNameEnc?.iv || null,
        lastNameEnc?.tag || null,
        documentNumberEnc?.ciphertext || null,
        documentNumberEnc?.iv || null,
        documentNumberEnc?.tag || null,
        dto.issueDate || null,
        dto.expiryDate || null,
        dto.issuingAuthority || null,
        dto.issuingCountry || null,
        emailEnc?.ciphertext || null,
        emailEnc?.iv || null,
        emailEnc?.tag || null,
        phoneEnc?.ciphertext || null,
        phoneEnc?.iv || null,
        phoneEnc?.tag || null,
        addressLine1Enc?.ciphertext || null,
        addressLine1Enc?.iv || null,
        addressLine1Enc?.tag || null,
        addressLine2Enc?.ciphertext || null,
        addressLine2Enc?.iv || null,
        addressLine2Enc?.tag || null,
        cityEnc?.ciphertext || null,
        cityEnc?.iv || null,
        cityEnc?.tag || null,
        stateEnc?.ciphertext || null,
        stateEnc?.iv || null,
        stateEnc?.tag || null,
        postalCodeEnc?.ciphertext || null,
        postalCodeEnc?.iv || null,
        postalCodeEnc?.tag || null,
        dto.country || null,
        dateOfBirthEnc?.ciphertext || null,
        dateOfBirthEnc?.iv || null,
        dateOfBirthEnc?.tag || null,
        dto.gender || null,
        dto.nationality || null,
        notesEnc?.ciphertext || null,
        notesEnc?.iv || null,
        notesEnc?.tag || null,
        0,
        now,
        now,
      ]
    );

    return id;
  },

  async update(id: string, updates: Partial<CreateIdentityDTO>): Promise<boolean> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const setClauses: string[] = ['updated_at = ?'];
    const values: any[] = [new Date().toISOString()];

    // Helper to add encrypted field update
    const addEncryptedField = async (
      fieldName: string,
      value: string | undefined
    ) => {
      if (value !== undefined) {
        if (value) {
          const enc = await encrypt(value, key);
          setClauses.push(
            `${fieldName}_encrypted = ?, ${fieldName}_iv = ?, ${fieldName}_tag = ?`
          );
          values.push(enc.ciphertext, enc.iv, enc.tag);
        } else {
          setClauses.push(
            `${fieldName}_encrypted = NULL, ${fieldName}_iv = NULL, ${fieldName}_tag = NULL`
          );
        }
      }
    };

    if (updates.name !== undefined) {
      setClauses.push('name = ?');
      values.push(updates.name);
    }

    if (updates.identityType !== undefined) {
      setClauses.push('identity_type = ?');
      values.push(updates.identityType);
    }

    await addEncryptedField('first_name', updates.firstName);
    await addEncryptedField('middle_name', updates.middleName);
    await addEncryptedField('last_name', updates.lastName);
    await addEncryptedField('document_number', updates.documentNumber);
    await addEncryptedField('email', updates.email);
    await addEncryptedField('phone', updates.phone);
    await addEncryptedField('address_line1', updates.addressLine1);
    await addEncryptedField('address_line2', updates.addressLine2);
    await addEncryptedField('city', updates.city);
    await addEncryptedField('state', updates.state);
    await addEncryptedField('postal_code', updates.postalCode);
    await addEncryptedField('date_of_birth', updates.dateOfBirth);
    await addEncryptedField('notes', updates.notes);

    if (updates.issueDate !== undefined) {
      setClauses.push('issue_date = ?');
      values.push(updates.issueDate);
    }

    if (updates.expiryDate !== undefined) {
      setClauses.push('expiry_date = ?');
      values.push(updates.expiryDate);
    }

    if (updates.issuingAuthority !== undefined) {
      setClauses.push('issuing_authority = ?');
      values.push(updates.issuingAuthority);
    }

    if (updates.issuingCountry !== undefined) {
      setClauses.push('issuing_country = ?');
      values.push(updates.issuingCountry);
    }

    if (updates.country !== undefined) {
      setClauses.push('country = ?');
      values.push(updates.country);
    }

    if (updates.gender !== undefined) {
      setClauses.push('gender = ?');
      values.push(updates.gender);
    }

    if (updates.nationality !== undefined) {
      setClauses.push('nationality = ?');
      values.push(updates.nationality);
    }

    values.push(id);

    const result = await db.runAsync(
      `UPDATE identities SET ${setClauses.join(', ')} WHERE id = ?`,
      values
    );

    return result.changes > 0;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync('DELETE FROM identities WHERE id = ?', [id]);
    return result.changes > 0;
  },

  async toggleFavorite(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync(
      `UPDATE identities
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
      'SELECT COUNT(*) as count FROM identities'
    );
    return result?.count || 0;
  },
};

async function decryptIdentityRow(
  row: IdentityRow,
  key: Uint8Array
): Promise<DecryptedIdentity> {
  return {
    id: row.id,
    name: row.name,
    identityType: row.identity_type as IdentityType,
    firstName: await decryptOptionalField(
      parseEncryptedField(row.first_name_encrypted, row.first_name_iv, row.first_name_tag),
      key
    ),
    middleName: await decryptOptionalField(
      parseEncryptedField(row.middle_name_encrypted, row.middle_name_iv, row.middle_name_tag),
      key
    ),
    lastName: await decryptOptionalField(
      parseEncryptedField(row.last_name_encrypted, row.last_name_iv, row.last_name_tag),
      key
    ),
    documentNumber: await decryptOptionalField(
      parseEncryptedField(
        row.document_number_encrypted,
        row.document_number_iv,
        row.document_number_tag
      ),
      key
    ),
    issueDate: row.issue_date,
    expiryDate: row.expiry_date,
    issuingAuthority: row.issuing_authority,
    issuingCountry: row.issuing_country,
    email: await decryptOptionalField(
      parseEncryptedField(row.email_encrypted, row.email_iv, row.email_tag),
      key
    ),
    phone: await decryptOptionalField(
      parseEncryptedField(row.phone_encrypted, row.phone_iv, row.phone_tag),
      key
    ),
    addressLine1: await decryptOptionalField(
      parseEncryptedField(
        row.address_line1_encrypted,
        row.address_line1_iv,
        row.address_line1_tag
      ),
      key
    ),
    addressLine2: await decryptOptionalField(
      parseEncryptedField(
        row.address_line2_encrypted,
        row.address_line2_iv,
        row.address_line2_tag
      ),
      key
    ),
    city: await decryptOptionalField(
      parseEncryptedField(row.city_encrypted, row.city_iv, row.city_tag),
      key
    ),
    state: await decryptOptionalField(
      parseEncryptedField(row.state_encrypted, row.state_iv, row.state_tag),
      key
    ),
    postalCode: await decryptOptionalField(
      parseEncryptedField(row.postal_code_encrypted, row.postal_code_iv, row.postal_code_tag),
      key
    ),
    country: row.country,
    dateOfBirth: await decryptOptionalField(
      parseEncryptedField(
        row.date_of_birth_encrypted,
        row.date_of_birth_iv,
        row.date_of_birth_tag
      ),
      key
    ),
    gender: row.gender,
    nationality: row.nationality,
    notes: await decryptOptionalField(
      parseEncryptedField(row.notes_encrypted, row.notes_iv, row.notes_tag),
      key
    ),
    isFavorite: row.is_favorite === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
