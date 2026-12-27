import crypto from "node:crypto";
import {
  getLeadEncryptionSecret,
  getPreviousLeadEncryptionSecrets,
} from "./constants";

const ALGORITHM = "aes-256-gcm";
const CURRENT_KEY_VERSION = "v1";

function deriveKeyForVersion(version = CURRENT_KEY_VERSION): Buffer {
  const previousMap = getPreviousLeadEncryptionSecrets();
  const secret =
    version === CURRENT_KEY_VERSION
      ? getLeadEncryptionSecret()
      : previousMap[version] || getLeadEncryptionSecret();
  return crypto.createHash("sha256").update(`${version}:${secret}`).digest();
}

export function encryptField(plaintext: string): string {
  const clean = plaintext.trim();
  if (!clean) return "";
  const iv = crypto.randomBytes(12);
  const key = deriveKeyForVersion(CURRENT_KEY_VERSION);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${CURRENT_KEY_VERSION}:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptField(envelope: string): string {
  if (!envelope) return "";
  const parts = envelope.split(":");
  if (parts.length !== 4) return "";
  const [version, ivB64, tagB64, dataB64] = parts;
  try {
    const key = deriveKeyForVersion(version);
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const data = Buffer.from(dataB64, "base64url");
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function reencryptField(envelope: string): string {
  if (!envelope) return "";
  const plain = decryptField(envelope);
  if (!plain) return envelope;
  return encryptField(plain);
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 4) return "******";
  const last4 = digits.slice(-4);
  if (digits.length >= 10) {
    return `+91 ******${last4}`;
  }
  return `${"*".repeat(Math.max(4, digits.length - 4))}${last4}`;
}

export function maskEmail(email: string): string {
  const clean = email.trim();
  if (!clean || !clean.includes("@")) return "";
  const [local, domain] = clean.split("@");
  const head = local.slice(0, 1) || "*";
  return `${head}***@${domain}`;
}

export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "***";
  return parts.map((p) => `${p.slice(0, 1)}***`).join(" ");
}

export function hashLookupValue(value: string): string {
  const normalized = value.trim().toLowerCase();
  return crypto
    .createHmac("sha256", getLeadEncryptionSecret())
    .update(normalized)
    .digest("hex");
}

export function redactSensitiveChanges(
  changedFields?: Record<string, { before: unknown; after: unknown }>
): Record<string, { before: unknown; after: unknown }> | undefined {
  if (!changedFields) return undefined;
  const sensitivePattern =
    /password|secret|token|totp|recovery|phone|email|message|notes|key|webhook/i;
  const out: Record<string, { before: unknown; after: unknown }> = {};
  for (const [k, v] of Object.entries(changedFields)) {
    if (sensitivePattern.test(k)) {
      out[k] = { before: "[REDACTED]", after: "[REDACTED]" };
    } else {
      out[k] = v;
    }
  }
  return out;
}
