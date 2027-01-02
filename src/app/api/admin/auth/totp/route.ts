import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  buildTotpOtpAuthUri,
  decryptStoredTotpSecret,
  extractRequestIp,
  extractUserAgent,
  generateRecoveryCodes,
  generateTotpSecret,
  getCurrentAdminSession,
  rotateAdminSession,
  verifyTotpWithStep,
} from "@/lib/auth";
import { validateCsrfRequest } from "@/lib/csrf";
import { encryptField } from "@/lib/crypto-fields";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { totpActionSchema } from "@/lib/admin-validators";
import {
  CSRF_COOKIE_NAME,
  MAX_SESSION_MS,
  SESSION_COOKIE_NAME,
} from "@/lib/constants";
import { generateCsrfToken } from "@/lib/csrf";

export async function POST(req: NextRequest) {
  const session = await getCurrentAdminSession({ allowPendingMfa: true });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!(await validateCsrfRequest(req))) {
    return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
  }

  const ip = extractRequestIp(req);
  const ua = extractUserAgent(req);

  const rate = checkRateLimit({
    key: `admin-totp:${session.userId}:${ip}`,
    maxHits: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many MFA requests. Try again in ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = totpActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid MFA request." },
      { status: 400 }
    );
  }

  const body = parsed.data;

  if (body.action === "setup") {
    const state = await readCmsState();
    const user = state.users.find((u) => u.id === session.userId);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.totpEnabled && !session.mfaVerified) {
      return NextResponse.json(
        { error: "MFA is already enabled. Verify your existing code on login." },
        { status: 403 }
      );
    }

    let secret: string;
    if (user.pendingTotpSecretEncrypted) {
      // Reuse existing pending secret so double-mounts or refreshes don't invalidate an already-scanned QR
      secret = decryptStoredTotpSecret(user.pendingTotpSecretEncrypted);
    } else {
      secret = generateTotpSecret();
      const encryptedPending = encryptField(secret);
      await mutateCmsState((draft) => {
        const target = draft.users.find((u) => u.id === session.userId);
        if (target) {
          target.pendingTotpSecretEncrypted = encryptedPending;
        }
      });
    }

    const otpauthUri = buildTotpOtpAuthUri(session.email, secret);
    const qrSvg = await QRCode.toString(otpauthUri, { type: "svg", margin: 1, width: 180 });
    return NextResponse.json({ secret, otpauthUri, qrSvg });
  }

  if (body.action === "enable") {
    const state = await readCmsState();
    const user = state.users.find((u) => u.id === session.userId);
    if (!user || !user.pendingTotpSecretEncrypted) {
      return NextResponse.json(
        { error: "No pending MFA setup found. Reload to generate a new secret." },
        { status: 400 }
      );
    }

    const pendingSecret = decryptStoredTotpSecret(user.pendingTotpSecretEncrypted);
    const verifyRes = verifyTotpWithStep(pendingSecret, body.code, null);
    if (!verifyRes.valid) {
      await mutateCmsState((draft) => {
        appendAuditLog(draft, {
          actorUserId: session.userId,
          actorEmail: session.email,
          action: "mfa_setup",
          entityType: "security_2fa",
          entityId: session.userId,
          summary: "Failed TOTP enrollment verification code",
          ipAddress: ip,
          userAgent: ua,
          outcome: "failure",
        });
      });
      return NextResponse.json(
        {
          error:
            "Invalid 6-digit verification code. Make sure your phone and PC date/time are set to Automatic, then enter the newest code shown for this QR key.",
        },
        { status: 400 }
      );
    }

    const { plainCodes, hashedCodes } = generateRecoveryCodes(8);
    const encryptedSecret = encryptField(pendingSecret);

    const updatedUser = await mutateCmsState((draft) => {
      const target = draft.users.find((u) => u.id === session.userId);
      if (!target) throw new Error("User not found");
      target.totpSecretEncrypted = encryptedSecret;
      target.pendingTotpSecretEncrypted = null;
      target.totpEnabled = true;
      target.lastTotpStep = verifyRes.step;
      target.recoveryCodesHashes = hashedCodes;

      appendAuditLog(draft, {
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "mfa_setup",
        entityType: "security_2fa",
        entityId: session.userId,
        summary: "Enabled mandatory TOTP MFA and generated 8 hashed recovery codes",
        changedFields: { totpEnabled: { before: false, after: true } },
        ipAddress: ip,
        userAgent: ua,
        outcome: "success",
      });
      return target;
    });

    // Rotate session cookie upon MFA privilege elevation
    const { cookieValue } = await rotateAdminSession({
      oldSessionId: session.sessionId,
      user: updatedUser,
      mfaVerified: true,
      ipAddress: ip,
      userAgent: ua,
    });
    const csrfToken = generateCsrfToken();

    const res = NextResponse.json({
      ok: true,
      totpEnabled: true,
      recoveryCodes: plainCodes,
    });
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

  if (body.action === "regenerate_recovery") {
    if (!session.mfaVerified) {
      return NextResponse.json({ error: "Complete MFA verification first." }, { status: 403 });
    }
    const { plainCodes, hashedCodes } = generateRecoveryCodes(8);
    await mutateCmsState((draft) => {
      const target = draft.users.find((u) => u.id === session.userId);
      if (target) target.recoveryCodesHashes = hashedCodes;
      appendAuditLog(draft, {
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "mfa_setup",
        entityType: "security_recovery_codes",
        entityId: session.userId,
        summary: "Regenerated 8 single-use MFA recovery codes",
        ipAddress: ip,
        userAgent: ua,
        outcome: "success",
      });
    });
    return NextResponse.json({ ok: true, recoveryCodes: plainCodes });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
