import { getDatabase } from '../index';
import { encrypt, decrypt, generateUUID } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type {
  TOTPCode,
  DecryptedTOTPCode,
  TOTPCodeRow,
  CreateTOTPDTO,
  TOTPAlgorithm,
} from '@/types';

function rowToTOTPCode(row: TOTPCodeRow): TOTPCode {
  return {
    id: row.id,
    passwordId: row.password_id,
    name: row.name,
    secretEncrypted: {
      ciphertext: row.secret_encrypted,
      iv: row.secret_iv,
      tag: row.secret_tag,
    },
    issuer: row.issuer,
    algorithm: row.algorithm as TOTPAlgorithm,
    digits: row.digits,
    period: row.period,
    icon: row.icon,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const totpRepository = {
  async findAll(): Promise<DecryptedTOTPCode[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const rows = await db.getAllAsync<TOTPCodeRow>(
      'SELECT * FROM totp_codes ORDER BY sort_order ASC, created_at DESC'
    );

    const decrypted: DecryptedTOTPCode[] = [];
    for (const row of rows) {
      try {
        const code = rowToTOTPCode(row);
        const secret = await decrypt(code.secretEncrypted, key);
        decrypted.push({
          id: code.id,
          passwordId: code.passwordId,
          name: code.name,
          secret,
          issuer: code.issuer,
          algorithm: code.algorithm,
          digits: code.digits,
          period: code.period,
          icon: code.icon,
          sortOrder: code.sortOrder,
          createdAt: code.createdAt,
          updatedAt: code.updatedAt,
        });
      } catch (error) {
        console.error('Failed to decrypt TOTP code:', row.id, error);
      }
    }

    return decrypted;
  },

  async findById(id: string): Promise<DecryptedTOTPCode | null> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const row = await db.getFirstAsync<TOTPCodeRow>(
      'SELECT * FROM totp_codes WHERE id = ?',
      [id]
    );

    if (!row) return null;

    const code = rowToTOTPCode(row);
    const secret = await decrypt(code.secretEncrypted, key);

    return {
      id: code.id,
      passwordId: code.passwordId,
      name: code.name,
      secret,
      issuer: code.issuer,
      algorithm: code.algorithm,
      digits: code.digits,
      period: code.period,
      icon: code.icon,
      sortOrder: code.sortOrder,
      createdAt: code.createdAt,
      updatedAt: code.updatedAt,
    };
  },

  async findByPasswordId(passwordId: string): Promise<DecryptedTOTPCode[]> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const rows = await db.getAllAsync<TOTPCodeRow>(
      'SELECT * FROM totp_codes WHERE password_id = ? ORDER BY sort_order ASC',
      [passwordId]
    );

    const decrypted: DecryptedTOTPCode[] = [];
    for (const row of rows) {
      try {
        const code = rowToTOTPCode(row);
        const secret = await decrypt(code.secretEncrypted, key);
        decrypted.push({
          id: code.id,
          passwordId: code.passwordId,
          name: code.name,
          secret,
          issuer: code.issuer,
          algorithm: code.algorithm,
          digits: code.digits,
          period: code.period,
          icon: code.icon,
          sortOrder: code.sortOrder,
          createdAt: code.createdAt,
          updatedAt: code.updatedAt,
        });
      } catch (error) {
        console.error('Failed to decrypt TOTP code:', row.id, error);
      }
    }

    return decrypted;
  },

  async create(dto: CreateTOTPDTO): Promise<string> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const id = await generateUUID();
    const encrypted = await encrypt(dto.secret, key);
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO totp_codes (
        id, password_id, name, secret_encrypted, secret_iv, secret_tag,
        issuer, algorithm, digits, period, icon, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        dto.passwordId || null,
        dto.name,
        encrypted.ciphertext,
        encrypted.iv,
        encrypted.tag,
        dto.issuer || null,
        dto.algorithm || 'SHA1',
        dto.digits || 6,
        dto.period || 30,
        dto.icon || null,
        now,
        now,
      ]
    );

    return id;
  },

  async update(
    id: string,
    updates: Partial<Omit<CreateTOTPDTO, 'secret'>> & { secret?: string }
  ): Promise<boolean> {
    const db = await getDatabase();
    const key = await getEncryptionKey();
    if (!key) throw new Error('Vault is locked');

    const setClauses: string[] = ['updated_at = ?'];
    const values: any[] = [new Date().toISOString()];

    if (updates.name !== undefined) {
      setClauses.push('name = ?');
      values.push(updates.name);
    }

    if (updates.passwordId !== undefined) {
      setClauses.push('password_id = ?');
      values.push(updates.passwordId);
    }

    if (updates.issuer !== undefined) {
      setClauses.push('issuer = ?');
      values.push(updates.issuer);
    }

    if (updates.algorithm !== undefined) {
      setClauses.push('algorithm = ?');
      values.push(updates.algorithm);
    }

    if (updates.digits !== undefined) {
      setClauses.push('digits = ?');
      values.push(updates.digits);
    }

    if (updates.period !== undefined) {
      setClauses.push('period = ?');
      values.push(updates.period);
    }

    if (updates.icon !== undefined) {
      setClauses.push('icon = ?');
      values.push(updates.icon);
    }

    if (updates.secret !== undefined) {
      const encrypted = await encrypt(updates.secret, key);
      setClauses.push('secret_encrypted = ?, secret_iv = ?, secret_tag = ?');
      values.push(encrypted.ciphertext, encrypted.iv, encrypted.tag);
    }

    values.push(id);

    const result = await db.runAsync(
      `UPDATE totp_codes SET ${setClauses.join(', ')} WHERE id = ?`,
      values
    );

    return result.changes > 0;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDatabase();
    const result = await db.runAsync('DELETE FROM totp_codes WHERE id = ?', [id]);
    return result.changes > 0;
  },

  async updateSortOrder(items: { id: string; sortOrder: number }[]): Promise<void> {
    const db = await getDatabase();

    for (const item of items) {
      await db.runAsync(
        'UPDATE totp_codes SET sort_order = ? WHERE id = ?',
        [item.sortOrder, item.id]
      );
    }
  },

  async count(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM totp_codes'
    );
    return result?.count || 0;
  },
};
