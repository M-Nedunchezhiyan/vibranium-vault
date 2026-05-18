import { useState, useCallback, useEffect } from 'react';
import { generatePassword } from '@/services/crypto';
import { calculatePasswordStrength } from '@/utils/passwordStrength';
import { CRYPTO_CONFIG } from '@/constants/crypto';
import { useSettingsStore } from '@/stores';
import type { GeneratorOptions, PasswordStrengthResult } from '@/types/password';

export function usePasswordGenerator() {
  const settings = useSettingsStore();

  const [password, setPassword] = useState('');
  const [strength, setStrength] = useState<PasswordStrengthResult>({
    score: 0,
    level: 'very-weak',
    feedback: [],
  });
  const [options, setOptions] = useState<GeneratorOptions>({
    length: settings.generatorLength,
    uppercase: settings.generatorUppercase,
    lowercase: settings.generatorLowercase,
    numbers: settings.generatorNumbers,
    symbols: settings.generatorSymbols,
    excludeAmbiguous: false,
  });
  const [isGenerating, setIsGenerating] = useState(false);

  const buildCharset = useCallback(() => {
    let charset = '';

    if (options.lowercase) {
      charset += CRYPTO_CONFIG.CHARSET.LOWERCASE;
    }
    if (options.uppercase) {
      charset += CRYPTO_CONFIG.CHARSET.UPPERCASE;
    }
    if (options.numbers) {
      charset += CRYPTO_CONFIG.CHARSET.NUMBERS;
    }
    if (options.symbols) {
      charset += options.customSymbols || CRYPTO_CONFIG.CHARSET.SYMBOLS;
    }

    // Remove ambiguous characters if requested
    if (options.excludeAmbiguous) {
      for (const char of CRYPTO_CONFIG.CHARSET.AMBIGUOUS) {
        charset = charset.replace(new RegExp(char, 'g'), '');
      }
    }

    return charset;
  }, [options]);

  const generate = useCallback(async () => {
    const charset = buildCharset();

    if (charset.length === 0) {
      setPassword('');
      setStrength({
        score: 0,
        level: 'very-weak',
        feedback: ['Select at least one character type'],
      });
      return '';
    }

    setIsGenerating(true);

    try {
      const newPassword = await generatePassword(options.length, charset);
      setPassword(newPassword);
      setStrength(calculatePasswordStrength(newPassword));
      return newPassword;
    } finally {
      setIsGenerating(false);
    }
  }, [options.length, buildCharset]);

  const updateOption = useCallback(<K extends keyof GeneratorOptions>(
    key: K,
    value: GeneratorOptions[K]
  ) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setLength = useCallback((length: number) => {
    const clampedLength = Math.max(8, Math.min(64, length));
    updateOption('length', clampedLength);
  }, [updateOption]);

  // Generate initial password on mount
  useEffect(() => {
    generate();
  }, []);

  // Recalculate strength when password changes externally
  useEffect(() => {
    if (password) {
      setStrength(calculatePasswordStrength(password));
    }
  }, [password]);

  return {
    password,
    setPassword,
    strength,
    options,
    setOptions,
    updateOption,
    setLength,
    generate,
    isGenerating,
    charset: buildCharset(),
  };
}
