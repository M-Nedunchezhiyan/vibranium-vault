// Storage keys used throughout the app
export const STORAGE_KEYS = {
  // Secure Store (encrypted)
  DERIVED_KEY: 'vault_derived_key',
  BIOMETRIC_KEY: 'vault_biometric_key',
  SESSION_KEY: 'vault_session_key',

  // SQLite Settings keys
  SETTINGS_PREFIX: 'settings_',
  AUTO_LOCK_TIMEOUT: 'settings_auto_lock_timeout',
  CLIPBOARD_TIMEOUT: 'settings_clipboard_timeout',
  BIOMETRIC_ENABLED: 'settings_biometric_enabled',
  SCREENSHOT_PREVENTION: 'settings_screenshot_prevention',
  THEME: 'settings_theme',
  AUTO_BACKUP_ENABLED: 'settings_auto_backup_enabled',
  AUTO_BACKUP_FREQUENCY: 'settings_auto_backup_frequency',
  LAST_BACKUP_DATE: 'settings_last_backup_date',
  GOOGLE_DRIVE_CONNECTED: 'settings_google_drive_connected',
  GOOGLE_DRIVE_TOKEN: 'settings_google_drive_token',

  // Generator defaults
  GENERATOR_LENGTH: 'settings_generator_length',
  GENERATOR_UPPERCASE: 'settings_generator_uppercase',
  GENERATOR_LOWERCASE: 'settings_generator_lowercase',
  GENERATOR_NUMBERS: 'settings_generator_numbers',
  GENERATOR_SYMBOLS: 'settings_generator_symbols',

  // App state
  FAILED_ATTEMPTS: 'app_failed_attempts',
  LOCKOUT_UNTIL: 'app_lockout_until',
  LAST_ACTIVITY: 'app_last_activity',
  ONBOARDING_COMPLETED: 'app_onboarding_completed',
} as const;

export type StorageKey = typeof STORAGE_KEYS[keyof typeof STORAGE_KEYS];
