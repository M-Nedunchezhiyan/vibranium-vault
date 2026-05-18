import * as Crypto from 'expo-crypto';
import { passwordRepository } from '@/services/database';
import { decrypt } from '@/services/crypto';
import { getEncryptionKey } from '@/services/auth';
import { checkPasswordBreach } from '@/services/breach';
import { calculatePasswordStrength } from '@/utils/passwordStrength';
import type {
  PasswordAuditResult,
  PasswordAuditItem,
  ReusedPasswordGroup,
  DecryptedPassword,
  PasswordEntry,
} from '@/types';

/**
 * Get all decrypted passwords
 */
async function getDecryptedPasswords(): Promise<DecryptedPassword[]> {
  const key = await getEncryptionKey();
  if (!key) throw new Error('Vault is locked');

  const encryptedPasswords = await passwordRepository.findAll();
  const decrypted: DecryptedPassword[] = [];

  for (const entry of encryptedPasswords) {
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
      console.error('Failed to decrypt password:', entry.id, error);
    }
  }

  return decrypted;
}

/**
 * Hash a password for comparison (not security, just deduplication)
 */
async function hashPassword(password: string): Promise<string> {
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    password
  );
  return hash;
}

/**
 * Run a full security audit on all passwords
 */
export async function runPasswordAudit(): Promise<PasswordAuditResult> {
  const passwords = await getDecryptedPasswords();

  const weakPasswords: PasswordAuditItem[] = [];
  const expiringPasswords: PasswordAuditItem[] = [];
  const breachedPasswords: PasswordAuditItem[] = [];
  const oldPasswords: PasswordAuditItem[] = [];

  // Track password hashes for reuse detection
  const passwordHashes = new Map<string, { id: string; title: string }[]>();

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  for (const pwd of passwords) {
    // Check password strength
    const strength = calculatePasswordStrength(pwd.password);
    if (strength.score < 3) {
      weakPasswords.push({
        id: pwd.id,
        title: pwd.title,
        issue: getWeaknessDescription(strength.score),
        severity: strength.score === 0 ? 'critical' : strength.score === 1 ? 'high' : 'medium',
        recommendation: strength.feedback.join('. ') || 'Use a stronger password with more complexity',
      });
    }

    // Track for reuse detection
    const hash = await hashPassword(pwd.password);
    const existing = passwordHashes.get(hash) || [];
    existing.push({ id: pwd.id, title: pwd.title });
    passwordHashes.set(hash, existing);

    // Check expiry date if set
    if (pwd.expiryDate) {
      const expiryDate = new Date(pwd.expiryDate);
      if (expiryDate <= thirtyDaysFromNow && expiryDate > now) {
        const daysUntilExpiry = Math.ceil(
          (expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
        );
        expiringPasswords.push({
          id: pwd.id,
          title: pwd.title,
          issue: `Expires in ${daysUntilExpiry} days`,
          severity: daysUntilExpiry <= 7 ? 'high' : 'medium',
          recommendation: 'Update this password before it expires',
        });
      } else if (expiryDate <= now) {
        expiringPasswords.push({
          id: pwd.id,
          title: pwd.title,
          issue: 'Password has expired',
          severity: 'critical',
          recommendation: 'Update this password immediately',
        });
      }
    }

    // Check for old passwords (not updated in 90+ days)
    const updatedAt = new Date(pwd.updatedAt);
    if (updatedAt < ninetyDaysAgo) {
      const daysOld = Math.floor(
        (now.getTime() - updatedAt.getTime()) / (24 * 60 * 60 * 1000)
      );
      oldPasswords.push({
        id: pwd.id,
        title: pwd.title,
        issue: `Not updated in ${daysOld} days`,
        severity: daysOld > 180 ? 'medium' : 'low',
        recommendation: 'Consider updating this password periodically',
      });
    }

    // Check for breaches (limited to avoid rate limiting)
    try {
      const breachResult = await checkPasswordBreach(pwd.password);
      if (breachResult.isBreached) {
        breachedPasswords.push({
          id: pwd.id,
          title: pwd.title,
          issue: `Found in ${breachResult.breachCount.toLocaleString()} data breaches`,
          severity: 'critical',
          recommendation: 'Change this password immediately - it has been exposed in data breaches',
        });
      }
    } catch (error) {
      // Skip breach check on error
      console.error('Breach check failed for', pwd.title, error);
    }
  }

  // Build reused password groups
  const reusedPasswords: ReusedPasswordGroup[] = [];
  for (const [hash, entries] of passwordHashes.entries()) {
    if (entries.length > 1) {
      reusedPasswords.push({
        passwordHash: hash.substring(0, 8), // Truncated for display
        count: entries.length,
        passwords: entries,
      });
    }
  }

  // Calculate audit score (0-100)
  const auditScore = calculateAuditScore(
    passwords.length,
    weakPasswords.length,
    reusedPasswords.reduce((sum, g) => sum + g.count - 1, 0), // Excess reuses
    breachedPasswords.length,
    expiringPasswords.length
  );

  return {
    totalPasswords: passwords.length,
    weakPasswords,
    reusedPasswords,
    expiringPasswords,
    breachedPasswords,
    oldPasswords,
    auditScore,
    lastAuditDate: now.toISOString(),
  };
}

/**
 * Quick audit without breach checks (faster)
 */
export async function runQuickAudit(): Promise<Omit<PasswordAuditResult, 'breachedPasswords'>> {
  const passwords = await getDecryptedPasswords();

  const weakPasswords: PasswordAuditItem[] = [];
  const expiringPasswords: PasswordAuditItem[] = [];
  const oldPasswords: PasswordAuditItem[] = [];
  const passwordHashes = new Map<string, { id: string; title: string }[]>();

  const now = new Date();
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  for (const pwd of passwords) {
    const strength = calculatePasswordStrength(pwd.password);
    if (strength.score < 3) {
      weakPasswords.push({
        id: pwd.id,
        title: pwd.title,
        issue: getWeaknessDescription(strength.score),
        severity: strength.score === 0 ? 'critical' : strength.score === 1 ? 'high' : 'medium',
        recommendation: strength.feedback.join('. ') || 'Use a stronger password',
      });
    }

    const hash = await hashPassword(pwd.password);
    const existing = passwordHashes.get(hash) || [];
    existing.push({ id: pwd.id, title: pwd.title });
    passwordHashes.set(hash, existing);

    if (pwd.expiryDate) {
      const expiryDate = new Date(pwd.expiryDate);
      if (expiryDate <= thirtyDaysFromNow && expiryDate > now) {
        const daysUntilExpiry = Math.ceil(
          (expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
        );
        expiringPasswords.push({
          id: pwd.id,
          title: pwd.title,
          issue: `Expires in ${daysUntilExpiry} days`,
          severity: daysUntilExpiry <= 7 ? 'high' : 'medium',
          recommendation: 'Update this password before it expires',
        });
      } else if (expiryDate <= now) {
        expiringPasswords.push({
          id: pwd.id,
          title: pwd.title,
          issue: 'Password has expired',
          severity: 'critical',
          recommendation: 'Update this password immediately',
        });
      }
    }

    const updatedAt = new Date(pwd.updatedAt);
    if (updatedAt < ninetyDaysAgo) {
      const daysOld = Math.floor(
        (now.getTime() - updatedAt.getTime()) / (24 * 60 * 60 * 1000)
      );
      oldPasswords.push({
        id: pwd.id,
        title: pwd.title,
        issue: `Not updated in ${daysOld} days`,
        severity: daysOld > 180 ? 'medium' : 'low',
        recommendation: 'Consider updating this password periodically',
      });
    }
  }

  const reusedPasswords: ReusedPasswordGroup[] = [];
  for (const [hash, entries] of passwordHashes.entries()) {
    if (entries.length > 1) {
      reusedPasswords.push({
        passwordHash: hash.substring(0, 8),
        count: entries.length,
        passwords: entries,
      });
    }
  }

  const auditScore = calculateAuditScore(
    passwords.length,
    weakPasswords.length,
    reusedPasswords.reduce((sum, g) => sum + g.count - 1, 0),
    0,
    expiringPasswords.length
  );

  return {
    totalPasswords: passwords.length,
    weakPasswords,
    reusedPasswords,
    expiringPasswords,
    oldPasswords,
    auditScore,
    lastAuditDate: new Date().toISOString(),
  };
}

/**
 * Check a single password for issues
 */
export async function auditSinglePassword(password: DecryptedPassword): Promise<{
  isWeak: boolean;
  isBreached: boolean;
  isExpiring: boolean;
  isOld: boolean;
  issues: PasswordAuditItem[];
}> {
  const issues: PasswordAuditItem[] = [];
  const now = new Date();

  // Check strength
  const strength = calculatePasswordStrength(password.password);
  const isWeak = strength.score < 3;
  if (isWeak) {
    issues.push({
      id: password.id,
      title: password.title,
      issue: getWeaknessDescription(strength.score),
      severity: strength.score === 0 ? 'critical' : strength.score === 1 ? 'high' : 'medium',
      recommendation: strength.feedback.join('. ') || 'Use a stronger password',
    });
  }

  // Check breach
  let isBreached = false;
  try {
    const breachResult = await checkPasswordBreach(password.password);
    isBreached = breachResult.isBreached;
    if (isBreached) {
      issues.push({
        id: password.id,
        title: password.title,
        issue: `Found in ${breachResult.breachCount.toLocaleString()} data breaches`,
        severity: 'critical',
        recommendation: 'Change this password immediately',
      });
    }
  } catch (error) {
    console.error('Breach check failed:', error);
  }

  // Check expiry
  let isExpiring = false;
  if (password.expiryDate) {
    const expiryDate = new Date(password.expiryDate);
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    isExpiring = expiryDate <= thirtyDaysFromNow;
    if (isExpiring) {
      const daysUntilExpiry = Math.ceil(
        (expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
      );
      issues.push({
        id: password.id,
        title: password.title,
        issue: daysUntilExpiry <= 0 ? 'Password has expired' : `Expires in ${daysUntilExpiry} days`,
        severity: daysUntilExpiry <= 0 ? 'critical' : daysUntilExpiry <= 7 ? 'high' : 'medium',
        recommendation: 'Update this password',
      });
    }
  }

  // Check age
  const updatedAt = new Date(password.updatedAt);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const isOld = updatedAt < ninetyDaysAgo;
  if (isOld) {
    const daysOld = Math.floor(
      (now.getTime() - updatedAt.getTime()) / (24 * 60 * 60 * 1000)
    );
    issues.push({
      id: password.id,
      title: password.title,
      issue: `Not updated in ${daysOld} days`,
      severity: 'low',
      recommendation: 'Consider updating periodically',
    });
  }

  return { isWeak, isBreached, isExpiring, isOld, issues };
}

function getWeaknessDescription(score: number): string {
  switch (score) {
    case 0:
      return 'Very weak password';
    case 1:
      return 'Weak password';
    case 2:
      return 'Fair password (could be stronger)';
    default:
      return 'Password strength issue';
  }
}

function calculateAuditScore(
  total: number,
  weak: number,
  reused: number,
  breached: number,
  expiring: number
): number {
  if (total === 0) return 100;

  // Weights for different issues
  const weakPenalty = (weak / total) * 30;
  const reusePenalty = (reused / total) * 25;
  const breachPenalty = (breached / total) * 35;
  const expiryPenalty = (expiring / total) * 10;

  const score = 100 - weakPenalty - reusePenalty - breachPenalty - expiryPenalty;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Get passwords that share the same password as the given one
 */
export async function findReusedPasswords(
  password: string
): Promise<{ id: string; title: string }[]> {
  const passwords = await getDecryptedPasswords();
  const targetHash = await hashPassword(password);

  const matches: { id: string; title: string }[] = [];

  for (const pwd of passwords) {
    const hash = await hashPassword(pwd.password);
    if (hash === targetHash) {
      matches.push({ id: pwd.id, title: pwd.title });
    }
  }

  return matches;
}

/**
 * Get count of issues for dashboard
 */
export async function getAuditSummary(): Promise<{
  weakCount: number;
  reusedCount: number;
  expiringCount: number;
  totalIssues: number;
}> {
  const audit = await runQuickAudit();

  const reusedCount = audit.reusedPasswords.reduce((sum, g) => sum + g.count, 0);

  return {
    weakCount: audit.weakPasswords.length,
    reusedCount,
    expiringCount: audit.expiringPasswords.length,
    totalIssues: audit.weakPasswords.length + reusedCount + audit.expiringPasswords.length,
  };
}
