import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  extractRequestIp,
  extractUserAgent,
  hashOpaqueToken,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { forgotPasswordSchema } from "@/lib/admin-validators";
import {
  getAdminRoutePath,
  LOCKOUT_THRESHOLD,
  RESET_TOKEN_TTL_MS,
} from "@/lib/constants";
import { emitSecurityAlert } from "@/lib/alerts";

export async function POST(req: NextRequest) {
  const ip = extractRequestIp(req);
  const ua = extractUserAgent(req);

  const ipRate = checkRateLimit({
    key: `pwd-reset-req-ip:${ip}`,
    maxHits: LOCKOUT_THRESHOLD,
    windowMs: 15 * 60 * 1000,
  });
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: `Too many password reset requests. Try again in ${ipRate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const accountRate = checkRateLimit({
    key: `pwd-reset-req-acct:${email}`,
    maxHits: LOCKOUT_THRESHOLD,
    windowMs: 15 * 60 * 1000,
  });
  if (!accountRate.allowed) {
    return NextResponse.json(
      { error: `Too many password reset requests. Try again in ${accountRate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const state = await readCmsState();
  const user = state.users.find(
    (u) => u.email.toLowerCase() === email && u.isActive && !u.deletedAt
  );

  if (user) {
    const rawToken = crypto.randomBytes(24).toString("base64url");
    const tokenHash = hashOpaqueToken(rawToken);
    const now = Date.now();
    const expiresAt = new Date(now + RESET_TOKEN_TTL_MS).toISOString();

    await mutateCmsState((draft) => {
      draft.passwordResetTokens = (draft.passwordResetTokens || []).filter(
        (t) => t.userId !== user.id && !t.usedAt && Date.parse(t.expiresAt) > now
      );
      draft.passwordResetTokens.push({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash,
        requestedIp: ip,
        expiresAt,
        usedAt: null,
        createdAt: new Date(now).toISOString(),
      });
      appendAuditLog(draft, {
        actorUserId: user.id,
        actorEmail: user.email,
        action: "password_reset_request",
        entityType: "auth",
        entityId: user.id,
        summary: `Requested single-use password reset token for ${user.email}`,
        ipAddress: ip,
        userAgent: ua,
        outcome: "success",
      });
    });

    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
      /\/+$/,
      ""
    );
    const resetUrl = `${siteUrl}${getAdminRoutePath()}/login?resetToken=${encodeURIComponent(rawToken)}`;

    // Dispatch via configured Resend email or webhook; never include token in HTTP response
    const resendKey = (process.env.RESEND_API_KEY || "").trim();
    const fromEmail = (process.env.ALERT_FROM_EMAIL || "").trim();
    if (resendKey && fromEmail) {
      try {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [user.email],
            subject: "Shree Enterprises Admin — Password Reset Request",
            text: `Use this single-use token (valid for 15 minutes) to reset your admin password:\n\nToken: ${rawToken}\n\nReset Link: ${resetUrl}\n\nIf you did not request this, contact the account Owner immediately.`,
          }),
        });
      } catch {
        // Non-blocking
      }
    } else if (process.env.NODE_ENV !== "production") {
      console.info(`[DEV_PASSWORD_RESET] Email=${user.email} Token=${rawToken}`);
    }

    await emitSecurityAlert(
      {
        type: "unhandled_error",
        severity: "warning",
        actorEmail: user.email,
        ipAddress: ip,
        userAgent: ua,
        details: `Single-use password reset requested for ${user.email}.`,
        recipients: state.settings.notificationRecipients,
      },
      state.settings.alertWebhookUrl
    );
  }

  return NextResponse.json({
    ok: true,
    message:
      "If an active verified admin account matches that email, single-use reset instructions have been dispatched.",
  });
}

