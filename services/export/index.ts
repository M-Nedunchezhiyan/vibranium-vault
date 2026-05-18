import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { getEncryptionKey } from '@/services/auth';
import { passwordRepository, categoryRepository } from '@/services/database';
import { tagRepository } from '@/services/database/repositories/tagRepository';
import { customFieldRepository } from '@/services/database/repositories/customFieldRepository';
import { decrypt, encrypt, generateUUID } from '@/services/crypto';
import { getDatabase } from '@/services/database';
import type { ExportFormat, ExportOptions, ImportSource, ImportOptions, ImportResult, DecryptedPassword } from '@/types';

/**
 * Export passwords to JSON or CSV format (unencrypted - for migration)
 */
export async function exportPasswords(options: ExportOptions): Promise<{
  success: boolean;
  filePath?: string;
  error?: string;
}> {
  try {
    const key = await getEncryptionKey();
    if (!key) {
      return { success: false, error: 'Vault is locked' };
    }

    // Get all data
    const encryptedPasswords = await passwordRepository.findAll();
    const categories = options.includeCategories ? await categoryRepository.findAll() : [];
    const tags = options.includeTags ? await tagRepository.findAll() : [];

    // Decrypt passwords
    const passwords: any[] = [];
    for (const entry of encryptedPasswords) {
      try {
        const password = await decrypt(entry.passwordEncrypted, key);
        const notes = entry.notesEncrypted ? await decrypt(entry.notesEncrypted, key) : null;

        const category = categories.find(c => c.id === entry.categoryId);
        const passwordTags = options.includeTags ? await tagRepository.findByPasswordId(entry.id) : [];
        const customFields = options.includeCustomFields
          ? await customFieldRepository.getDecryptedFields(entry.id)
          : [];

        passwords.push({
          title: entry.title,
          username: entry.username,
          email: entry.email,
          password,
          url: entry.url,
          notes,
          category: category?.name || null,
          tags: passwordTags.map(t => t.name),
          customFields: customFields.map(f => ({
            name: f.fieldName,
            value: f.fieldValue,
            type: f.fieldType,
          })),
          isFavorite: entry.isFavorite,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        });
      } catch (error) {
        console.error(`Failed to decrypt password ${entry.id}:`, error);
      }
    }

    // Generate export content
    let content: string;
    let extension: string;

    if (options.format === 'csv') {
      content = generateCSV(passwords);
      extension = '.csv';
    } else {
      content = JSON.stringify(
        {
          version: 1,
          exportedAt: new Date().toISOString(),
          passwords,
          categories: options.includeCategories ? categories.map(c => ({ name: c.name, icon: c.icon, color: c.color })) : [],
          tags: options.includeTags ? tags.map(t => ({ name: t.name, color: t.color })) : [],
        },
        null,
        2
      );
      extension = '.json';
    }

    // Write file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `SecureVault_Export_${timestamp}${extension}`;
    const filePath = `${FileSystem.documentDirectory}${fileName}`;

    await FileSystem.writeAsStringAsync(filePath, content);

    return { success: true, filePath };
  } catch (error) {
    console.error('Export failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Export failed',
    };
  }
}

/**
 * Share an exported file
 */
export async function shareExportFile(filePath: string): Promise<boolean> {
  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('Sharing is not available');
    }

    await Sharing.shareAsync(filePath, {
      mimeType: filePath.endsWith('.csv') ? 'text/csv' : 'application/json',
      dialogTitle: 'Export Passwords',
    });

    return true;
  } catch (error) {
    console.error('Share failed:', error);
    return false;
  }
}

/**
 * Pick a file for import
 */
export async function pickImportFile(): Promise<{
  success: boolean;
  filePath?: string;
  fileName?: string;
  error?: string;
}> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/csv', 'text/comma-separated-values'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { success: false, error: 'No file selected' };
    }

    const file = result.assets[0];
    return { success: true, filePath: file.uri, fileName: file.name };
  } catch (error) {
    console.error('Pick file failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to pick file',
    };
  }
}

/**
 * Import passwords from various sources
 */
export async function importPasswords(
  filePath: string,
  options: ImportOptions
): Promise<ImportResult> {
  const result: ImportResult = {
    success: false,
    imported: 0,
    skipped: 0,
    errors: [],
  };

  try {
    const key = await getEncryptionKey();
    if (!key) {
      result.errors.push('Vault is locked');
      return result;
    }

    const content = await FileSystem.readAsStringAsync(filePath);
    let passwords: any[] = [];

    // Parse based on source format
    switch (options.source) {
      case 'json':
        passwords = parseJSONExport(content);
        break;
      case 'csv':
        passwords = parseCSVImport(content);
        break;
      case '1password':
        passwords = parse1PasswordExport(content);
        break;
      case 'lastpass':
        passwords = parseLastPassExport(content);
        break;
      case 'bitwarden':
        passwords = parseBitwardenExport(content);
        break;
      case 'chrome':
        passwords = parseChromeExport(content);
        break;
      case 'firefox':
        passwords = parseFirefoxExport(content);
        break;
      default:
        result.errors.push(`Unknown import source: ${options.source}`);
        return result;
    }

    const db = await getDatabase();

    // Import each password
    for (const pwd of passwords) {
      try {
        // Handle category
        let categoryId: string | null = null;
        if (pwd.category && options.createCategories) {
          const existingCategory = await categoryRepository.findByName(pwd.category);
          if (existingCategory) {
            categoryId = existingCategory.id;
          } else {
            categoryId = await categoryRepository.create({
              name: pwd.category,
              icon: 'folder',
              color: '#6366f1',
            });
          }
        }

        // Check for duplicates
        const existingPasswords = await passwordRepository.findAll();
        const duplicate = existingPasswords.find(
          p => p.title === pwd.title && p.username === pwd.username
        );

        if (duplicate) {
          switch (options.duplicateHandling) {
            case 'skip':
              result.skipped++;
              continue;
            case 'rename':
              pwd.title = `${pwd.title} (Imported)`;
              break;
            case 'replace':
              await passwordRepository.delete(duplicate.id);
              break;
          }
        }

        // Encrypt and save
        const passwordEncrypted = await encrypt(pwd.password || '', key);
        const notesEncrypted = pwd.notes ? await encrypt(pwd.notes, key) : null;

        const passwordId = await passwordRepository.create({
          title: pwd.title || 'Untitled',
          username: pwd.username || null,
          email: pwd.email || null,
          passwordEncrypted,
          url: pwd.url || null,
          notesEncrypted,
          categoryId,
          isFavorite: pwd.isFavorite || false,
        });

        // Handle tags
        if (pwd.tags && options.createTags) {
          for (const tagName of pwd.tags) {
            let tag = await tagRepository.findByName(tagName);
            if (!tag) {
              const tagId = await tagRepository.create(tagName);
              tag = await tagRepository.findById(tagId);
            }
            if (tag) {
              await tagRepository.addTagToPassword(passwordId, tag.id);
            }
          }
        }

        result.imported++;
      } catch (error) {
        result.errors.push(`Failed to import "${pwd.title}": ${error}`);
      }
    }

    result.success = result.imported > 0 || result.skipped > 0;
    return result;
  } catch (error) {
    result.errors.push(error instanceof Error ? error.message : 'Import failed');
    return result;
  }
}

// CSV generation
function generateCSV(passwords: any[]): string {
  const headers = ['title', 'username', 'email', 'password', 'url', 'notes', 'category', 'tags'];
  const rows = [headers.join(',')];

  for (const pwd of passwords) {
    const row = [
      escapeCSV(pwd.title),
      escapeCSV(pwd.username || ''),
      escapeCSV(pwd.email || ''),
      escapeCSV(pwd.password),
      escapeCSV(pwd.url || ''),
      escapeCSV(pwd.notes || ''),
      escapeCSV(pwd.category || ''),
      escapeCSV((pwd.tags || []).join(';')),
    ];
    rows.push(row.join(','));
  }

  return rows.join('\n');
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

// JSON parser
function parseJSONExport(content: string): any[] {
  const data = JSON.parse(content);
  return data.passwords || data.items || data || [];
}

// CSV parser
function parseCSVImport(content: string): any[] {
  const lines = content.split('\n');
  if (lines.length < 2) return [];

  const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim());
  const passwords: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;

    const values = parseCSVLine(lines[i]);
    const pwd: any = {};

    headers.forEach((header, index) => {
      const value = values[index] || '';
      switch (header) {
        case 'name':
        case 'title':
          pwd.title = value;
          break;
        case 'username':
        case 'login':
        case 'user':
          pwd.username = value;
          break;
        case 'email':
          pwd.email = value;
          break;
        case 'password':
        case 'pass':
          pwd.password = value;
          break;
        case 'url':
        case 'website':
        case 'site':
          pwd.url = value;
          break;
        case 'notes':
        case 'note':
        case 'comments':
          pwd.notes = value;
          break;
        case 'category':
        case 'folder':
        case 'group':
          pwd.category = value;
          break;
        case 'tags':
          pwd.tags = value.split(';').filter(t => t.trim());
          break;
      }
    });

    if (pwd.title || pwd.username || pwd.password) {
      passwords.push(pwd);
    }
  }

  return passwords;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current);
  return result;
}

// 1Password CSV format
function parse1PasswordExport(content: string): any[] {
  const lines = content.split('\n');
  if (lines.length < 2) return [];

  const passwords: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < 4) continue;

    passwords.push({
      title: values[0],
      url: values[1],
      username: values[2],
      password: values[3],
      notes: values[4] || '',
      category: values[5] || null,
    });
  }

  return passwords;
}

// LastPass CSV format
function parseLastPassExport(content: string): any[] {
  const lines = content.split('\n');
  if (lines.length < 2) return [];

  const passwords: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < 5) continue;

    passwords.push({
      url: values[0],
      username: values[1],
      password: values[2],
      notes: values[3] || '',
      title: values[4] || extractDomain(values[0]),
      category: values[5] || null,
    });
  }

  return passwords;
}

// Bitwarden JSON format
function parseBitwardenExport(content: string): any[] {
  const data = JSON.parse(content);
  const items = data.items || [];

  return items
    .filter((item: any) => item.type === 1) // Login items only
    .map((item: any) => ({
      title: item.name,
      username: item.login?.username,
      password: item.login?.password,
      url: item.login?.uris?.[0]?.uri,
      notes: item.notes,
      category: item.folderId,
      isFavorite: item.favorite,
    }));
}

// Chrome CSV format
function parseChromeExport(content: string): any[] {
  const lines = content.split('\n');
  if (lines.length < 2) return [];

  const passwords: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < 4) continue;

    passwords.push({
      title: values[0] || extractDomain(values[1]),
      url: values[1],
      username: values[2],
      password: values[3],
    });
  }

  return passwords;
}

// Firefox CSV format
function parseFirefoxExport(content: string): any[] {
  const lines = content.split('\n');
  if (lines.length < 2) return [];

  const passwords: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < 4) continue;

    passwords.push({
      url: values[0],
      username: values[1],
      password: values[2],
      title: extractDomain(values[0]),
    });
  }

  return passwords;
}

function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace('www.', '');
  } catch {
    return url;
  }
}
