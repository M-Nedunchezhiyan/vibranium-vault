import type { PasswordStrengthResult } from '@/types/password';

/**
 * Calculate password strength
 * Returns a score from 0-4 and feedback
 */
export function calculatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      score: 0,
      level: 'very-weak',
      feedback: ['Enter a password'],
    };
  }

  let score = 0;
  const feedback: string[] = [];

  // Length checks
  if (password.length < 8) {
    feedback.push('Add more characters (8+ recommended)');
  } else if (password.length >= 8) {
    score += 1;
  }
  if (password.length >= 12) {
    score += 1;
  }
  if (password.length >= 16) {
    score += 0.5;
  }

  // Character variety
  const hasLowercase = /[a-z]/.test(password);
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSymbols = /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password);

  if (!hasLowercase) feedback.push('Add lowercase letters');
  if (!hasUppercase) feedback.push('Add uppercase letters');
  if (!hasNumbers) feedback.push('Add numbers');
  if (!hasSymbols) feedback.push('Add symbols (!@#$%...)');

  const varietyCount = [hasLowercase, hasUppercase, hasNumbers, hasSymbols].filter(Boolean).length;
  score += varietyCount * 0.5;

  // Check for common patterns (penalize)
  const commonPatterns = [
    /^123456/,
    /^password/i,
    /^qwerty/i,
    /^abc123/i,
    /(.)\1{2,}/, // Repeated characters
    /^[a-z]+$/i, // Only letters
    /^[0-9]+$/, // Only numbers
  ];

  for (const pattern of commonPatterns) {
    if (pattern.test(password)) {
      score = Math.max(0, score - 1);
      feedback.push('Avoid common patterns');
      break;
    }
  }

  // Cap score at 4
  score = Math.min(4, Math.round(score));

  // Determine level
  const level = getStrengthLevel(score);

  // If strong enough, clear feedback
  if (score >= 3 && feedback.length > 0) {
    return {
      score,
      level,
      feedback: score === 4 ? ['Excellent password!'] : ['Good password'],
    };
  }

  return {
    score,
    level,
    feedback: feedback.length > 0 ? feedback : ['Keep going...'],
  };
}

function getStrengthLevel(score: number): PasswordStrengthResult['level'] {
  switch (score) {
    case 0:
      return 'very-weak';
    case 1:
      return 'weak';
    case 2:
      return 'fair';
    case 3:
      return 'strong';
    case 4:
      return 'very-strong';
    default:
      return 'very-weak';
  }
}

/**
 * Get color for strength level
 */
export function getStrengthColor(level: PasswordStrengthResult['level']): string {
  switch (level) {
    case 'very-weak':
      return '#ef4444';
    case 'weak':
      return '#f97316';
    case 'fair':
      return '#eab308';
    case 'strong':
      return '#22c55e';
    case 'very-strong':
      return '#10b981';
    default:
      return '#94a3b8';
  }
}

/**
 * Get label for strength level
 */
export function getStrengthLabel(level: PasswordStrengthResult['level']): string {
  switch (level) {
    case 'very-weak':
      return 'Very Weak';
    case 'weak':
      return 'Weak';
    case 'fair':
      return 'Fair';
    case 'strong':
      return 'Strong';
    case 'very-strong':
      return 'Very Strong';
    default:
      return 'Unknown';
  }
}
