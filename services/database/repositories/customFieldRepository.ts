import { getDatabase } from '../index';
import { generateUUID, encrypt, decrypt } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type { CustomField, CustomFieldRow, DecryptedCustomField, CreateCustomFieldDTO, CustomFieldType } from '@/types';

function rowToField(row: CustomFieldRow): CustomField {
  return {
    id: row.id,
    passwordId: row.password_id,
    fieldName: row.field_name,
    fieldValueEncrypted: {
      ciphertext: row.field_value_encrypted,
      iv: row.field_value_iv,
      tag: row.field_value_tag,
    },
    fieldType: row.field_type as CustomFieldType,
    isHidden: row.is_hidden === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

export const customFieldRepository = {
  /**
   * Create a new custom field
   */
  async create(data: CreateCustomFieldDTO): Promise<string> {
    const key = await getEncryptionKey();
    if (!key) {
      throw new Error('Vault is locked');
    }

    const db = await getDatabase();
    const id = await generateUUID();
    const encrypted = await encrypt(data.fieldValue, key);

    // Get max sort order
    const maxResult = await db.getFirstAsync<{ max_order: number | null }>(
      'SELECT MAX(sort_order) as max_order FROM custom_fields WHERE password_id = ?',
      [data.passwordId]
    );
    const sortOrder = (maxResult?.max_order ?? 0) + 1;

    await db.runAsync(
      `INSERT INTO custom_fields (id, password_id, field_name, field_value_encrypted, field_value_iv, field_value_tag, field_type, is_hidden, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.passwordId,
        data.fieldName,
        encrypted.ciphertext,
        encrypted.iv,
        encrypted.tag,
        data.fieldType || 'text',
        data.isHidden ? 1 : 0,
        sortOrder,
      ]
    );

    return id;
  },

  /**
   * Get all custom fields for a password
   */
  async findByPasswordId(passwordId: string): Promise<CustomField[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<CustomFieldRow>(
      'SELECT * FROM custom_fields WHERE password_id = ? ORDER BY sort_order',
      [passwordId]
    );

    return rows.map(rowToField);
  },

  /**
   * Get decrypted custom fields for a password
   */
  async getDecryptedFields(passwordId: string): Promise<DecryptedCustomField[]> {
    const key = await getEncryptionKey();
    if (!key) {
      throw new Error('Vault is locked');
    }

    const fields = await this.findByPasswordId(passwordId);
    const decrypted: DecryptedCustomField[] = [];

    for (const field of fields) {
      try {
        const value = await decrypt(field.fieldValueEncrypted, key);
        decrypted.push({
          id: field.id,
          passwordId: field.passwordId,
          fieldName: field.fieldName,
          fieldValue: value,
          fieldType: field.fieldType,
          isHidden: field.isHidden,
          sortOrder: field.sortOrder,
          createdAt: field.createdAt,
        });
      } catch (error) {
        console.error(`Failed to decrypt custom field ${field.id}:`, error);
      }
    }

    return decrypted;
  },

  /**
   * Update a custom field
   */
  async update(
    id: string,
    data: { fieldName?: string; fieldValue?: string; fieldType?: CustomFieldType; isHidden?: boolean }
  ): Promise<void> {
    const db = await getDatabase();
    const updates: string[] = [];
    const values: (string | number)[] = [];

    if (data.fieldName !== undefined) {
      updates.push('field_name = ?');
      values.push(data.fieldName);
    }

    if (data.fieldValue !== undefined) {
      const key = await getEncryptionKey();
      if (!key) {
        throw new Error('Vault is locked');
      }
      const encrypted = await encrypt(data.fieldValue, key);
      updates.push('field_value_encrypted = ?, field_value_iv = ?, field_value_tag = ?');
      values.push(encrypted.ciphertext, encrypted.iv, encrypted.tag);
    }

    if (data.fieldType !== undefined) {
      updates.push('field_type = ?');
      values.push(data.fieldType);
    }

    if (data.isHidden !== undefined) {
      updates.push('is_hidden = ?');
      values.push(data.isHidden ? 1 : 0);
    }

    if (updates.length === 0) return;

    values.push(id);
    await db.runAsync(`UPDATE custom_fields SET ${updates.join(', ')} WHERE id = ?`, values);
  },

  /**
   * Delete a custom field
   */
  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM custom_fields WHERE id = ?', [id]);
  },

  /**
   * Delete all custom fields for a password
   */
  async deleteByPasswordId(passwordId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM custom_fields WHERE password_id = ?', [passwordId]);
  },

  /**
   * Update sort order
   */
  async updateSortOrder(orderedIds: string[]): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.runAsync('UPDATE custom_fields SET sort_order = ? WHERE id = ?', [i + 1, orderedIds[i]]);
      }
    });
  },
};
