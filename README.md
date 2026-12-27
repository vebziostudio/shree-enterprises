# Shree Enterprises — Official Website, Security-Hardened CMS & SEO/AEO/GEO Platform

Official multi-page web platform for **Shree Enterprises** (3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur, Maharashtra), led by Business Head **Amit Gadgil**.

> *"Deals with all type of computers, hardwares & softwares."*

---

## Key Capabilities
- **Next.js App Router + TypeScript + Tailwind CSS v4** with SSG/ISR, CSS design tokens, GSAP ScrollTrigger, Lenis smooth scroll, and strict `prefers-reduced-motion` compliance.
- **Enterprise Security Hardening:**
  - Strict Nonce-based CSP (`script-src 'nonce-...' 'strict-dynamic'`), HSTS preload headers, `X-Frame-Options: DENY`, `nosniff`.
  - Hidden non-public Admin CMS URL (`ADMIN_ROUTE_PATH`, `/admin*` returns HTTP `404`), **Argon2id** hashing, breach-list rejection, **mandatory TOTP MFA**, HttpOnly `SameSite=Strict` DB-backed rotating sessions, CSRF double-submit verification, Owner-managed IP allowlist, and RBAC (`owner`, `editor`, `viewer`).
  - Zero-trust upload sanitization: Magic-byte inspection + Sharp image re-encoding (EXIF strip -> WebP/AVIF/mobile portrait) + FFmpeg video transcode (`-map_metadata -1` + WebP poster frame) stored in private storage served via short-lived HMAC-signed URLs.
  - **AES-256-GCM field-level encryption** for customer phone/email leads with masked UI (`+91 ******1234`), audited Owner-only reveal, Cloudflare Turnstile + honeypot + min-submit-time + IP/phone rate limits, and **DPDP Act (2023)** consent, auto-purge retention, and data deletion requests (`/privacy`).
- **Demo Assets Ready Out of the Box:** 6 showcase store/product WebP photos (desktop + mobile portrait) and a desktop MP4 walkthrough video in `public/assets/demo/`, ready to be replaced directly through the client CMS.
- **SEO / AEO / GEO Layer:** Dynamic `/sitemap.xml`, `/robots.txt`, `/llms.txt`, generated Open Graph PNGs, `ComputerStore`/`LocalBusiness`, `Person` (`Amit Gadgil`), `FAQPage`, `HowTo`, `BreadcrumbList`, and `SpeakableSpecification` JSON-LD.

---

## Quick Start (Local Development)

```bash
npm ci
cp .env.example .env.local
npm run dev
```

- **Public Website:** `http://localhost:3000`
- **Secret Admin CMS:** `http://localhost:3000/se-manage-9x4k` (configurable via `ADMIN_ROUTE_PATH`; `/admin` returns `404`)
- **Initial Owner Seed (change immediately):** `shreeenterprise1010@gmail.com` / `Shree@Kolhapur2026!` (Mandatory 2FA TOTP enrollment triggers automatically on first login)

---

## Required Environment Variables (`.env.example`)

| Variable | Purpose |
| :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Canonical production origin (`https://www.shreeenterpriseskop.com`) |
| `ADMIN_ROUTE_PATH` | Non-public CMS URL prefix (e.g., `/se-manage-9x4k`) |
| `ADMIN_SESSION_SECRET` | 64-char hex key for session cookies & CSRF |
| `LEAD_ENCRYPTION_KEY` | 64-char hex 256-bit key for AES-256-GCM lead PII encryption |
| `MEDIA_SIGNING_SECRET` | 32+ char secret for private media HMAC signed URLs |
| `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` | Initial owner credentials (Argon2id hashed on first seed) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile bot protection on lead forms |
| `DATABASE_URL` | Production PostgreSQL / Supabase connection string |
| `STORAGE_PROVIDER` | `local` (`private_uploads/`) or `supabase` private storage bucket |
| `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GSC_VERIFICATION` | Analytics & Search Console verification |

---

## Verification & Documentation
- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint check
- `npm run build` — Production build
- `npm audit --audit-level=high` — Vulnerability check
- `npm run test:e2e` — Playwright security, UI, responsiveness & `axe-core` WCAG 2.2 AA suite
- See [docs/SECURITY_CONFIGURATION.md](docs/SECURITY_CONFIGURATION.md), [docs/CLIENT_CONTENT_CHECKLIST.md](docs/CLIENT_CONTENT_CHECKLIST.md), and [docs/LIGHTHOUSE_AND_GSC_CHECKLIST.md](docs/LIGHTHOUSE_AND_GSC_CHECKLIST.md).
