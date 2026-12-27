# Security Configuration Summary — Shree Enterprises Kolhapur

This document summarizes the implemented security architecture, headers, session & cookie policy, rate limits, upload validation, encryption, audit alerting, retention, and staging/production verification procedures.

---

## 1. Transport, Headers & Nonce CSP (`src/proxy.ts`, `next.config.ts`)
- **HTTPS Enforcement & HSTS:** Production HTTP requests are permanently redirected (`308`) to HTTPS; every response carries `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`.
- **Nonce Content-Security-Policy (CSP):** Generates a per-request cryptographic nonce (`x-nonce` header passed to Next.js scripts). Admin responses strip public analytics/frame origins and enforce `script-src 'self' 'nonce-...' 'strict-dynamic'`, `frame-ancestors 'none'`, `frame-src 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. No inline scripts or `unsafe-eval`.
- **Isolation & Anti-Indexing Headers:** Admin responses emit `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">`.
- **Robots & Sitemap Exclusion (`src/app/robots.ts`, `src/app/sitemap.ts`):** `robots.txt` disallows only `/admin/`, `/portal-internal/`, and `/api/` so the configured non-public admin path (`ADMIN_ROUTE_PATH`, default `/se-manage-9x4k`) is never advertised to crawlers or scanners, while remaining absent from `sitemap.xml` and all public links.
- **Direct 401 Entry Boundary:** Logged-out requests to `${ADMIN_ROUTE_PATH}` resolve directly via Next.js `authInterrupts` (`unauthorized()` in `src/lib/portal-guard.ts` + `src/app/portal-internal/unauthorized.tsx`), returning HTTP `401` with the Login interface and **zero HTTP redirects**. Public routes never execute admin JS bundles, and admin routes isolate heavy public scripts (`lenis`, `gsap`, `PublicRuntimeShell`).

## 2. Authentication, Sessions & RBAC (`src/lib/auth.ts`, `src/lib/rbac.ts`, `src/lib/password.ts`)
- **Password Hashing & Policy:** **Argon2id** (`@node-rs/argon2`, `memoryCost: 65536`, `timeCost: 3`) with a mandatory minimum length of **12 characters** (up to 128), complexity validation, HIBP k-anonymity + known-breach denial (`src/lib/password.ts`), and constant-time dummy verification on unknown emails with generic error messages.
- **Mandatory TOTP MFA & One-Time Recovery Codes:** Every account enforces RFC 6238 TOTP MFA (`totpSecret` encrypted at rest with AES-256-GCM and TOTP step-replay prevention). Enrollment generates **8 single-use recovery codes** shown once and stored SHA-256 hashed (`recoveryCodesHashes`).
- **Rate Limiting & 3-Attempt Account Lockout:** Login, MFA verification, and Forgot Password endpoints apply dual per-IP and per-account rate limits and lock accounts for **15 minutes after 3 failed attempts**, alerting the Owner immediately (`src/lib/alerts.ts`).
- **Forgot Password Flow (`/api/admin/auth/forgot-password`, `/api/admin/auth/reset-password`):** Issues short-lived (**15-minute**), single-use cryptographic reset tokens hashed with SHA-256 (`passwordResetTokens`). Successful reset or password rotation invalidates every active session and clears lockouts cleanly.
- **Cookie & Timeout Settings (`src/lib/constants.ts`):** Session cookies (`shree_admin_session`) use `HttpOnly`, `Secure` (production), `SameSite=Strict`, are rotated on login, MFA completion, and privilege/password changes, enforce a **30-minute idle timeout**, an **8-hour absolute expiry**, active device/IP listing, single-session revocation, and **Log Out Everywhere** (`DELETE /api/admin/auth/sessions?all=true`).
- **4-Role Server RBAC Matrix + Granular Overrides:**
  - `owner`: Full CMS, verified Trust Badge & Brand authorization toggles, Lead PII decryption & CSV export, Settings, Security, IP Allowlist, User Management, and append-only Audit Logs. Cannot remove or demote the last remaining Owner.
  - `editor`: Create, edit, publish, reorder, and 30-day soft-delete Hero Media, Shop Card, Catalog/Brands, Gallery, and FAQs. No Settings, no Users, no Audit Logs, no Lead export.
  - `content_viewer`: Strictly read-only dashboard, media, catalog, FAQs, gallery, and Shop Card preview.
  - `lead_handler`: Inquiry queue status workflow (`New`, `Contacted`, `Quoted`, `Closed`, `Spam`), staff assignment, encrypted internal notes, repeat-spam blocking, WhatsApp reply template, and audited **Reveal Contact**. No media, catalog, settings, audit logs, or bulk CSV exports.
  - Owner may additionally assign explicit per-user permission overrides (`customPermissions`) per account.

## 3. CSRF, Strict Schema Validation & Media Pipeline
- **CSRF & Strict Inputs:** Double-submit `shree_admin_csrf` cookie + `X-CSRF-Token` timing-safe verification on all mutating admin endpoints; strict `.strict()` Zod schemas reject unknown fields (`src/lib/validators.ts`, `src/lib/admin-validators.ts`); `sanitize-html` strips unsafe markup (`src/lib/sanitize.ts`); Drizzle ORM / parameterized queries only.
- **Upload Size Limits & Magic-Byte Enforcement (`src/lib/magic-bytes.ts`, `src/lib/storage.ts`):**
  - Images: max **5 MB** (`JPG`, `PNG`, `WebP`, `AVIF`); re-encoded via **Sharp** (strips all EXIF/GPS metadata), producing desktop, mobile crop, and 400px thumbnail WebPs.
  - Videos: max **25 MB** (`MP4`, `WebM`); transcoded via **FFmpeg** (`-map_metadata -1`, fail-closed on errors) into desktop H.264 MP4, scaled mobile MP4, and WebP poster frame.
  - Documents/Certificates: max **10 MB** (`PDF` only); stored exclusively in private `docs/` storage (`private_uploads/docs/` or private Supabase `docs` bucket) and served strictly to authorized authenticated admins via `/api/admin/media/private/[key]` (never exposed on public signed URLs).
  - Unsanitized `<svg>`, `<?php`, PE/ELF/Mach-O executables, shebang scripts, and spoofed extensions are blocked at the magic-byte boundary (`400 Bad Request`), with optional malware webhook scanning (`MALWARE_SCAN_WEBHOOK_URL`).

## 4. Field-Level Encryption, Audit Logs & DPDP Retention
- **Full Inquiry PII Encryption (`src/lib/crypto-fields.ts`):** Customer `name`, `phone`, `email`, `message`, and `internalNotes` are encrypted before storage with **AES-256-GCM** using versioned keys (`v1:...`, supporting zero-downtime key rotation via `LEAD_ENCRYPTION_KEY` + `LEAD_ENCRYPTION_KEY_PREVIOUS`). Search uses keyed HMAC-SHA256 hashes.
- **Masked Lists & Audited Reveals:** Inquiry lists emit only masked values (`+91 ******1234`, `r***@domain.com`); clicking **Reveal Contact** writes an append-only `reveal_pii` audit log recording user, IP, user agent, target ID, redacted changes, and outcome.
- **Alerting & Scrubbed Error Telemetry (`src/lib/alerts.ts`, `src/lib/error-tracker.ts`):** Owner notifications trigger on new admin users, role/permission changes, new-device logins, 3 consecutive failed auth/reset attempts, bulk CSV exports, and >20 uploads/hour. Sentry reporting strips cookies, auth headers, tokens, emails, and phones.
- **DPDP Act 2023 Compliance & Backups:** Explicit consent timestamp stored per lead, configurable auto-purge retention set to **24 months**, and self-service `/privacy` deletion lookup covering both phone numbers and email hashes. Daily encrypted PostgreSQL snapshots & private storage replication with quarterly restore drills.

## 5. Staging & Production Security Verification Checklist
- **Local Automated Suites:** `npm run typecheck`, `npm run lint`, `npm run test:security`, `npm run test:e2e` (Playwright + `axe-core`), and production `npm run build` check.
- **OWASP ZAP Authenticated Scan (Staging):**
  `docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://staging.shreeenterpriseskop.com`
- **Mozilla Observatory & Qualys SSL Labs (Production Domain):** Target **A / A+** with TLS 1.2/1.3 only, DNSSEC, Registrar Lock, CAA, SPF, DKIM, and DMARC.
