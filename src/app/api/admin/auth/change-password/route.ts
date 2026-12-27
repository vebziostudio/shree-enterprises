import { NextRequest, NextResponse } from "next/server";
import { CSRF_COOKIE_NAME, MAX_SESSION_MS, SESSION_COOKIE_NAME } from "@/lib/constants";
import {
  createAdminSession,
  extractRequestIp,
  extractUserAgent,
  getCurrentAdminSession,
  revokeAllUserSessions,
} from "@/lib/auth";
import { generateCsrfToken, validateCsrfRequest } from "@/lib/csrf";
import {
  hashPasswordArgon2id,
  isPasswordBreached,
  validatePasswordStrength,
  verifyPasswordArgon2id,
} from "@/lib/password";
import { checkRateLimit } from "@/lib/rate-limit";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { changePasswordSchema } from "@/lib/admin-validators";

export async function POST(req: NextRequest) {
  const ip = extractRequestIp(req);
  const ua = extractUserAgent(req);

  const session = await getCurrentAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await validateCsrfRequest(req))) {
    return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
  }

  const rate = checkRateLimit({
    key: `pwd-change:${session.userId}:${ip}`,
    maxHits: 3,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many password change attempts. Retry in ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid password input." },
      { status: 400 }
    );
  }

  const { currentPassword, newPassword } = parsed.data;
  const state = await readCmsState();
  const user = state.users.find((u) => u.id === session.userId);
  if (!user || !(await verifyPasswordArgon2id(currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.ok) {
    return NextResponse.json({ error: strength.error }, { status: 400 });
  }

  if (await isPasswordBreached(newPassword)) {
    return NextResponse.json(
      { error: "This password appears in known breach lists. Choose a unique passphrase." },
      { status: 400 }
    );
  }

  const newHash = await hashPasswordArgon2id(newPassword);

  const updatedUser = await mutateCmsState((draft) => {
    const target = draft.users.find((u) => u.id === user.id);
    if (!target) throw new Error("User not found");
    target.passwordHash = newHash;
    target.passwordChangedAt = new Date().toISOString();
    appendAuditLog(draft, {
      actorUserId: user.id,
      actorEmail: user.email,
      action: "password_change",
      entityType: "user",
      entityId: user.id,
      summary: "Rotated admin password and invalidated all prior sessions",
      ipAddress: ip,
      userAgent: ua,
      outcome: "success",
    });
    return target;
  });

  // Invalidate all existing sessions, then rotate fresh session for current user
  await revokeAllUserSessions(user.id);
  const { cookieValue } = await createAdminSession({
    user: updatedUser,
    mfaVerified: session.mfaVerified,
    ipAddress: ip,
    userAgent: ua,
  });
  const csrfToken = generateCsrfToken();

  const res = NextResponse.json({ ok: true });
  const isProd = process.env.NODE_ENV === "production";
  res.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "strict",
    secure: isProd,
    path: "/",
    maxAge: Math.floor(MAX_SESSION_MS / 1000),
  });
  res.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: "strict",
    secure: isProd,
    path: "/",
    maxAge: Math.floor(MAX_SESSION_MS / 1000),
  });
  return res;
}
