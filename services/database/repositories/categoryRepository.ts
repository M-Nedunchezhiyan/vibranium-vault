import { getDatabase } from '../index';
import { generateUUID } from '@/services/crypto';
import type { Category, CategoryWithCount, CreateCategoryDTO, UpdateCategoryDTO, CategoryRow } from '@/types';

function rowToCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    isDefault: row.is_default === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

export const categoryRepository = {
  /**
   * Create a new category
   */
  async create(data: CreateCategoryDTO): Promise<string> {
    const db = await getDatabase();
    const id = await generateUUID();
    const now = new Date().toISOString();

    // Get max sort order
    const maxResult = await db.getFirstAsync<{ max_order: number | null }>(
      'SELECT MAX(sort_order) as max_order FROM categories'
    );
    const sortOrder = (maxResult?.max_order ?? 0) + 1;

    await db.runAsync(
      `INSERT INTO categories (id, name, icon, color, is_default, sort_order, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      [id, data.name, data.icon, data.color, sortOrder, now]
    );

    return id;
  },

  /**
   * Get a category by ID
   */
  async findById(id: string): Promise<Category | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<CategoryRow>(
      'SELECT * FROM categories WHERE id = ?',
      [id]
    );

    if (!row) {
      return null;
    }

    return rowToCategory(row);
  },

  /**
   * Get a category by name
   */
  async findByName(name: string): Promise<Category | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<CategoryRow>(
      'SELECT * FROM categories WHERE name = ?',
      [name]
    );

    if (!row) {
      return null;
    }

    return rowToCategory(row);
  },

  /**
   * Get all categories
   */
  async findAll(): Promise<Category[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<CategoryRow>(
      'SELECT * FROM categories ORDER BY sort_order'
    );

    return rows.map(rowToCategory);
  },

  /**
   * Get all categories with password count
   */
  async findAllWithCount(): Promise<CategoryWithCount[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<CategoryRow & { password_count: number }>(
      `SELECT c.*, COUNT(p.id) as password_count
       FROM categories c
       LEFT JOIN passwords p ON c.id = p.category_id
       GROUP BY c.id
       ORDER BY c.sort_order`
    );

    return rows.map(row => ({
      ...rowToCategory(row),
      passwordCount: row.password_count,
    }));
  },

  /**
   * Update a category
   */
  async update(id: string, data: UpdateCategoryDTO): Promise<void> {
    const db = await getDatabase();

    const updates: string[] = [];
    const values: (string | number)[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }

    if (data.icon !== undefined) {
      updates.push('icon = ?');
      values.push(data.icon);
    }

    if (data.color !== undefined) {
      updates.push('color = ?');
      values.push(data.color);
    }

    if (data.sortOrder !== undefined) {
      updates.push('sort_order = ?');
      values.push(data.sortOrder);
    }

    if (updates.length === 0) {
      return;
    }

    values.push(id);

    await db.runAsync(
      `UPDATE categories SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
  },

  /**
   * Update sort order for multiple categories
   */
  async updateSortOrder(orderedIds: string[]): Promise<void> {
    const db = await getDatabase();

    await db.withTransactionAsync(async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.runAsync(
          'UPDATE categories SET sort_order = ? WHERE id = ?',
          [i + 1, orderedIds[i]]
        );
      }
    });
  },

  /**
   * Delete a category
   * Note: Passwords in this category will have their category_id set to null
   */
  async delete(id: string): Promise<void> {
    const db = await getDatabase();

    // Check if it's a default category
    const category = await db.getFirstAsync<{ is_default: number }>(
      'SELECT is_default FROM categories WHERE id = ?',
      [id]
    );

    if (category?.is_default === 1) {
      throw new Error('Cannot delete default categories');
    }

    // Set category_id to null for passwords in this category
    await db.runAsync(
      'UPDATE passwords SET category_id = NULL WHERE category_id = ?',
      [id]
    );

    // Delete the category
    await db.runAsync('DELETE FROM categories WHERE id = ?', [id]);
  },

  /**
   * Get category count
   */
  async count(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM categories'
    );
    return result?.count ?? 0;
  },

  /**
   * Check if category name exists
   */
  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    const db = await getDatabase();

    let query = 'SELECT COUNT(*) as count FROM categories WHERE name = ?';
    const params: string[] = [name];

    if (excludeId) {
      query += ' AND id != ?';
      params.push(excludeId);
    }

    const result = await db.getFirstAsync<{ count: number }>(query, params);
    return (result?.count ?? 0) > 0;
  },
};
