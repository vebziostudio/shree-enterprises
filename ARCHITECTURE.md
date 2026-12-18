# SYSTEM ARCHITECTURE — Shree Enterprises Official Website

## 1. Architectural Overview

Shree Enterprises is engineered as a **Static Jamstack-Ready Web Application** with zero server runtime, zero database dependencies, and zero third-party frontend framework overhead. Source assets live under `src/` and are compiled by a deterministic Node build pipeline (`scripts/build.mjs`) into an immutable, edge-cacheable `dist/` artifact ready for GitHub Pages, Netlify, or Vercel.

```
+-------------------------------------------------------------------+
|                        End Users (Mobile / Desktop)               |
|  WhatsApp Link  |  QR Card Scan  |  Google Search  |  Direct URL  |
+--------+----------------+----------------+----------------+-------+
         |                |                |                |
         v                v                v                v
+-------------------------------------------------------------------+
|          CDN / Static Hosting Edge (HTTPS / TLS 1.3 + HSTS)       |
|       GitHub Pages  |  Netlify (_headers)  |  Vercel (headers)    |
+--------+--------------------------------------------------+-------+
         | Static HTML, CSS, ES6 Modules, SVGs, .vcf        |
         v                                                  v
+-----------------------------+      +------------------------------+
|  Browser Runtime (Client)   |      |  External Handshake Targets  |
|  - Semantic HTML5 Landmarks |      |  - tel:+918446081010         |
|  - CSS Design System        | ---> |  - wa.me/917875359705        |
|  - Brand Directory Filter   |      |  - mailto:shreeenterprise... |
|  - QR Mode Switcher         |      |  - Google Maps (Lazy Embed)  |
|  - Inquiry Validator/Builder|      |  - Optional Web3Forms HTTPS  |
+-----------------------------+      +------------------------------+
```

---

## 2. Technology Selection & Rationale

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Markup** | Semantic HTML5 (`index.html`, `privacy.html`, `terms.html`, `404.html`) | Maximum accessibility, zero hydration delay, native SEO indexing |
| **Styling** | Modular CSS3 (`tokens.css`, `base.css`, `components.css`, `legal.css`) | Zero framework bloat (~10 KB), CSS Custom Properties, easy theming |
| **Interactivity** | Vanilla ES6+ Modules (`catalog.js`, `validators.js`, `brand-filter.js`, `inquiry.js`, `qr-switcher.js`, `main.js`) | Native ESM separation of concerns, unit-testable pure logic, < 15 KB total JS |
| **Build Pipeline** | Node.js ESM (`scripts/build.mjs`) + `qrcode` | Generates verified vector QR SVGs, `.vcf` vCard, `sitemap.xml`, `robots.txt`, `_headers`, and optimized `dist/` |
| **Testing Stack** | Node `node:test`, `playwright-core` (Chromium), `axe-core`, `jsqr` | Real browser DOM, keyboard navigation, WCAG 2.2 AA audit, QR verification |
| **Database / Auth** | None (Not Applicable) | Public storefront with zero user accounts or PII persistence |

---

## 3. Module Responsibilities & Separation of Concerns

### 3.1 `src/data/catalog.js`
Single source of truth for structured static business metadata:
- Business profile (`name`, `head`, `role`, `tagline`, `address`, `phones`, `email`, `domain`)
- Four core offering categories (`computers`, `hardware`, `networking`, `software`)
- All 12 partner brands (`Dell`, `HP`, `Logitech`, `Lenovo`, `Microsoft`, `Compaq`, `D-Link`, `BenQ`, `Creative`, `Intel`, `AVG Authorized Reseller`, `Cisco Systems`) with category tags and inline SVG emblem definitions.

### 3.2 `src/scripts/validators.js` (Pure Logic)
- Validates customer inquiry fields (`name`, `contact`, `category`, `brand`, `message`, honeypot trap)
- Sanitizes/normalizes inputs and constructs safe URL-encoded `https://wa.me/...` and `mailto:` dispatch URLs
- Zero DOM dependency so it executes identically in browsers and Node unit tests.

### 3.3 `src/scripts/brand-filter.js` (Pure Logic)
- Filters the 12 brands by category (`all`, `computers`, `hardware`, `networking`, `software`) and search keyword
- Returns deterministic filtered lists for rendering and empty-state detection.

### 3.4 `src/scripts/inquiry.js` (Form Controller)
- Manages interactive validation feedback (`aria-invalid`, field errors, polite status announcements)
- Implements client-side submission cooldown (rate-limiting anti-spam guard) and optional Web3Forms HTTPS dispatch when `PUBLIC_WEB3FORMS_KEY` is configured at build time; defaults to direct WhatsApp/Email dispatch.

### 3.5 `src/scripts/qr-switcher.js`
- Switches between build-verified SVG QR payloads (`Save Contact vCard`, `WhatsApp Chat`, `Website URL`, `Physical Card QR`)
- Handles copy-to-clipboard actions (`+91 8446081010`, `+91 7875359705`, `shreeenterprise1010@gmail.com`, store address) with fallback selection logic.

### 3.6 `src/scripts/main.js`
- Accessible mobile drawer toggle (focus management, `Escape` key handler, backdrop click, `aria-expanded`)
- Active navigation section highlighting and resilient Google Maps iframe load/fallback detection.

---

## 4. Roles, Permissions & Authentication Boundaries

Per project specification, **Authentication and Role-Based Access Control (RBAC) are Not Applicable** to the deployed website:
- **Public Visitor Role (Unauthenticated, Read-Only):** May view public business profile, filter brands, download `.vcf`, scan QR codes, invoke OS `tel:`/`mailto:`/`wa.me` intents, and submit optional inquiry payloads.
- **Repository Maintainer Role (Build/Deploy Time Only):** Manages source code, GitHub Secrets / hosting environment variables, and CI/CD merges to `main`.

---

## 5. Non-Applicable Full-Stack Subsystems

Because this application is an intentionally serverless, static business website:
- **Backend Application Server:** None. Static files are served directly by CDN edge nodes.
- **Relational/NoSQL Database:** None. Business catalog data is immutable build-time configuration.
- **Payment Processing / Webhooks:** None. Purchases and quotes occur offline or directly via phone/WhatsApp/in-store in Kolhapur.

