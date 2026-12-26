# Mail Setup (SMTP) — Implementation Summary

Date: 2026-12-18

## What was implemented

A complete **Mail Setup** module for manually uploading SMTP (email) configuration,
with encrypted storage, masked credential display, and Active / Inactive control.

## 1. Database (encrypted storage)

- **`ecommerce.server/models/database/MailConfig.js`** — new Mongoose model (single doc, `key: 'smtp'`):
  - `host`, `port`, `secure`, `from` (plain)
  - `userEncrypted`, `passEncrypted` — **AES-256-GCM encrypted** via `ecommerce.server/utils/cryptoHelper.js`
  - `enabled` — Active/Inactive flag

## 2. API (admin only, follows the Payment Setup pattern)

- **`ecommerce.server/controllers/MailSetupController.js`** — mounted at `/ecommerce/mail-setup`:
  - `GET  /` — current settings; credentials returned **masked only** (`maskSecretLeading`: first 3 chars + `XXXXX`)
  - `PUT  /` — save settings; `user` / `pass` encrypted before persisting; existing encrypted values kept when left blank
  - `PUT  /status` — `{ enabled: true|false }` — Active / Inactive toggle (activation blocked until host/user/pass are saved)
  - `POST /verify` — tests the SMTP connection without sending mail
- **`ecommerce.server/controllers/EcommerceRouter.js`** — router registered.
- **`ecommerce.server/utils/cryptoHelper.js`** — added `maskSecretLeading()`.

## 3. Mail service integration

- **`ecommerce.server/services/EmailService.js`**:
  - Active DB Mail Setup record takes priority over env config (`SMTP_HOST` etc.)
  - `refreshFromDatabase()` decrypts credentials and rebuilds the transporter (called on save / status change)
  - Falls back to `.env`-driven config when no active DB record exists

## 4. Menu registration

- **`ecommerce.server/services/RbacService.js`** — "Mail Setup" menu (`menuId: 74`, path `/portal/mail-setup`, under Setup, admin only, icon `mail`). Auto-syncs to DB on menu fetch.
- **`seed.js`** — matching seed entry.

## 5. Client (React)

- **`ecommerce.client/components/admin/setup/MailSetupPage.tsx`** — the Mail Setup page:
  - Manual SMTP form: host, port, security (587 STARTTLS / 465 SSL), from address, user (client key), password (client secret)
  - Client key / secret displayed as **`abcXXXXX`** (only first 3 characters visible, rest masked)
  - **Active** (green) and **Inactive** (red) buttons + status tag
  - Save Mail Setup, Verify Connection, Refresh actions
- **`ecommerce.client/services/EcommerceAPIService.ts`** — `getMailSetup`, `updateMailSetup`, `setMailSetupStatus`, `verifyMailSetup`
- **`ecommerce.client/routes/routes.tsx`** — route `/portal/mail-setup`
- **`ecommerce.client/components/admin/layout/AuthorizedLayout.tsx`** — skeleton path added

## Security notes

- Credentials are **never** returned in plain text from the API — only masked values.
- Empty credential fields on save keep the previously stored encrypted values (no accidental overwrite).
- Encryption uses the existing `ENCRYPTION_KEY` (AES-256-GCM) from the shared config; a server restart is not required after changes because the transporter is rebuilt on save.

## How to use

1. Log in as **admin** → **Setup → Mail Setup**.
2. Fill in SMTP host/port/security, from address, client key and client secret.
3. Click **Save Mail Setup** (credentials are encrypted in DB).
4. Click **Verify Connection** to test the SMTP handshake.
5. Click **Active** to start using it for all emails; **Inactive** to disable.