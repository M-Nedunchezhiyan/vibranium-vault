import { create } from 'zustand';
import { passwordRepository, categoryRepository } from '@/services/database';
import { encrypt, decrypt } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import type {
  DecryptedPassword,
  PasswordEntry,
  CreatePasswordDTO,
  UpdatePasswordDTO,
  Category,
  CategoryWithCount,
} from '@/types';

interface VaultState {
  passwords: DecryptedPassword[];
  categories: CategoryWithCount[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  selectedCategoryId: string | null;
  showFavoritesOnly: boolean;
}

interface VaultStore extends VaultState {
  // Password actions
  loadPasswords: () => Promise<void>;
  addPassword: (data: CreatePasswordDTO) => Promise<string | null>;
  updatePassword: (id: string, data: UpdatePasswordDTO) => Promise<boolean>;
  deletePassword: (id: string) => Promise<boolean>;
  toggleFavorite: (id: string) => Promise<boolean>;
  getPassword: (id: string) => DecryptedPassword | undefined;

  // Category actions
  loadCategories: () => Promise<void>;
  addCategory: (name: string, icon: string, color: string) => Promise<string | null>;
  updateCategory: (id: string, name: string, icon: string, color: string) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<boolean>;

  // Filter actions
  setSearchQuery: (query: string) => void;
  setSelectedCategory: (categoryId: string | null) => void;
  setShowFavoritesOnly: (show: boolean) => void;

  // Computed
  getFilteredPasswords: () => DecryptedPassword[];

  // Refresh
  refreshVault: () => Promise<void>;
  clearVault: () => void;
}

export const useVaultStore = create<VaultStore>((set, get) => ({
  // Initial state
  passwords: [],
  categories: [],
  isLoading: false,
  error: null,
  searchQuery: '',
  selectedCategoryId: null,
  showFavoritesOnly: false,

  // Load all passwords
  loadPasswords: async () => {
    set({ isLoading: true, error: null });

    try {
      const key = await getEncryptionKey();
      if (!key) {
        set({ isLoading: false, error: 'Vault is locked' });
        return;
      }

      const encryptedPasswords = await passwordRepository.findAll();
      const decryptedPasswords = await decryptPasswords(encryptedPasswords, key);

      set({ passwords: decryptedPasswords, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load passwords',
      });
    }
  },

  // Add a new password
  addPassword: async (data: CreatePasswordDTO) => {
    try {
      const key = await getEncryptionKey();
      if (!key) {
        set({ error: 'Vault is locked' });
        return null;
      }

      // Encrypt sensitive fields
      const passwordEncrypted = await encrypt(data.password, key);
      const notesEncrypted = data.notes ? await encrypt(data.notes, key) : null;

      const id = await passwordRepository.create({
        title: data.title,
        username: data.username || null,
        email: data.email || null,
        passwordEncrypted,
        url: data.url || null,
        notesEncrypted,
        categoryId: data.categoryId || null,
        isFavorite: data.isFavorite || false,
      });

      // Reload passwords
      await get().loadPasswords();
      await get().loadCategories(); // Update counts

      return id;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to add password',
      });
      return null;
    }
  },

  // Update a password
  updatePassword: async (id: string, data: UpdatePasswordDTO) => {
    try {
      const key = await getEncryptionKey();
      if (!key) {
        set({ error: 'Vault is locked' });
        return false;
      }

      const updateData: Parameters<typeof passwordRepository.update>[1] = {};

      if (data.title !== undefined) updateData.title = data.title;
      if (data.username !== undefined) updateData.username = data.username;
      if (data.email !== undefined) updateData.email = data.email;
      if (data.url !== undefined) updateData.url = data.url;
      if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;
      if (data.isFavorite !== undefined) updateData.isFavorite = data.isFavorite;

      if (data.password !== undefined) {
        updateData.passwordEncrypted = await encrypt(data.password, key);
      }

      if (data.notes !== undefined) {
        updateData.notesEncrypted = data.notes ? await encrypt(data.notes, key) : null;
      }

      await passwordRepository.update(id, updateData);

      // Reload passwords
      await get().loadPasswords();
      await get().loadCategories(); // Update counts

      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to update password',
      });
      return false;
    }
  },

  // Delete a password
  deletePassword: async (id: string) => {
    try {
      await passwordRepository.delete(id);

      // Update local state
      set((state) => ({
        passwords: state.passwords.filter((p) => p.id !== id),
      }));

      await get().loadCategories(); // Update counts

      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to delete password',
      });
      return false;
    }
  },

  // Toggle favorite
  toggleFavorite: async (id: string) => {
    try {
      const newValue = await passwordRepository.toggleFavorite(id);

      // Update local state
      set((state) => ({
        passwords: state.passwords.map((p) =>
          p.id === id ? { ...p, isFavorite: newValue } : p
        ),
      }));

      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to toggle favorite',
      });
      return false;
    }
  },

  // Get a single password
  getPassword: (id: string) => {
    return get().passwords.find((p) => p.id === id);
  },

  // Load categories
  loadCategories: async () => {
    try {
      const categories = await categoryRepository.findAllWithCount();
      set({ categories });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load categories',
      });
    }
  },

  // Add category
  addCategory: async (name: string, icon: string, color: string) => {
    try {
      const id = await categoryRepository.create({ name, icon, color });
      await get().loadCategories();
      return id;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to add category',
      });
      return null;
    }
  },

  // Update category
  updateCategory: async (id: string, name: string, icon: string, color: string) => {
    try {
      await categoryRepository.update(id, { name, icon, color });
      await get().loadCategories();
      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to update category',
      });
      return false;
    }
  },

  // Delete category
  deleteCategory: async (id: string) => {
    try {
      await categoryRepository.delete(id);
      await get().loadCategories();
      await get().loadPasswords(); // Reload to update category references
      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to delete category',
      });
      return false;
    }
  },

  // Set search query
  setSearchQuery: (query: string) => {
    set({ searchQuery: query });
  },

  // Set selected category
  setSelectedCategory: (categoryId: string | null) => {
    set({ selectedCategoryId: categoryId });
  },

  // Set favorites filter
  setShowFavoritesOnly: (show: boolean) => {
    set({ showFavoritesOnly: show });
  },

  // Get filtered passwords
  getFilteredPasswords: () => {
    const { passwords, searchQuery, selectedCategoryId, showFavoritesOnly } = get();

    let filtered = passwords;

    // Filter by favorites
    if (showFavoritesOnly) {
      filtered = filtered.filter((p) => p.isFavorite);
    }

    // Filter by category
    if (selectedCategoryId) {
      filtered = filtered.filter((p) => p.categoryId === selectedCategoryId);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(query) ||
          p.username?.toLowerCase().includes(query) ||
          p.email?.toLowerCase().includes(query) ||
          p.url?.toLowerCase().includes(query)
      );
    }

    return filtered;
  },

  // Refresh vault
  refreshVault: async () => {
    await Promise.all([get().loadPasswords(), get().loadCategories()]);
  },

  // Clear vault (on lock)
  clearVault: () => {
    set({
      passwords: [],
      searchQuery: '',
      selectedCategoryId: null,
      showFavoritesOnly: false,
    });
  },
}));

// Helper function to decrypt passwords
async function decryptPasswords(
  encrypted: PasswordEntry[],
  key: Uint8Array
): Promise<DecryptedPassword[]> {
  const decrypted: DecryptedPassword[] = [];

  for (const entry of encrypted) {
    try {
      const password = await decrypt(entry.passwordEncrypted, key);
      const notes = entry.notesEncrypted
        ? await decrypt(entry.notesEncrypted, key)
        : null;

      decrypted.push({
        id: entry.id,
        title: entry.title,
        username: entry.username,
        email: entry.email,
        password,
        url: entry.url,
        notes,
        categoryId: entry.categoryId,
        isFavorite: entry.isFavorite,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
      });
    } catch (error) {
      console.error(`Failed to decrypt password ${entry.id}:`, error);
    }
  }

  return decrypted;
}
