import crypto from "node:crypto";
import { hash as argon2Hash, verify as argon2Verify } from "@node-rs/argon2";

const COMMON_BREACHED_PASSWORDS = new Set([
  "password1234",
  "password123456",
  "123456789012",
  "admin@123456",
  "admin1234567",
  "qwertyuiop12",
  "shree1234567",
  "shree@123456",
  "changeme@2026!",
  "welcome@1234",
  "letmein12345",
  "kolhapur1234",
]);

export async function hashPasswordArgon2id(password: string): Promise<string> {
  return argon2Hash(password, {
    algorithm: 2, // Argon2id
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPasswordArgon2id(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith("$argon2")) return false;
  try {
    return await argon2Verify(storedHash, password);
  } catch {
    return false;
  }
}

// Precomputed dummy Argon2id hash to equalize verification timing when email does not exist
let cachedDummyHash: string | null = null;
export async function runDummyPasswordCheck(password: string): Promise<void> {
  try {
    if (!cachedDummyHash) {
      cachedDummyHash = await hashPasswordArgon2id("Dummy@TimingEqualizer#2026");
    }
    await argon2Verify(cachedDummyHash, password);
  } catch {
    // ignore
  }
}

export async function isPasswordBreached(password: string): Promise<boolean> {
  const lower = password.toLowerCase();
  if (COMMON_BREACHED_PASSWORDS.has(lower)) return true;

  // Check HaveIBeenPwned k-anonymity range API (prefix 5 chars only; fails gracefully offline)
  try {
    const sha1 = crypto.createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1800);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      signal: ctrl.signal,
      headers: { "Add-Padding": "true" },
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const text = await res.text();
    return text.split(/\r?\n/).some((line) => line.startsWith(`${suffix}:`));
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): { ok: boolean; error?: string } {
  if (password.length < 12 || password.length > 128) {
    return {
      ok: false,
      error: "Password must be between 12 and 128 characters long.",
    };
  }
  if (
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    return {
      ok: false,
      error: "Password must include uppercase, lowercase, a digit, and a special character.",
    };
  }
  return { ok: true };
}
