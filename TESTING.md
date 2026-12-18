# TESTING STRATEGY & VERIFICATION PLAN — Shree Enterprises

## 1. Test Pyramid & Scope

| Test Level | Tooling | Target & Coverage |
| :--- | :--- | :--- |
| **Unit Tests** | Node.js `node:test` + `node:assert/strict` | `validators.js` (input validation, sanitization, XSS payloads, WhatsApp/mailto URL generation); `brand-filter.js` (category + keyword filtering, empty states) |
| **Integration Tests** | Node.js `node:test` + `jsqr` + `pngjs` | Build output completeness (`dist/`), HTML/JSON-LD structure, vCard format compliance, QR SVG-to-raster decoding verification, internal link & asset integrity (`scripts/check-links.mjs`) |
| **End-to-End (E2E) Tests** | `playwright-core` (System Chrome) | Desktop (`1440x900`) & Mobile (`390x844`) user journeys: hero/brands rendering, filter & empty state, QR switcher tabs, inquiry validation & WhatsApp URL preview, mobile menu keyboard navigation, legal/404 pages, zero console/page errors |
| **Accessibility Audit** | `axe-core` via Playwright Chromium | Automated WCAG 2.2 AA verification across `index.html`, `privacy.html`, `terms.html`, `404.html` |
| **Security Verification** | `scripts/security-check.mjs` + `npm audit` | Scans for unsafe DOM sinks (`innerHTML`), hardcoded secrets, external unpinned scripts, missing `rel="noopener noreferrer"`, CSP header presence, and dependency vulnerabilities |
| **Performance & Load Test** | `scripts/load-test.mjs` + Chrome DevTools Performance Metrics | Concurrent HTTP load test against `dist/` static server + real Chromium FCP/LCP/CLS/transfer-size measurement |

---

## 2. Running Tests

```bash
npm run build            # Build optimized dist/ artifacts
npm test                 # Run unit + integration tests
npm run test:e2e         # Run Playwright Chromium E2E + axe-core accessibility suite
npm run test:security    # Run static security & npm audit checks
npm run test:load        # Run static concurrency load test against built dist/
npm run verify           # Full pipeline: build + link-check + unit + integration + security + e2e + load
```

