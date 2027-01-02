import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  IDLE_TIMEOUT_MS,
  MAX_SESSION_MS,
  SESSION_COOKIE_NAME,
} from "./constants";
import type {
  AdminSessionRecord,
  AdminUser,
  PermissionKey,
  UserRole,
} from "./types";
import { appendAuditLog, mutateCmsState, readCmsState } from "./db";
import { decryptField } from "./crypto-fields";
import { validateCsrfRequest } from "./csrf";
import { hasPermission, normalizeUserRole } from "./rbac";

export { SESSION_COOKIE_NAME };

export function extractRequestIp(req?: NextRequest | Headers): string {
  if (!req) return "local";
  const hdrs = req instanceof Headers ? req : req.headers;
  // Prefer platform-set single-value headers first when behind Vercel/Reverse Proxy
  const vercelIp = hdrs.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const realIp = hdrs.get("x-real-ip")?.trim();
  const fwd = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercelIp || realIp || fwd || "local";
}

export function extractUserAgent(req?: NextRequest | Headers): string {
  if (!req) return "unknown";
  const hdrs = req instanceof Headers ? req : req.headers;
  return (hdrs.get("user-agent") || "unknown").slice(0, 240);
}

export function parseDeviceLabel(ua: string): string {
  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Chrome\//i.test(ua)
      ? "Chrome"
      : /Firefox\//i.test(ua)
        ? "Firefox"
        : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
          ? "Safari"
          : "Client";
  const os = /Windows/i.test(ua)
    ? "Windows"
    : /Android/i.test(ua)
      ? "Android"
      : /iPhone|iPad/i.test(ua)
        ? "iOS"
        : /Mac OS X/i.test(ua)
          ? "macOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Unknown OS";
  return `${browser} on ${os}`;
}

export function computeDeviceHash(ip: string, ua: string): string {
  return crypto
    .createHash("sha256")
    .update(`${ip}|${parseDeviceLabel(ua)}`)
    .digest("hex")
    .slice(0, 24);
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let res = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    res = (res << 8) | num;
  }
  return res >>> 0;
}

export function isIpAllowed(ip: string, allowlist: string[]): boolean {
  if (!allowlist || allowlist.length === 0) return true;
  const cleanIp = ip.trim().replace(/^::ffff:/i, "");
  if (cleanIp === "local" || cleanIp === "127.0.0.1" || cleanIp === "::1") {
    return true;
  }

  for (const rawEntry of allowlist) {
    const entry = rawEntry.trim().replace(/^::ffff:/i, "");
    if (!entry) continue;

    if (entry.includes("/")) {
      const [baseIp, prefixStr] = entry.split("/");
      const prefix = Number(prefixStr);
      const ipInt = ipv4ToInt(cleanIp);
      const baseInt = ipv4ToInt(baseIp);
      if (
        ipInt !== null &&
        baseInt !== null &&
        Number.isInteger(prefix) &&
        prefix >= 0 &&
        prefix <= 32
      ) {
        const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
        if ((ipInt & mask) === (baseInt & mask)) return true;
      }
    } else if (cleanIp === entry) {
      return true;
    }
  }
  return false;
}

export interface ActiveAdminSession {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  customPermissions?: PermissionKey[] | null;
  mfaVerified: boolean;
  totpEnabled: boolean;
  ipAddress: string;
  userAgent: string;
}

export async function createAdminSession(params: {
  user: AdminUser;
  mfaVerified: boolean;
  ipAddress: string;
  userAgent: string;
}): Promise<{ cookieValue: string; session: AdminSessionRecord }> {
  const rawSecret = crypto.randomBytes(32).toString("base64url");
  const sessionId = crypto.randomUUID();
  const tokenHash = hashOpaqueToken(rawSecret);
  const now = Date.now();

  const record: AdminSessionRecord = {
    id: sessionId,
    userId: params.user.id,
    tokenHash,
    mfaVerified: params.mfaVerified,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent.slice(0, 240),
    deviceLabel: parseDeviceLabel(params.userAgent),
    createdAt: new Date(now).toISOString(),
    lastActivityAt: new Date(now).toISOString(),
    expiresAt: new Date(now + MAX_SESSION_MS).toISOString(),
    revokedAt: null,
  };

  await mutateCmsState((draft) => {
    draft.sessions = draft.sessions.filter(
      (s) => !s.revokedAt && Date.parse(s.expiresAt) > now
    );
    draft.sessions.push(record);
  });

  return {
    cookieValue: `${sessionId}.${rawSecret}`,
    session: record,
  };
}

export async function rotateAdminSession(params: {
  oldSessionId: string;
  user: AdminUser;
  mfaVerified: boolean;
  ipAddress: string;
  userAgent: string;
}): Promise<{ cookieValue: string; session: AdminSessionRecord }> {
  await revokeSessionById(params.oldSessionId);
  return createAdminSession({
    user: params.user,
    mfaVerified: params.mfaVerified,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });
}

export async function getCurrentAdminSession(options?: {
  allowPendingMfa?: boolean;
  touchActivity?: boolean;
}): Promise<ActiveAdminSession | null> {
  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!cookieVal || !cookieVal.includes(".")) return null;

  const [sessionId, rawSecret] = cookieVal.split(".");
  if (!sessionId || !rawSecret) return null;

  const state = await readCmsState();
  const session = state.sessions.find((s) => s.id === sessionId);
  if (!session || session.revokedAt) return null;

  const now = Date.now();
  if (now > Date.parse(session.expiresAt)) return null;
  if (now - Date.parse(session.lastActivityAt) > IDLE_TIMEOUT_MS) return null;

  const expectedHash = hashOpaqueToken(rawSecret);
  const a = Buffer.from(session.tokenHash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const user = state.users.find(
    (u) => u.id === session.userId && u.isActive && !u.deletedAt
  );
  if (!user) return null;

  const hdrs = await headers();
  const reqIp = extractRequestIp(hdrs);
  const reqUa = extractUserAgent(hdrs);

  if (!isIpAllowed(reqIp, state.settings.adminIpAllowlist || [])) {
    return null;
  }

  if (!options?.allowPendingMfa && !session.mfaVerified) {
    return null;
  }

  if (
    options?.touchActivity !== false &&
    now - Date.parse(session.lastActivityAt) > 60_000
  ) {
    await mutateCmsState((draft) => {
      const target = draft.sessions.find((s) => s.id === session.id);
      if (target) target.lastActivityAt = new Date().toISOString();
    });
  }

  return {
    sessionId: session.id,
    userId: user.id,
    email: user.email,
    name: user.name,
    role: normalizeUserRole(user.role),
    customPermissions: user.customPermissions || null,
    mfaVerified: session.mfaVerified,
    totpEnabled: user.totpEnabled,
    ipAddress: reqIp,
    userAgent: reqUa,
  };
}

export async function revokeSessionById(sessionId: string) {
  await mutateCmsState((draft) => {
    const s = draft.sessions.find((x) => x.id === sessionId);
    if (s) s.revokedAt = new Date().toISOString();
  });
}

export async function revokeAllUserSessions(userId: string) {
  const nowIso = new Date().toISOString();
  await mutateCmsState((draft) => {
    draft.sessions.forEach((s) => {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = nowIso;
      }
    });
  });
}

export async function requireApiAuth(
  req: NextRequest,
  requiredPermission: PermissionKey,
  options?: { allowPendingMfa?: boolean; skipCsrf?: boolean }
): Promise<
  | { ok: true; session: ActiveAdminSession; ip: string; userAgent: string }
  | { ok: false; response: NextResponse }
> {
  const ip = extractRequestIp(req);
  const userAgent = extractUserAgent(req);

  const state = await readCmsState();
  if (!isIpAllowed(ip, state.settings.adminIpAllowlist || [])) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Access denied from this IP address." },
        { status: 403 }
      ),
    };
  }

  const session = await getCurrentAdminSession({
    allowPendingMfa: options?.allowPendingMfa,
    touchActivity: true,
  });

  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const method = req.method.toUpperCase();
  if (!options?.skipCsrf && method !== "GET" && method !== "HEAD") {
    const csrfOk = await validateCsrfRequest(req);
    if (!csrfOk) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 }),
      };
    }
  }

  if (!hasPermission(session.role, requiredPermission, session.customPermissions)) {
    await mutateCmsState((draft) => {
      appendAuditLog(draft, {
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "access_denied",
        entityType: "permission",
        entityId: requiredPermission,
        summary: `Forbidden access attempt to ${req.nextUrl.pathname} (requires ${requiredPermission})`,
        ipAddress: ip,
        userAgent,
        outcome: "denied",
      });
    });

    return {
      ok: false,
      response: NextResponse.json(
        { error: `Forbidden: requires ${requiredPermission} permission.` },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session, ip, userAgent };
}

/* Server-side Role Enforcement Helpers */
export function canManageUsersAndSecurity(role: UserRole): boolean {
  return role === "owner";
}

export function canEditContent(role: UserRole): boolean {
  return role === "owner" || role === "editor";
}

export function canViewLeads(role: UserRole): boolean {
  return role === "owner" || role === "lead_handler";
}

export function canMutateOrExportLeads(role: UserRole): boolean {
  return role === "owner";
}

/* --- RFC 6238 TOTP & Recovery Codes --- */
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function decryptStoredTotpSecret(stored: string | null): string {
  if (!stored) return "";
  if (stored.startsWith("v1:")) {
    return decryptField(stored);
  }
  return stored;
}

export function verifyTotpWithStep(
  secret: string,
  code: string,
  lastUsedStep?: number | null,
  window = 1
): { valid: boolean; step: number | null } {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return { valid: false, step: null };
  const key = decodeBase32(secret);
  const currentStep = Math.floor(Date.now() / 1000 / 30);

  for (let offset = -window; offset <= window; offset++) {
    const step = currentStep + offset;
    if (typeof lastUsedStep === "number" && step <= lastUsedStep) {
      continue; // Prevent replay within the same or older 30-second window
    }
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(step));
    const hmac = crypto.createHmac("sha1", key).update(buf).digest();
    const pos = hmac[hmac.length - 1] & 0x0f;
    const binCode =
      ((hmac[pos] & 0x7f) << 24) |
      ((hmac[pos + 1] & 0xff) << 16) |
      ((hmac[pos + 2] & 0xff) << 8) |
      (hmac[pos + 3] & 0xff);
    const otp = String(binCode % 1_000_000).padStart(6, "0");
    if (crypto.timingSafeEqual(Buffer.from(otp), Buffer.from(normalized))) {
      return { valid: true, step };
    }
  }
  return { valid: false, step: null };
}

export function verifyTotpCode(secret: string, code: string, window = 1): boolean {
  return verifyTotpWithStep(secret, code, null, window).valid;
}

export function buildTotpOtpAuthUri(email: string, secret: string): string {
  const issuer = encodeURIComponent("Shree Enterprises Admin");
  const account = encodeURIComponent(email);
  return `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export function generateRecoveryCodes(count = 8): {
  plainCodes: string[];
  hashedCodes: string[];
} {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(6).toString("hex").toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
    plainCodes.push(formatted);
    hashedCodes.push(hashRecoveryCode(formatted));
  }
  return { plainCodes, hashedCodes };
}

export function hashRecoveryCode(code: string): string {
  const normalized = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return crypto.createHash("sha256").update(`se-recovery:${normalized}`).digest("hex");
}
