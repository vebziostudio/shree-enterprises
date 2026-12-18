import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  canSubmitNow,
  isValidContact,
  sanitizeSingleLine,
  validateInquiry,
} from "../../src/scripts/validators.js";

test("sanitizeSingleLine removes control chars and collapses whitespace", () => {
  const dirty = "  Amit\u0000\t Gadgil\r\n   Kolhapur  ";
  assert.equal(sanitizeSingleLine(dirty, 40), "Amit Gadgil Kolhapur");
});

test("isValidContact accepts valid Indian phone numbers and emails", () => {
  assert.equal(isValidContact("+91 8446081010"), true);
  assert.equal(isValidContact("9823012345"), true);
  assert.equal(isValidContact("customer@example.com"), true);
  assert.equal(isValidContact("12345"), false);
  assert.equal(isValidContact("not-an-email@"), false);
  assert.equal(isValidContact(""), false);
});

test("validateInquiry rejects empty or malformed input and blocks honeypot bots", () => {
  const invalid = validateInquiry({
    name: "A",
    contact: "123",
    category: "InvalidCategory",
    message: "Hi",
    botcheck: "",
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.contact);
  assert.ok(invalid.errors.category);
  assert.ok(invalid.errors.message);

  const bot = validateInquiry({
    name: "Rohan Patil",
    contact: "+91 9823012345",
    category: "Computers & Laptops",
    message: "Looking for Dell laptop pricing in Kolhapur.",
    botcheck: "spam-bot-value",
  });
  assert.equal(bot.valid, false);
  assert.ok(bot.errors.botcheck);
});

test("validateInquiry normalizes valid input and safely URL-encodes WhatsApp and mailto targets", () => {
  const result = validateInquiry({
    name: "  Sneha Joshi ",
    contact: "sneha.joshi@example.com",
    category: "Authorized Software",
    brand: "AVG",
    message: "Need quote for 3 AVG antivirus licenses <script>alert(1)</script>",
    botcheck: "",
  });
  assert.equal(result.valid, true);

  const waUrl = buildWhatsAppUrl(result.normalized, "917875359705");
  assert.ok(waUrl.startsWith("https://wa.me/917875359705?text="));
  assert.ok(waUrl.includes(encodeURIComponent("Sneha Joshi")));
  assert.ok(waUrl.includes(encodeURIComponent("Preferred Brand: AVG")));

  const mailUrl = buildMailtoUrl(result.normalized, "shreeenterprise1010@gmail.com");
  assert.ok(mailUrl.startsWith("mailto:shreeenterprise1010@gmail.com?subject="));
  assert.ok(mailUrl.includes(encodeURIComponent("Authorized Software (AVG)")));
});

test("canSubmitNow enforces client-side anti-spam cooldown", () => {
  assert.deepEqual(canSubmitNow(0, 10000, 30000), { allowed: true, waitSeconds: 0 });
  assert.deepEqual(canSubmitNow(10000, 25000, 30000), { allowed: false, waitSeconds: 15 });
  assert.deepEqual(canSubmitNow(10000, 41000, 30000), { allowed: true, waitSeconds: 0 });
});

