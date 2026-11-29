# Architecture

ForgeFit 2 is a static web app that does all of its work on the device. A small optional cloud adds accounts,
plans, backups and leaderboards. The same web build runs in the browser, inside Capacitor on Android and iOS, and
inside Tauri on desktop.

## On the device

- **Build.** Vanilla JavaScript modules bundled by Vite. A service worker written at build time caches the app shell
  so it opens offline. Fonts, icons, the body map and the movement animations are bundled; nothing loads from a CDN.
- **Storage.** One IndexedDB database per profile (`forgefit-profile-<id>`) plus a small registry
  (`forgefit-registry`) that lists profiles and device settings. A profile's PIN is an Argon2id hash. Deleting a
  profile deletes its database. Backups are JSON files; ForgeFit 1.x exports import into a profile.
- **Screens** render HTML strings from the in-memory state of the open profile and use one delegated event
  handler. Every visible string comes from `src/i18n/locales`.
- **Domain logic** (`src/domain`) is pure and tested: stats, calories, nutrition, recovery, achievements, renewal
  reminders, leaderboard summaries. Numbers and their sources are in `docs/science.md`.
- **Plans** are read in one place: `capabilities()` in `src/domain/entitlements.js`, from `config/plans.json`.

## Optional cloud (Supabase)

Nothing in the cloud is needed for the journal. `@supabase/supabase-js` loads only when a cloud screen is used.

- **Accounts.** Supabase Auth with email and password or an email link. Each local profile can link its own
  account; the session is stored in that profile's database.
- **Entitlements.** One row per user, written only by the server. The `entitlement` Edge Function returns a token
  signed with Ed25519 (private key in Supabase Vault). The app checks the signature and trusts the token offline
  for up to 14 days, never past the end of a paid period.
- **Payments.** `checkout` creates a payment with the price from the database. A provider (in this release a
  sandbox stand-in, `mock-provider`) calls `payment-webhook` with an HMAC-signed event; the webhook applies each
  event once, checks the amount, and extends the plan. Every step is written to an append-only audit log.
- **Backups.** A private storage bucket with one folder per user. The upload policy allows only as many files as
  the plan includes.
- **Leaderboards.** Opt-in. The app sends per-session totals; the server refuses impossible values, holds unlikely
  ones for review, and computes the boards in security-definer functions that return only nickname, avatar and value.
- **Security model.** Row level security on every table, explicit grants, privileged functions in an unexposed
  `private` schema or callable only by the service role. SQL tests in `supabase/tests` check the rules.

## Admin panel

The panel lives at a secret path that exists only in the hosting environment (`ADMIN_PATH`). `middleware.js`
rewrites that path to `api/admin-shell.js`; everything else passes through. The shell serves a sign-in page; the
panel code itself (built separately into `admin-dist/`, never into `dist/`) is sent only after the `admin` Edge
Function accepts the caller. Admins need a password (with lockout) and a TOTP code renewed every 30 minutes. The
admin role is a row in `admin_users`, which clients can neither read nor write.

## Wrappers and delivery

- Capacitor (`capacitor.config.json`) and Tauri (`src-tauri/`) load the same `dist/`. Mobile builds only offer
  store billing, as the app stores require.
- GitHub Actions runs lint, tests, the build check and Playwright on every push; a version tag builds every platform,
  writes SHA-256 checksums and opens a draft release.
