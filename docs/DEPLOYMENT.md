# Production Deployment, Rollback & Client Handover SOP — Shree Enterprises

## 1. Pre-Deployment Verification Gates
Run locally before pushing to production:
```bash
npm run typecheck
npm run lint
npm run build
npm audit --audit-level=high
npm run test:security
npm run test:e2e
```
With local server running (`npm run start`), run the all-in-one audit:
```bash
node audit.mjs http://localhost:3000
```

## 2. Production Environment & Infrastructure Setup
1. **PostgreSQL & Private Storage (Supabase):**
   - Create production PostgreSQL database (`DATABASE_URL`).
   - Create private storage bucket (`STORAGE_PROVIDER=supabase`) with public access disabled.
2. **Environment Variables (`.env` in Vercel / Host):**
   - `NEXT_PUBLIC_SITE_URL=https://www.shreeenterpriseskop.com`
   - `ADMIN_ROUTE_PATH=/se-manage-9x4k` (non-public; `/admin` returns `404`)
   - Generate fresh 64-char hex keys for `ADMIN_SESSION_SECRET`, `LEAD_ENCRYPTION_KEY`, and `MEDIA_SIGNING_SECRET`.
   - Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
   - Set `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GSC_VERIFICATION`, and optional `SENTRY_DSN`.
3. **DNS, SSL & Uptime Monitoring:**
   - Point domain `A` / `CNAME` to hosting, enable TLS 1.2/1.3 HTTPS, and verify `www` redirect.
   - Point uptime monitor (e.g., UptimeRobot / Better Stack) to `GET /api/health` (expects HTTP `200`).

## 3. Rollback & Database Backup Recovery
- **App Rollback (Vercel):** Open Deployments -> select previous verified production deployment -> **Instant Rollback**.
- **Database Backups:** Ensure automated daily PostgreSQL snapshots are enabled in Supabase/Neon. Test restore into a staging branch quarterly.

## 4. 1-Page Client Admin SOP (For Shree Enterprises Team)
1. **Secret Login:** Open the private Admin URL (never `/admin`). Enter Owner email + password + 6-digit Authenticator (2FA) code.
2. **First-Time Setup:** Rotate the initial seed password immediately, scan the TOTP 2FA QR on your phone, and save your **8 single-use Recovery Codes** offline.
3. **Managing Leads:** Open **Leads**. Phone/email are masked by default; click **Reveal Contact** when needed (every reveal is logged). Update status (`New` -> `Contacted` -> `Quoted` -> `Closed`).
4. **Updating Content:** Use **Hero Media**, **Catalog**, **Gallery**, **FAQs**, and **Shop Card** to upload photos/videos or update text; changes reflect on the live site automatically.
5. **Security Rules:** Never share your 2FA codes or `.env` keys. Use **Log Out Everywhere** in Settings if a device is lost.

