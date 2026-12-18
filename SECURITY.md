# SECURITY ARCHITECTURE & THREAT MODEL — Shree Enterprises

## 1. Security Posture Summary

Because Shree Enterprises is a static business website with no authentication, database, or server-side sessions, its inherent attack surface is minimal. Security engineering focuses on:
1. **Strict HTTP Security Headers** across Netlify (`netlify.toml`, `_headers`), Vercel (`vercel.json`), and meta CSP fallback.
2. **Zero DOM-based XSS** via safe DOM APIs (`textContent`, `createElement`, `setAttribute`), strict input validation, and URL scheme allowlisting.
3. **Supply-Chain & Dependency Hygiene** via zero external runtime JS/CSS libraries and automated `npm audit` scanning.
4. **Phishing, Clickjacking & Tabnabbing Defenses** via `X-Frame-Options`, `frame-ancestors 'none'`, and `rel="noopener noreferrer"`.

---

## 2. Content Security Policy (CSP) & HTTP Headers

Production hosting configurations (`netlify.toml`, `vercel.json`, `dist/_headers`) enforce:

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api.web3forms.com; frame-src https://maps.google.com https://www.google.com; object-src 'none'; base-uri 'self'; form-action 'self' https://api.web3forms.com; frame-ancestors 'none'; upgrade-insecure-requests
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
```

*Note: On GitHub Pages (which does not support custom HTTP response headers), an equivalent `<meta http-equiv="Content-Security-Policy">` (omitting directives disallowed in meta tags like `frame-ancestors`) is embedded in HTML documents alongside `Referrer-Policy` meta tags.*

---

## 3. OWASP Top 10 Assessment (Static Web Application Scope)

| OWASP Risk | Applicability | Control Implemented |
| :--- | :--- | :--- |
| **A01 Broken Access Control** | Low (Public Site) | No private routes/admin panels; directory listing disabled by hosts; `frame-ancestors 'none'`. |
| **A02 Cryptographic Failures** | Medium (Transport) | HTTPS/TLS enforced at CDN edge + HSTS; no passwords, tokens, or PII stored in browser storage. |
| **A03 Injection / XSS** | Medium (DOM/URLs) | Zero `innerHTML` with user input; strict `validators.js` allowlists; `encodeURIComponent` for external URLs; CSP `script-src 'self'`. |
| **A04 Insecure Design** | Low | Explicit zero-trust handling of optional client inputs; honeypot field + client rate cooldown; no fake responses. |
| **A05 Security Misconfiguration** | Medium | Hardened headers in `netlify.toml`, `vercel.json`, `_headers`; custom `404.html` without stack leaks. |
| **A06 Vulnerable Components** | Medium | Zero runtime third-party scripts; devDependencies scanned with `npm audit` and `scripts/security-check.mjs`. |
| **A07 Identification & Auth Failures** | N/A | No user authentication or sessions exist. |
| **A08 Software & Data Integrity** | Medium | No external CDNs for scripts/styles/fonts; deterministic build output tested via CI. |
| **A09 Logging & Monitoring Failures** | Low | CDN/platform edge access logs + external uptime monitoring guidance (no client-side PII logging). |
| **A10 Server-Side Request Forgery** | N/A | No backend server exists to make SSRF requests. |

---

## 4. Secret Management & Environment Separation

- **No Secrets in Code:** Verified by `scripts/security-check.mjs` scanning for private keys, API secrets, or credential patterns.
- **`.env.example`:** Documents optional public build-time flags (`SITE_URL`, `PUBLIC_WEB3FORMS_KEY`). Any optional `PUBLIC_WEB3FORMS_KEY` is an intentionally public form identifier designed for client browsers, never a privileged secret.
- **Git Hygiene:** `.gitignore` excludes `.env`, `.env.local`, `node_modules/`, and test artifacts.

