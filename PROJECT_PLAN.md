# PROJECT PLAN — Shree Enterprises Official Business Website

## 1. Executive Summary

**Project Name:** Shree Enterprises – Official Business Website  
**Domain:** `https://www.shreeenterpriseskop.com`  
**Business Head:** Amit Gadgil  
**Location:** 3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur, Maharashtra 416008, India  
**Application Type:** Static Business Website & Digital Storefront  
**Target Budget & Hosting:** Free / Very Low Cost (GitHub Pages, Netlify, or Vercel with custom domain DNS)

Shree Enterprises is an established local IT hardware, computer systems, networking, and authorized software business in Rajarampuri, Kolhapur. The primary goal of this project is to translate the visual identity and trust of the physical business card (`1.jpeg` and `2.jpeg`) into a fast, mobile-first, accessible, secure, and SEO-optimized static website tailored to local residents, students, working professionals, and SMBs.

---

## 2. Stakeholder & Target Audience Analysis

| Segment | Primary Goal on Site | Key Device / Channel | Primary Action |
| :--- | :--- | :--- | :--- |
| **Local Residents & Students** | Check available PC/laptop brands, accessories, and store location in Rajarampuri | Mobile phone (via WhatsApp share or QR scan) | Tap-to-call, WhatsApp chat, or open Google Maps directions |
| **Working Professionals** | Verify genuine hardware components, peripherals, or Microsoft/AVG licensing | Mobile / Desktop | Browse category & brand showcase; send quick quote inquiry |
| **Small & Medium Businesses (SMBs)** | Source bulk desktops, Cisco/D-Link networking gear, or authorized software | Desktop / Mobile | Use inquiry form (WhatsApp/Email/Web3Forms), download vCard, email quote request |

---

## 3. Functional Requirements Breakdown

### FR-1: Hero & Visual Brand Identity
- Recreate the physical business card's aesthetic (`1.jpeg`, `2.jpeg`):
  - **Vector Logo:** Stylized red computer mouse icon with sweeping cable arc and stacked `SHREE` / `ENTERPRISES` wordmark.
  - **Color System:** Warm card white (`#FAF8F5` / `#FFFFFF`), deep charcoal black (`#141414`), and the signature red (`#D92B2B`), orange (`#F26522`), and yellow (`#F7B519`) stripe motifs (both segmented tricolor bar and stacked 3-band ribbon).
  - **Signature Tagline:** `"Deals with all type of computers, hardwares & softwares."`
  - **Primary CTAs:** One-tap Call (`+91 8446081010`), Direct WhatsApp Chat (`+91 7875359705`), and Location / Inquiry quick jump.

### FR-2: About & Leadership Section
- Highlight **Amit Gadgil, Business Head**, and Shree Enterprises' core offerings across desktops/laptops, hardware components, networking solutions, and genuine authorized software in Kolhapur.
- Feature a subtle background watermark motif matching the back of the physical card (`1.jpeg`).

### FR-3: Interactive Offerings & "Brands We Deal With" Showcase
- Categorized offerings across:
  1. Computers & Laptops
  2. Hardware & Peripherals
  3. Networking & Connectivity
  4. Authorized Software & Security
- Interactive filter & search across all **12 partner brands** with crisp vector SVG logos and helpful empty-state UI if a filter/search yields zero results:
  - **Dell**, **HP**, **Logitech**, **Lenovo**, **Microsoft**, **Compaq**, **D-Link**, **BenQ**, **Creative**, **Intel**, **AVG (Authorized Reseller)**, **Cisco Systems**.
- Clear trademark ownership disclaimer in the footer.

### FR-4: Contact, Quick Actions & Digital Business Card / QR Code
- **Click-to-Call:** `tel:+918446081010` (`+91 8446081010`)
- **Direct WhatsApp Chat:** `https://wa.me/917875359705` (`+91 7875359705`) with contextual pre-filled inquiry message
- **Direct Email:** `mailto:shreeenterprise1010@gmail.com`
- **One-Tap Copy Actions:** Copy phone, WhatsApp, email, or address to clipboard with WCAG-compliant live-region feedback
- **Downloadable Contact Card (`.vcf`):** One-tap vCard download for Amit Gadgil / Shree Enterprises
- **QR Code Showcase (Card-Matched Red-Orange-Yellow Frame):**
  - Note from card inspection: The physical card (`1.jpeg`) encodes the literal string `SHREE ENTERPRISES`. On the website, we provide an interactive QR switcher offering scannable, build-verified vector SVG QR codes for **Save Contact (vCard)**, **WhatsApp Chat**, **Website URL (`https://www.shreeenterpriseskop.com`)**, and the **Physical Card QR** (`SHREE ENTERPRISES`).
- **Quick Inquiry Builder:**
  - Client-side validated inquiry form with category, optional brand preference, name, contact method, and requirement details.
  - Zero-backend native dispatch via **WhatsApp** or **Email (`mailto:`)**, plus optional **Web3Forms** serverless submission when configured via build config—never returning fake success responses.

### FR-5: Location & Directions Section
- Display full address: `3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur, Maharashtra 416008`
- Responsive Google Maps embed (`loading="lazy"`, sandboxed attributes, offline/blocked fallback card)
- Direct "Get Directions in Google Maps" action button

### FR-6: Compliance, Navigation & Error Handling
- Dedicated **Privacy Policy** (`privacy.html`), **Terms of Service** (`terms.html`), and **Custom 404 Page** (`404.html`).
- Responsive mobile navigation drawer with focus trapping, `Escape` key closing, and `aria-expanded` state management.

---

## 4. Non-Functional Requirements

| Category | Target / Standard |
| :--- | :--- |
| **Performance** | Total initial transfer < 150 KB (excluding optional lazy map iframe), zero runtime JS frameworks, Core Web Vitals green (LCP < 1.5s, CLS = 0, INP < 100ms) |
| **Accessibility** | WCAG 2.2 AA compliance (semantic HTML5 landmarks, keyboard navigation, visible focus rings, `>= 4.5:1` contrast, `prefers-reduced-motion` support, verified via `axe-core`) |
| **Security** | Strict Content Security Policy (CSP), `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `rel="noopener noreferrer"`, DOM XSS prevention (`textContent` / safe DOM APIs), SRI/zero third-party runtime JS, `npm audit` clean |
| **SEO** | Local Kolhapur / Rajarampuri meta tags, canonical URLs, Open Graph & Twitter Cards, Schema.org `ComputerStore` JSON-LD, `sitemap.xml`, `robots.txt` |
| **Browser Support** | Chrome, Edge, Firefox, Safari (latest 2 major versions, desktop & mobile) |
| **Reliability** | Multi-platform static deployment readiness (GitHub Pages, Netlify, Vercel) with CI/CD verification and instant git/platform rollback |

---

## 5. Engineering Assumptions & Decisions

1. **Zero Backend / Zero Database Architecture:** Per Part 1, no user authentication, database, or payment processing is required. Any checklist items exclusive to server-side auth, SQL databases, or payment gateways are documented transparently as `NOT APPLICABLE` with architectural justification.
2. **QR Code Enhancement:** Decoding `1.jpeg` revealed the physical card's QR code encodes the plain text `SHREE ENTERPRISES`. To maximize customer utility while remaining faithful to the card, the site includes a build-time generated QR switcher (vCard, WhatsApp, Website URL, and Original Card text) verified by automated QR decoding tests.
3. **Contact Form Delivery Without Secrets:** Because no third-party form API key (Formspree/Web3Forms) was provided, the inquiry form defaults to constructing validated WhatsApp or Email dispatches directly—ensuring 100% real-world functionality with zero fake API mocks—while supporting an optional `PUBLIC_WEB3FORMS_KEY` environment variable at build time.
4. **Accurate Business Claims Only:** Unverified details such as opening hours, founding year, pricing, or testimonials are intentionally omitted rather than fabricated; instead, customers are invited to call or WhatsApp for live store hours and stock availability.
5. **Self-Contained Assets:** All brand logos, the Shree Enterprises mouse logo, QR codes, and icons are crafted as clean local SVGs/assets so there are zero external font/icon CDN failures and strict CSP compliance (`script-src 'self'`, `style-src 'self'`).

---

## 6. Phased Execution Roadmap

| Phase | Scope | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1** | Requirements Analysis & Planning | `PROJECT_PLAN.md` |
| **Phase 2** | Architecture, Schema/Data Model & Security Design | `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `SECURITY.md`, `TESTING.md`, `DEPLOYMENT.md`, `README.md`, `.env.example` |
| **Phase 3** | Frontend Scaffolding & Visual Design System | Modular `src/` layout, CSS design tokens matching `1.jpeg` & `2.jpeg`, semantic HTML structure, SVG logo & brand emblems |
| **Phase 4** | Core Storefront Functionality | Brand search/filter + empty state, QR switcher + `.vcf` generator, quick inquiry builder, mobile nav, clipboard actions, map integration |
| **Phase 5** | Security Controls & Compliance Pages | CSP & security headers (`netlify.toml`, `vercel.json`, `_headers`), `privacy.html`, `terms.html`, `404.html`, input validation & sanitization |
| **Phase 6** | Automated Testing & Debugging | Unit tests, integration tests, Playwright/Chromium E2E tests (mobile & desktop), `axe-core` accessibility tests, static security & link checks |
| **Phase 7** | Performance, SEO & Accessibility Optimization | Minified/hashed `dist/` build, responsive asset optimization, JSON-LD `ComputerStore`, `sitemap.xml`, `robots.txt`, Lighthouse & load benchmarks |
| **Phase 8** | Deployment & Monitoring Setup | GitHub Actions CI/CD workflow, staging/prod environment docs, uptime/RUM guidance, rollback & DR runbooks |
| **Phase 9** | Final 50-Point Production Audit | `PRODUCTION_AUDIT_REPORT.md` (with 50-point status/evidence table, test logs, performance metrics, security audit, known issues) |

