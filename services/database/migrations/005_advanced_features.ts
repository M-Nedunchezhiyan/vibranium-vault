import type { SQLiteDatabase } from 'expo-sqlite';

export const migration005 = {
  version: 5,
  name: 'advanced_features',

  async up(db: SQLiteDatabase): Promise<void> {
    // TOTP/2FA Codes table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS totp_codes (
        id TEXT PRIMARY KEY,
        password_id TEXT,
        name TEXT NOT NULL,
        secret_encrypted TEXT NOT NULL,
        secret_iv TEXT NOT NULL,
        secret_tag TEXT NOT NULL,
        issuer TEXT,
        algorithm TEXT DEFAULT 'SHA1',
        digits INTEGER DEFAULT 6,
        period INTEGER DEFAULT 30,
        icon TEXT,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (password_id) REFERENCES passwords(id) ON DELETE CASCADE
      );
    `);

    // Passkeys table (FIDO2)
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS passkeys (
        id TEXT PRIMARY KEY,
        credential_id TEXT NOT NULL UNIQUE,
        rp_id TEXT NOT NULL,
        rp_name TEXT,
        user_id TEXT NOT NULL,
        user_name TEXT,
        user_display_name TEXT,
        public_key_encrypted TEXT NOT NULL,
        public_key_iv TEXT NOT NULL,
        public_key_tag TEXT NOT NULL,
        counter INTEGER DEFAULT 0,
        transports TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        last_used_at TEXT
      );
    `);

    // Password expiry settings
    await db.execAsync(`
      ALTER TABLE passwords ADD COLUMN expiry_date TEXT;
    `);

    await db.execAsync(`
      ALTER TABLE passwords ADD COLUMN expiry_reminder_days INTEGER DEFAULT 7;
    `);

    // Secure Notes table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS secure_notes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content_encrypted TEXT NOT NULL,
        content_iv TEXT NOT NULL,
        content_tag TEXT NOT NULL,
        category_id TEXT,
        color TEXT,
        is_pinned INTEGER DEFAULT 0,
        is_favorite INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
      );
    `);

    // Secure Notes tags junction
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS secure_note_tags (
        note_id TEXT NOT NULL,
        tag_id TEXT NOT NULL,
        PRIMARY KEY (note_id, tag_id),
        FOREIGN KEY (note_id) REFERENCES secure_notes(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
      );
    `);

    // File Attachments table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS attachments (
        id TEXT PRIMARY KEY,
        password_id TEXT,
        note_id TEXT,
        card_id TEXT,
        identity_id TEXT,
        file_name TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        mime_type TEXT NOT NULL,
        encrypted_path TEXT NOT NULL,
        thumbnail_path TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (password_id) REFERENCES passwords(id) ON DELETE CASCADE,
        FOREIGN KEY (note_id) REFERENCES secure_notes(id) ON DELETE CASCADE,
        FOREIGN KEY (card_id) REFERENCES credit_cards(id) ON DELETE CASCADE,
        FOREIGN KEY (identity_id) REFERENCES identities(id) ON DELETE CASCADE
      );
    `);

    // Credit Cards table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS credit_cards (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        cardholder_name_encrypted TEXT NOT NULL,
        cardholder_name_iv TEXT NOT NULL,
        cardholder_name_tag TEXT NOT NULL,
        card_number_encrypted TEXT NOT NULL,
        card_number_iv TEXT NOT NULL,
        card_number_tag TEXT NOT NULL,
        expiry_month_encrypted TEXT NOT NULL,
        expiry_month_iv TEXT NOT NULL,
        expiry_month_tag TEXT NOT NULL,
        expiry_year_encrypted TEXT NOT NULL,
        expiry_year_iv TEXT NOT NULL,
        expiry_year_tag TEXT NOT NULL,
        cvv_encrypted TEXT NOT NULL,
        cvv_iv TEXT NOT NULL,
        cvv_tag TEXT NOT NULL,
        card_type TEXT,
        billing_address_encrypted TEXT,
        billing_address_iv TEXT,
        billing_address_tag TEXT,
        pin_encrypted TEXT,
        pin_iv TEXT,
        pin_tag TEXT,
        notes_encrypted TEXT,
        notes_iv TEXT,
        notes_tag TEXT,
        color TEXT,
        is_favorite INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Identity Documents table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS identities (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        identity_type TEXT NOT NULL,

        -- Personal Info (all encrypted)
        first_name_encrypted TEXT,
        first_name_iv TEXT,
        first_name_tag TEXT,
        middle_name_encrypted TEXT,
        middle_name_iv TEXT,
        middle_name_tag TEXT,
        last_name_encrypted TEXT,
        last_name_iv TEXT,
        last_name_tag TEXT,

        -- Document Info
        document_number_encrypted TEXT,
        document_number_iv TEXT,
        document_number_tag TEXT,
        issue_date TEXT,
        expiry_date TEXT,
        issuing_authority TEXT,
        issuing_country TEXT,

        -- Contact Info
        email_encrypted TEXT,
        email_iv TEXT,
        email_tag TEXT,
        phone_encrypted TEXT,
        phone_iv TEXT,
        phone_tag TEXT,

        -- Address
        address_line1_encrypted TEXT,
        address_line1_iv TEXT,
        address_line1_tag TEXT,
        address_line2_encrypted TEXT,
        address_line2_iv TEXT,
        address_line2_tag TEXT,
        city_encrypted TEXT,
        city_iv TEXT,
        city_tag TEXT,
        state_encrypted TEXT,
        state_iv TEXT,
        state_tag TEXT,
        postal_code_encrypted TEXT,
        postal_code_iv TEXT,
        postal_code_tag TEXT,
        country TEXT,

        -- Additional
        date_of_birth_encrypted TEXT,
        date_of_birth_iv TEXT,
        date_of_birth_tag TEXT,
        gender TEXT,
        nationality TEXT,

        notes_encrypted TEXT,
        notes_iv TEXT,
        notes_tag TEXT,

        is_favorite INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Accessibility settings table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS accessibility_settings (
        id TEXT PRIMARY KEY DEFAULT 'default',
        font_scale REAL DEFAULT 1.0,
        high_contrast INTEGER DEFAULT 0,
        reduce_motion INTEGER DEFAULT 0,
        screen_reader_optimized INTEGER DEFAULT 0,
        haptic_feedback INTEGER DEFAULT 1,
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);

    // Insert default accessibility settings
    await db.execAsync(`
      INSERT OR IGNORE INTO accessibility_settings (id) VALUES ('default');
    `);

    // Create indexes for performance
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_totp_password_id ON totp_codes(password_id);
      CREATE INDEX IF NOT EXISTS idx_passkeys_rp_id ON passkeys(rp_id);
      CREATE INDEX IF NOT EXISTS idx_passkeys_credential_id ON passkeys(credential_id);
      CREATE INDEX IF NOT EXISTS idx_secure_notes_category ON secure_notes(category_id);
      CREATE INDEX IF NOT EXISTS idx_attachments_password ON attachments(password_id);
      CREATE INDEX IF NOT EXISTS idx_attachments_note ON attachments(note_id);
      CREATE INDEX IF NOT EXISTS idx_credit_cards_favorite ON credit_cards(is_favorite);
      CREATE INDEX IF NOT EXISTS idx_identities_type ON identities(identity_type);
      CREATE INDEX IF NOT EXISTS idx_passwords_expiry ON passwords(expiry_date);
    `);
  },

  async down(db: SQLiteDatabase): Promise<void> {
    await db.execAsync(`
      DROP TABLE IF EXISTS totp_codes;
      DROP TABLE IF EXISTS passkeys;
      DROP TABLE IF EXISTS secure_notes;
      DROP TABLE IF EXISTS secure_note_tags;
      DROP TABLE IF EXISTS attachments;
      DROP TABLE IF EXISTS credit_cards;
      DROP TABLE IF EXISTS identities;
      DROP TABLE IF EXISTS accessibility_settings;
    `);
  },
};
