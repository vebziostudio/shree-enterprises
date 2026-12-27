export const SESSION_COOKIE_NAME = "shree_admin_session";
export const CSRF_COOKIE_NAME = "shree_admin_csrf";

// Confirmed session timeouts: 30 minutes idle, 8 hours absolute
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const MAX_SESSION_MS = 8 * 60 * 60 * 1000;

// Confirmed lockout policy: lock after 3 failed attempts
export const LOCKOUT_THRESHOLD = 3;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

// Password reset single-use token TTL (15 minutes)
export const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

// Soft-delete recovery window (30 days)
export const SOFT_DELETE_RETENTION_DAYS = 30;
export const SOFT_DELETE_RETENTION_MS = SOFT_DELETE_RETENTION_DAYS * 24 * 60 * 60 * 1000;

// Pagination & upload warning thresholds
export const DEFAULT_PAGE_SIZE = 25;
export const GALLERY_LARGE_IMAGE_WARNING_BYTES = 2 * 1024 * 1024; // 2 MB
export const HERO_MOBILE_VIDEO_WARNING_BYTES = 8 * 1024 * 1024; // 8 MB

export function getAdminRoutePath(): string {
  const raw = (process.env.ADMIN_ROUTE_PATH || "/se-manage-9x4k").trim();
  const normalized = raw.startsWith("/") ? raw : `/${raw}`;
  return normalized.replace(/\/+$/, "") || "/se-manage-9x4k";
}

export function getAdminSigningSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  if (secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET (32+ chars) must be set in production.");
  }
  return "shree-dev-only-session-signing-secret-kolhapur-2026";
}

export function getLeadEncryptionSecret(): string {
  const secret =
    process.env.LEAD_ENCRYPTION_KEY || process.env.ADMIN_FIELD_ENCRYPTION_KEY || "";
  if (secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("LEAD_ENCRYPTION_KEY (32+ chars) must be set in production.");
  }
  return "shree-dev-only-aes-256-gcm-lead-key-kolhapur-2026";
}

export function getPreviousLeadEncryptionSecrets(): Record<string, string> {
  const raw = process.env.LEAD_ENCRYPTION_KEYS_PREVIOUS || "";
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch {
    return {};
  }
}

export function getMediaSigningSecret(): string {
  const secret = process.env.MEDIA_SIGNING_SECRET || "";
  if (secret.length >= 32) return secret;
  return getAdminSigningSecret();
}
