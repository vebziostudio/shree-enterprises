import { NextRequest, NextResponse } from "next/server";
import {
  extractRequestIp,
  extractUserAgent,
  hashOpaqueToken,
  revokeAllUserSessions,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import {
  hashPasswordArgon2id,
  isPasswordBreached,
  validatePasswordStrength,
} from "@/lib/password";
import { resetPasswordSchema } from "@/lib/admin-validators";
import { LOCKOUT_THRESHOLD } from "@/lib/constants";

export async function POST(req: NextRequest) {
  const ip = extractRequestIp(req);
  const ua = extractUserAgent(req);

  const ipRate = checkRateLimit({
    key: `pwd-reset-confirm:${ip}`,
    maxHits: LOCKOUT_THRESHOLD,
    windowMs: 15 * 60 * 1000,
  });
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: `Too many reset attempts. Try again in ${ipRate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Valid reset token and 12+ character password required." },
      { status: 400 }
    );
  }

  const { token, newPassword } = parsed.data;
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

  const candidateHash = hashOpaqueToken(token);
  const state = await readCmsState();
  const now = Date.now();
  const tokenRec = (state.passwordResetTokens || []).find(
    (t) =>
      t.tokenHash === candidateHash &&
      !t.usedAt &&
      Date.parse(t.expiresAt) > now
  );

  if (!tokenRec) {
    return NextResponse.json(
      { error: "Reset token is invalid or has expired." },
      { status: 400 }
    );
  }

  const user = state.users.find(
    (u) => u.id === tokenRec.userId && u.isActive && !u.deletedAt
  );
  if (!user) {
    return NextResponse.json(
      { error: "Reset token is invalid or has expired." },
      { status: 400 }
    );
  }

  const newHash = await hashPasswordArgon2id(newPassword);

  await mutateCmsState((draft) => {
    const rec = (draft.passwordResetTokens || []).find((t) => t.id === tokenRec.id);
    if (rec) rec.usedAt = new Date().toISOString();

    const target = draft.users.find((u) => u.id === user.id);
    if (target) {
      target.passwordHash = newHash;
      target.passwordChangedAt = new Date().toISOString();
      target.failedAttempts = 0;
      target.lockedUntil = null;
    }

    appendAuditLog(draft, {
      actorUserId: user.id,
      actorEmail: user.email,
      action: "password_reset_complete",
      entityType: "user",
      entityId: user.id,
      summary: `Completed password reset via single-use token and invalidated all active sessions`,
      ipAddress: ip,
      userAgent: ua,
      outcome: "success",
    });
  });

  await revokeAllUserSessions(user.id);
  return NextResponse.json({
    ok: true,
    message: "Password reset complete. All prior sessions invalidated — sign in with your new password.",
  });
}

