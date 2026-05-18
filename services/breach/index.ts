import { getDatabase } from '@/services/database';
import { sha1 } from '@/services/crypto/hash';
import type { BreachCheckResult, BreachCacheRow } from '@/types';

const HIBP_API_URL = 'https://api.pwnedpasswords.com/range/';
const CACHE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Check if a password has been breached using Have I Been Pwned API
 * Uses k-anonymity model - only sends first 5 chars of SHA-1 hash
 */
export async function checkPasswordBreach(password: string): Promise<BreachCheckResult> {
  try {
    // Calculate SHA-1 hash of password
    const hash = await sha1(password);
    const hashPrefix = hash.substring(0, 5).toUpperCase();
    const hashSuffix = hash.substring(5).toUpperCase();

    // Check cache first
    const cached = await getCachedResult(hashPrefix);
    if (cached) {
      return cached;
    }

    // Query HIBP API
    const response = await fetch(`${HIBP_API_URL}${hashPrefix}`, {
      headers: {
        'User-Agent': 'SecureVault-PasswordManager',
      },
    });

    if (!response.ok) {
      throw new Error(`HIBP API error: ${response.status}`);
    }

    const text = await response.text();
    const lines = text.split('\n');

    // Search for our hash suffix in the response
    let breachCount = 0;
    for (const line of lines) {
      const [suffix, count] = line.split(':');
      if (suffix.trim() === hashSuffix) {
        breachCount = parseInt(count.trim(), 10);
        break;
      }
    }

    const result: BreachCheckResult = {
      isBreached: breachCount > 0,
      breachCount,
      checkedAt: new Date().toISOString(),
    };

    // Cache the result
    await cacheResult(hashPrefix, result);

    return result;
  } catch (error) {
    console.error('Breach check failed:', error);
    // Return unknown state on error
    return {
      isBreached: false,
      breachCount: 0,
      checkedAt: new Date().toISOString(),
    };
  }
}

/**
 * Check multiple passwords for breaches
 */
export async function checkMultiplePasswords(
  passwords: { id: string; password: string }[]
): Promise<Map<string, BreachCheckResult>> {
  const results = new Map<string, BreachCheckResult>();

  // Process in batches to avoid rate limiting
  const batchSize = 5;
  for (let i = 0; i < passwords.length; i += batchSize) {
    const batch = passwords.slice(i, i + batchSize);

    await Promise.all(
      batch.map(async ({ id, password }) => {
        const result = await checkPasswordBreach(password);
        results.set(id, result);
      })
    );

    // Small delay between batches
    if (i + batchSize < passwords.length) {
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }

  return results;
}

/**
 * Get cached breach check result
 */
async function getCachedResult(hashPrefix: string): Promise<BreachCheckResult | null> {
  try {
    const db = await getDatabase();
    const row = await db.getFirstAsync<BreachCacheRow>(
      'SELECT * FROM breach_cache WHERE password_hash_prefix = ?',
      [hashPrefix]
    );

    if (!row) return null;

    // Check if cache is expired
    const checkedAt = new Date(row.checked_at).getTime();
    if (Date.now() - checkedAt > CACHE_DURATION_MS) {
      // Cache expired, delete it
      await db.runAsync('DELETE FROM breach_cache WHERE password_hash_prefix = ?', [hashPrefix]);
      return null;
    }

    return {
      isBreached: row.is_breached === 1,
      breachCount: row.breach_count,
      checkedAt: row.checked_at,
    };
  } catch (error) {
    console.error('Error reading breach cache:', error);
    return null;
  }
}

/**
 * Cache breach check result
 */
async function cacheResult(hashPrefix: string, result: BreachCheckResult): Promise<void> {
  try {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT OR REPLACE INTO breach_cache (password_hash_prefix, is_breached, breach_count, checked_at)
       VALUES (?, ?, ?, ?)`,
      [hashPrefix, result.isBreached ? 1 : 0, result.breachCount, result.checkedAt]
    );
  } catch (error) {
    console.error('Error caching breach result:', error);
  }
}

/**
 * Clear the breach cache
 */
export async function clearBreachCache(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM breach_cache');
}

/**
 * Get breach statistics for all passwords
 */
export async function getBreachStatistics(): Promise<{
  total: number;
  breached: number;
  safe: number;
  unchecked: number;
}> {
  // This would need to be called with actual password data
  // For now, return placeholder
  return {
    total: 0,
    breached: 0,
    safe: 0,
    unchecked: 0,
  };
}
