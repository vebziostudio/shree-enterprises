# Lighthouse, Security & Google Search Console Launch Checklist

## 1. Pre-Launch Environment & Security Verification
- [ ] Set `NEXT_PUBLIC_SITE_URL=https://www.shreeenterpriseskop.com`
- [ ] Set non-public `ADMIN_ROUTE_PATH` (e.g., `/se-manage-9x4k`) — confirm `/admin` returns HTTP `404`
- [ ] Set strong 64-char hex `ADMIN_SESSION_SECRET`, `LEAD_ENCRYPTION_KEY`, and `MEDIA_SIGNING_SECRET`
- [ ] Rotate initial seeded password (`ADMIN_SEED_PASSWORD`) and activate mandatory 2FA TOTP on first login
- [ ] Configure `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (Cloudflare Turnstile)
- [ ] Connect production PostgreSQL (`DATABASE_URL`) and private storage (`STORAGE_PROVIDER=supabase` + `SUPABASE_*`)
- [ ] Configure `UPSTASH_REDIS_REST_URL` / alert webhook URL for failed logins & upload anomalies
- [ ] Confirm `/sitemap.xml`, `/robots.txt` (does not disclose secret portal route), and `/llms.txt` return HTTP `200`

## 2. Security Testing Targets
- [ ] **OWASP ZAP Baseline Scan:** Zero High or Critical alerts on production/staging URL
- [ ] **Mozilla Observatory:** Score **A or A+** (Strict HSTS + Nonce CSP + X-Frame-Options: DENY)
- [ ] **Qualys SSL Labs:** Grade **A or A+** (TLS 1.2 / 1.3 only, HSTS preload eligible)
- [ ] **GitHub CI Gates:** `npm audit --audit-level=high`, Gitleaks secrets scan, and CodeQL SAST pass with 0 high findings

## 3. Lighthouse, Core Web Vitals & Accessibility Targets (Mobile 4G & Desktop)
- [ ] Mobile Performance `>= 90` (`LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`)
- [ ] Confirm hero `<video>` loads ONLY on desktop (`min-width: 768px`) with WebP poster image first, paused when off-screen or when `prefers-reduced-motion: reduce`
- [ ] Accessibility `>= 95` (`axe-core` WCAG 2.2 AA 0 violations, WAVE clean, keyboard Tab/Esc tested)
- [ ] Best Practices `>= 95` and SEO `>= 95`
- [ ] Cross-browser verification on Chrome, Safari (iOS/macOS), Edge, Samsung Internet, and Firefox at `360px`, `768px`, `1280px`, `1920px`

## 4. Structured Data & Google Search Console
- [ ] Verify domain property with `NEXT_PUBLIC_GSC_VERIFICATION` and submit `sitemap.xml`
- [ ] Validate in Google Rich Results Test (`LocalBusiness` / `ComputerStore`, `FAQPage`, `HowTo`, `BreadcrumbList`, `SpeakableSpecification`)
- [ ] Verify GA4 conversion events: `whatsapp_click`, `call_click`, `quote_submit`, `directions_click`, `vcard_download`, `shop_card_share`, `brochure_print`
- [ ] Match NAP (`Shree Enterprises`, `3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur, Maharashtra 416008`, `+91 8446081010`) across Google Business Profile and site footer
