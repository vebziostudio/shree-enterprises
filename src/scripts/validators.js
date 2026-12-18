/**
 * Pure input validation, sanitization, and safe dispatch URL builders.
 * Zero DOM dependencies so all logic is shared cleanly between browser and Node tests.
 */

export const ALLOWED_CATEGORIES = Object.freeze([
  "Computers & Laptops",
  "Hardware & Components",
  "Networking Gear",
  "Authorized Software",
  "General Inquiry",
]);

/**
 * Removes ASCII control characters and normalizes excess whitespace.
 * @param {unknown} value
 * @param {number} maxLength
 * @returns {string}
 */
export function sanitizeSingleLine(value, maxLength = 120) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Sanitizes multi-line text while preserving intentional line breaks.
 * @param {unknown} value
 * @param {number} maxLength
 * @returns {string}
 */
export function sanitizeMultiLine(value, maxLength = 500) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates either an email address or a phone number (7-15 digits).
 * @param {string} raw
 * @returns {boolean}
 */
export function isValidContact(raw) {
  const value = sanitizeSingleLine(raw, 120);
  if (!value) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (emailRegex.test(value)) return true;

  const phoneFormatRegex = /^[+]?[\d\s\-()]{7,20}$/;
  const digits = value.replace(/\D/g, "");
  return phoneFormatRegex.test(value) && digits.length >= 10 && digits.length <= 15;
}

/**
 * Validates an inquiry payload and returns normalized values + field errors.
 * @param {Record<string, unknown>} input
 */
export function validateInquiry(input) {
  const errors = {};
  const name = sanitizeSingleLine(input?.name, 80);
  const contact = sanitizeSingleLine(input?.contact, 120);
  const category = sanitizeSingleLine(input?.category, 60);
  const brand = sanitizeSingleLine(input?.brand, 50);
  const message = sanitizeMultiLine(input?.message, 500);
  const botcheck = typeof input?.botcheck === "string" ? input.botcheck.trim() : Boolean(input?.botcheck);

  if (botcheck && botcheck !== "false") {
    errors.botcheck = "Automated submission blocked.";
  }

  if (name.length < 2) {
    errors.name = "Please enter your name (at least 2 characters).";
  }

  if (!isValidContact(contact)) {
    errors.contact = "Please enter a valid 10-digit phone number or email address.";
  }

  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.category = "Please choose a valid requirement category.";
  }

  if (message.length < 10) {
    errors.message = "Please describe your requirement in at least 10 characters.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      name,
      contact,
      category: ALLOWED_CATEGORIES.includes(category) ? category : "General Inquiry",
      brand,
      message,
    },
  };
}

/**
 * Formats an inquiry into a clean text block for WhatsApp or Email.
 * @param {{ name: string, contact: string, category: string, brand: string, message: string }} data
 */
export function formatInquirySummary(data) {
  const lines = [
    "Hello Shree Enterprises,",
    "",
    `Name: ${data.name}`,
    `Contact: ${data.contact}`,
    `Category: ${data.category}`,
  ];
  if (data.brand) {
    lines.push(`Preferred Brand: ${data.brand}`);
  }
  lines.push(`Requirement: ${data.message}`);
  return lines.join("\n");
}

/**
 * Builds a URL-encoded WhatsApp click-to-chat URL.
 * @param {{ name: string, contact: string, category: string, brand: string, message: string }} data
 * @param {string} whatsappDigits
 */
export function buildWhatsAppUrl(data, whatsappDigits = "917875359705") {
  const digits = String(whatsappDigits).replace(/\D/g, "");
  const text = formatInquirySummary(data).slice(0, 950);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Builds a URL-encoded mailto URL.
 * @param {{ name: string, contact: string, category: string, brand: string, message: string }} data
 * @param {string} email
 */
export function buildMailtoUrl(data, email = "shreeenterprise1010@gmail.com") {
  const subject = `Website Inquiry: ${data.category}${data.brand ? ` (${data.brand})` : ""}`;
  const body = formatInquirySummary(data).slice(0, 1400);
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Checks client-side anti-spam cooldown window.
 * @param {number} lastSubmitMs
 * @param {number} nowMs
 * @param {number} cooldownMs
 */
export function canSubmitNow(lastSubmitMs, nowMs = Date.now(), cooldownMs = 30000) {
  if (!lastSubmitMs || lastSubmitMs <= 0) return { allowed: true, waitSeconds: 0 };
  const elapsed = nowMs - lastSubmitMs;
  if (elapsed >= cooldownMs) return { allowed: true, waitSeconds: 0 };
  return {
    allowed: false,
    waitSeconds: Math.ceil((cooldownMs - elapsed) / 1000),
  };
}

