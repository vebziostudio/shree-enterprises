# API & EXTERNAL INTEGRATION DOCUMENTATION — Shree Enterprises

## 1. API Architecture Status

**Custom Backend API Endpoints:** None (`NOT APPLICABLE`).  
Shree Enterprises operates as a 100% static website without custom REST/GraphQL backend routes, session cookies, or payment webhooks. Instead of custom API endpoints, customer interactions invoke standardized browser protocols, Google Maps, and an optional third-party serverless form relay (Web3Forms).

---

## 2. Client-Initiated Protocol & Integration Contracts

### 2.1 Click-to-Call Intent
- **Protocol:** `tel:`
- **URI:** `tel:+918446081010`
- **Parameters:** None
- **Expected Behavior:** Launches native phone dialer on mobile devices or OS telephony handler on desktop.

### 2.2 Direct WhatsApp Business Chat
- **Endpoint:** `https://wa.me/917875359705`
- **Method:** HTTP `GET` (external navigation with `rel="noopener noreferrer" target="_blank"`)
- **Query Parameters:**
  - `text` (`string`, URL-encoded via `encodeURIComponent`): Structured greeting or validated customer inquiry text (capped safely under 1,000 characters).
- **Error Handling:** External navigation; if WhatsApp is unavailable on desktop, WhatsApp Web offers fallback browser/app launch. User may also copy `+91 7875359705` directly.

### 2.3 Direct Email Dispatch
- **Protocol:** `mailto:`
- **URI:** `mailto:shreeenterprise1010@gmail.com`
- **Query Parameters:**
  - `subject` (`string`, URL-encoded): e.g., `"Website Inquiry: Authorized Software"`
  - `body` (`string`, URL-encoded): Validated inquiry summary constructed by `buildMailtoUrl()`.

### 2.4 Downloadable vCard Contact File
- **Static Asset Path:** `/assets/shree-enterprises-amit-gadgil.vcf`
- **HTTP Method:** `GET`
- **Content-Type:** `text/vcard; charset=utf-8`
- **Payload Structure:** Standard vCard 3.0 containing `FN:Amit Gadgil`, `ORG:Shree Enterprises`, `TITLE:Business Head`, `TEL;TYPE=WORK,VOICE:+918446081010`, `TEL;TYPE=CELL,WHATSAPP:+917875359705`, `EMAIL:shreeenterprise1010@gmail.com`, `ADR` (Rajarampuri, Kolhapur), and `URL:https://www.shreeenterpriseskop.com`.

### 2.5 Embedded Location Map & Directions
- **Embed URL:** `https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d27665.804801474093!2d74.2247712!3d16.7037003!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bc1003e49a97a2b%3A0x58c9a3294bd5fd66!2sShree%20Enterprises!5e1!3m2!1sen!2sin!4v1797595013662!5m2!1sen!2sin`
- **Attributes:** `allowfullscreen=""`, `loading="lazy"`, `referrerpolicy="strict-origin-when-cross-origin"`, descriptive `title`
- **Directions Link:** `https://www.google.com/maps/search/?api=1&query=3rd+Lane+Near+VIP+Bag+Showroom+Rajarampuri+Kolhapur+416008`
- **Fallback Behavior:** If offline or blocked by strict browser privacy extensions, the map container preserves an accessible address card with direct Google Maps launch link.

---

## 3. Optional Serverless Form Integration (Web3Forms)

If the business owner supplies a public Web3Forms access key via `PUBLIC_WEB3FORMS_KEY` during build:
- **Endpoint:** `https://api.web3forms.com/submit`
- **Method:** `POST`
- **Headers:** `Content-Type: application/json`, `Accept: application/json`
- **Request Body:**
  ```json
  {
    "access_key": "<PUBLIC_WEB3FORMS_KEY>",
    "subject": "New Website Inquiry - Shree Enterprises",
    "from_name": "Shree Enterprises Website",
    "name": "string",
    "contact": "string",
    "category": "string",
    "brand": "string",
    "message": "string",
    "botcheck": false
  }
  ```
- **Response Handling:**
  - `200 OK` (`data.success === true`): Display confirmation message and clear form; enforce 30-second client cooldown.
  - Non-2xx or network error: Never fake success; display clear actionable fallback offering immediate WhatsApp or Email dispatch with the user's preserved text.
- **Note:** `PUBLIC_WEB3FORMS_KEY` is intentionally empty by default. Without it, the form operates 100% natively via validated **WhatsApp** or **Email** dispatch buttons so there are zero broken or mocked network calls.

