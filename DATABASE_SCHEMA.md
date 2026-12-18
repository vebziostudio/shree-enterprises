# DATABASE SCHEMA & STATIC DATA MODEL — Shree Enterprises

## 1. Database Architecture Decision

**Database Required:** None (`NOT APPLICABLE` for runtime persistence).  
**Architectural Rationale:** Shree Enterprises' official website is a public static storefront with no user accounts, shopping cart, inventory mutations, or customer PII storage. Introducing a live SQL/NoSQL database would violate the budget/free-hosting requirement, add unnecessary operational maintenance, and expand the attack surface without providing user value.

Accordingly, checklist items specific to live databases — **SQL Injection Protection (#6)**, **Database Permissions (#13)**, **Database Indexing (#31)**, **Database Backups (#39)**, and **Account Deletion (#45)** — are documented as **Not Applicable** at runtime, while static data integrity is enforced through structured schemas and automated validation tests.

---

## 2. Static Data Catalog Schema (`src/data/catalog.js`)

Although there is no runtime RDBMS, all business data follows a normalized, strongly documented object schema validated during CI tests (`tests/integration/build-output.test.mjs`).

### 2.1 Entity: `BusinessProfile`

| Field | Type | Constraint | Example Value |
| :--- | :--- | :--- | :--- |
| `name` | `string` | Required, non-empty | `"Shree Enterprises"` |
| `tagline` | `string` | Required | `"Deals with all type of computers, hardwares & softwares."` |
| `businessHead` | `string` | Required | `"Amit Gadgil"` |
| `role` | `string` | Required | `"Business Head"` |
| `phonePrimary` | `string` (E.164) | Matches `^\+91\s?\d{10}$` | `"+91 8446081010"` |
| `whatsapp` | `string` (E.164) | Matches `^\+91\s?\d{10}$` | `"+91 7875359705"` |
| `email` | `string` | Valid RFC email | `"shreeenterprise1010@gmail.com"` |
| `website` | `string` (HTTPS) | Valid origin | `"https://www.shreeenterpriseskop.com"` |
| `address` | `AddressObject` | Required street, landmark, locality, region, postalCode, country | `"3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur"` |

### 2.2 Entity: `OfferingCategory`

| Field | Type | Constraint |
| :--- | :--- | :--- |
| `id` | `enum` | `'computers' \| 'hardware' \| 'networking' \| 'software'` |
| `title` | `string` | Required, max 60 chars |
| `summary` | `string` | Required, factual description without unverified claims |
| `highlights` | `string[]` | 3–5 concise capability tags |

### 2.3 Entity: `PartnerBrand`

| Field | Type | Constraint | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Unique slug (`^[a-z0-9-]+$`) | e.g., `"avg"`, `"cisco-systems"` |
| `name` | `string` | Required | e.g., `"AVG"` |
| `badge` | `string \| null` | Optional authorization text | `"Authorized Reseller"` for AVG |
| `categories` | `enum[]` | Non-empty subset of `OfferingCategory.id` | Enables category filter |
| `keywords` | `string[]` | Search index tokens | e.g., `["antivirus", "security"]` |
| `tagline` | `string` | Short descriptor | e.g., `"Endpoint & Antivirus Security"` |

---

## 3. Client-Side Inquiry Payload Schema (Ephemeral)

Customer inquiries are validated in-memory and never persisted in localStorage, cookies, or a server database:

```json
{
  "name": "string (2..80 chars, trimmed)",
  "contact": "string (valid 10-digit Indian phone / E.164 OR email)",
  "category": "enum('Computers & Laptops' | 'Hardware & Components' | 'Networking Gear' | 'Authorized Software' | 'General Inquiry')",
  "brand": "string (optional, max 50 chars)",
  "message": "string (10..500 chars, trimmed)",
  "honeypot": "string (must equal empty string '')"
}
```

---

## 4. Backup & Versioning Strategy for Static Data

Because `src/data/catalog.js` and brand SVG definitions live in Git version control, every business data update is atomically tracked via Git commits, pull request reviews, and GitHub release tags, providing instant point-in-time recovery.

