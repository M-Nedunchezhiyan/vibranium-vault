# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Start the development server (choose platform interactively)
npm start

# Start on a specific platform
npm run android
npm run ios
npm run web
```

There are no lint or test scripts configured in `package.json`. TypeScript type-checking is available via:
```bash
npx tsc --noEmit
```

## Architecture Overview

This is a **React Native / Expo** password manager app using **Expo Router** (file-based routing) with **TypeScript strict mode**.

### Routing Structure

Expo Router maps the `app/` directory to routes:

- `app/index.tsx` — Entry point: redirects to `/(auth)/onboarding` (first-time) or `/(auth)/unlock`
- `app/(auth)/` — Unauthenticated screens: onboarding, create-master password, unlock
- `app/(main)/` — Authenticated screens, guarded by auth check in `_layout.tsx`
- `app/(main)/(tabs)/` — Bottom tab navigation: vault, categories, generator, authenticator, settings

### State Management (Zustand)

Three stores in `stores/`:

- **`authStore`** — Auth state (isUnlocked, biometric, lockout, session). Wraps `services/auth/`.
- **`vaultStore`** — Passwords and categories (encrypted at rest, decrypted in memory). Calls `services/crypto/` on every read/write.
- **`settingsStore`** — App settings persisted via the database settings repository.

The vault is cleared from memory (`clearVault()`) when the app locks.

### Crypto Layer (`services/crypto/`)

- **No native WebCrypto AES-GCM** — uses a custom AES-CTR + HMAC-SHA256 (encrypt-then-MAC) scheme built on `expo-crypto`'s SHA-256 digest
- Key derivation: PBKDF2 via `keyDerivation.ts` with only **1000 iterations** (low due to JS overhead — comment in `constants/crypto.ts` notes this should be increased with `react-native-quick-crypto` for production)
- Derived key stored in `expo-secure-store` under key `vault_derived_key`
- Biometric unlock stores the same key under `vault_biometric_key`

### Database (`services/database/`)

SQLite via `expo-sqlite`. Schema is applied through numbered migrations in `services/database/migrations/`. Foreign keys are enabled. Repositories in `services/database/repositories/` provide typed CRUD for each entity.

Entities: passwords, categories, secure notes, credit cards, identities, TOTP tokens, tags, custom fields, attachments, backup history, settings, users, shares.

### Path Aliases

`@/` maps to the repo root. Sub-aliases (`@/components/*`, `@/services/*`, etc.) are declared in `tsconfig.json` and resolved via `babel-plugin-module-resolver`.

### Key Services

| Path | Purpose |
|------|---------|
| `services/auth/` | Master password creation, unlock, biometric, lockout tracking |
| `services/crypto/` | Encryption, decryption, key derivation, TOTP |
| `services/database/` | SQLite connection, migrations, repositories |
| `services/backup/` | Export/import, Google Drive backup, auto-backup |
| `services/audit/` | Security audit (weak/reused/breached passwords) |
| `services/breach/` | HaveIBeenPwned breach checking |
| `services/export/` | Export to various formats |
| `services/share/` | QR code sharing |

### Theme

`constants/theme.ts` defines light/dark themes consumed via the `useTheme()` hook. `react-native-paper`'s `PaperProvider` wraps the entire app with the active theme.
