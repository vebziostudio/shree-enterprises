# Client Content & Launch Verification Checklist — Shree Enterprises (Kolhapur)

Decisions confirmed directly by the business/project owner and remaining `[VERIFY]` items tracked prior to final production handover. No placeholder text is ever published on the live storefront.

---

## Confirmed Configuration Decisions
- **Admin UI Language:** English only (Marathi and Hindi toggles excluded per owner preference).
- **Session Timeouts:** 30 minutes idle timeout, 8 hours absolute maximum session lifetime.
- **Lockout & Password Reset Policy:** Account lock for 15 minutes after **3 consecutive failed** login, MFA, or password-reset attempts; self-service **Forgot Password** flow available on the login screen via verified email tokens.
- **Media & Upload Limits:** Max **5 MB** per image, **25 MB** per video, **10 MB** per PDF certificate; Gallery flags images over **2 MB** as large.
- **Inquiry Retention (DPDP Act 2023):** **24 months** automatic purge window for inactive/closed customer inquiries.
- **Lead Handler Permissions:** `lead_handler` is authorized to click **Reveal Contact** (every reveal is logged in the immutable owner audit trail); CSV export and permanent/soft inquiry deletions remain restricted to `owner`.
- **Entry & Crawler Handling:** `robots.txt` disallows `/admin/`, `/portal-internal/`, and `/api/` without exposing the secret admin slug (`ADMIN_ROUTE_PATH`); logged-out requests return direct HTTP `401` (`unauthorized`) with zero HTTP redirects.

---

## Remaining `[VERIFY]` Launch Items

| Item | Owner | Blocks Launch? | Current Handling in Code |
| :--- | :--- | :--- | :--- |
| `[VERIFY: exact number of staff users and assigned accounts]` | Client (Amit Gadgil) | No (Owner account ready; Owner can invite staff anytime) | RBAC supports `owner`, `editor`, `content_viewer`, `lead_handler`, plus per-user `customPermissions` overrides in Settings -> Users. |
| `[VERIFY: real Trust Bar counts (years in business, products stocked, Kolhapur customers)]` | Client (Amit Gadgil) | **Yes** (before displaying numeric stats publicly) | Unverified stats stay hidden on the public Trust Bar until toggled **Verified** by Owner (`trustCounters[].isVerified`). |
| `[VERIFY: daily store opening hours & holiday schedule]` | Client (Amit Gadgil) | Recommended before launch | Shop Card & Settings support per-day opening hours and dated festival/holiday closures; current starter hours are editable without code changes. |
| `[VERIFY: authentic Rajarampuri storefront photos, showroom video & seasonal festival banners]` | Client (Amit Gadgil) | Recommended before launch | Starter images remain in place safely until replaced via Hero Media Manager & Gallery; Gallery shows an indicator badge cleanly in CMS. |
| `[VERIFY: official Google Business Profile link, verified reviews & exact GPS pin check]` | Client (Amit Gadgil) | Recommended before launch | Editable from Admin Settings & Shop Card without code deployment. |
| `[VERIFY: partner brand authorization certificates (PDF) & expiry dates for Microsoft, Dell, HP, Lenovo, etc.]` | Client (Amit Gadgil) | **Yes** (for any additional verified partner badges) | AVG Authorized Reseller starter record present; public badges auto-hide if unverified or expired, and certificates stay in private storage. |
| `[VERIFY: production secrets (SESSION_SECRET, LEAD_ENCRYPTION_KEY, RESEND_API_KEY, SENTRY_DSN, STORAGE_PROVIDER=supabase, DATABASE_URL)]` | Developer / Hosting | **Yes** (blocking production deployment) | Required env vars documented in `.env.example`; fail-closed checks prevent weak/empty runtime secrets in production builds. |
| `[VERIFY: live domain scans — SAGE rescan, OWASP ZAP staging scan, Mozilla Observatory, SSL Labs A/A+, Lighthouse 80+]` | Developer | **Yes** (final pre-cutover QA) | Local typecheck, ESLint, security integration tests, Playwright E2E, and axe-core WCAG 2.2 AA tests automated in CI. |
