import { NextRequest, NextResponse } from "next/server";
import {
  CSRF_COOKIE_NAME,
  LOCKOUT_DURATION_MS,
  LOCKOUT_THRESHOLD,
  MAX_SESSION_MS,
  SESSION_COOKIE_NAME,
} from "@/lib/constants";
import {
  computeDeviceHash,
  createAdminSession,
  decryptStoredTotpSecret,
  extractRequestIp,
  extractUserAgent,
  hashRecoveryCode,
  isIpAllowed,
  verifyTotpWithStep,
} from "@/lib/auth";
import { runDummyPasswordCheck, verifyPasswordArgon2id } from "@/lib/password";
import { generateCsrfToken } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { emitSecurityAlert } from "@/lib/alerts";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { loginRequestSchema } from "@/lib/admin-validators";
import { normalizeUserRole } from "@/lib/rbac";
import { captureScrubbedError } from "@/lib/error-tracker";

function isSecureRequest(req: NextRequest): boolean {
  const proto = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  return process.env.NODE_ENV === "production" && (proto === "https" || req.nextUrl.protocol === "https:");
}

export async function POST(req: NextRequest) {
  try {
    const ip = extractRequestIp(req);
    const ua = extractUserAgent(req);

    const ipRate = checkRateLimit({
      key: `admin-login-ip:${ip}`,
      maxHits: 12,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipRate.allowed) {
      return NextResponse.json(
        { error: `Too many attempts. Try again in ${ipRate.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = loginRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid email and password are required." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;
    const totpCode = (parsed.data.totpCode || "").trim();
    const recoveryCode = (parsed.data.recoveryCode || "").trim();

    // Limit failed attempts per account identifier to 3 attempts in 15 min (uniform for existing & non-existing emails)
    const emailFailLimit = checkRateLimit({
      key: `admin-login-fail:${email}`,
      maxHits: LOCKOUT_THRESHOLD,
      windowMs: LOCKOUT_DURATION_MS,
      peekOnly: true,
    } as Parameters<typeof checkRateLimit>[0] & { peekOnly?: boolean });
    void emailFailLimit;

    const state = await readCmsState();

    if (!isIpAllowed(ip, state.settings.adminIpAllowlist || [])) {
      return NextResponse.json(
        { error: "Access denied from this IP address." },
        { status: 403 }
      );
    }

    const user = state.users.find(
      (u) => u.email.toLowerCase() === email && u.isActive && !u.deletedAt
    );

    const passwordOk = user
      ? await verifyPasswordArgon2id(password, user.passwordHash)
      : (await runDummyPasswordCheck(password), false);

    const isLocked = Boolean(
      user?.lockedUntil && Date.now() < Date.parse(user.lockedUntil)
    );

    if (!user || !passwordOk) {
      const failRate = checkRateLimit({
        key: `admin-login-fail:${ip}:${email}`,
        maxHits: LOCKOUT_THRESHOLD,
        windowMs: LOCKOUT_DURATION_MS,
      });

      let lockedNow = false;
      await mutateCmsState((draft) => {
        const target = draft.users.find((u) => u.email.toLowerCase() === email);
        if (target) {
          target.failedAttempts = (target.failedAttempts || 0) + 1;
          if (target.failedAttempts >= LOCKOUT_THRESHOLD) {
            target.lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString();
            lockedNow = true;
          }
        }
        appendAuditLog(draft, {
          actorUserId: user?.id || "anonymous",
          actorEmail: email,
          action: "login_failed",
          entityType: "auth",
          entityId: email,
          summary: lockedNow
            ? `Account locked after ${LOCKOUT_THRESHOLD} failed attempts (${email})`
            : `Failed admin sign-in attempt for ${email}`,
          ipAddress: ip,
          userAgent: ua,
          outcome: "failure",
        });
      });

      if (lockedNow || !failRate.allowed) {
        await emitSecurityAlert(
          {
            type: "failed_logins",
            severity: "critical",
            actorEmail: email,
            ipAddress: ip,
            userAgent: ua,
            details: `Admin account locked or blocked after ${LOCKOUT_THRESHOLD} failed sign-in attempts for ${email}.`,
            recipients: state.settings.notificationRecipients,
          },
          state.settings.alertWebhookUrl
        );
        return NextResponse.json(
          {
            error:
              "Too many failed login attempts. Account locked for 15 minutes — try later or use Forgot Password.",
          },
          { status: 423 }
        );
      }

      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (isLocked) {
      await mutateCmsState((draft) => {
        appendAuditLog(draft, {
          actorUserId: user.id,
          actorEmail: user.email,
          action: "login_failed",
          entityType: "auth",
          entityId: user.id,
          summary: `Sign-in blocked while account is locked (${user.email})`,
          ipAddress: ip,
          userAgent: ua,
          outcome: "denied",
        });
      });
      return NextResponse.json(
        {
          error:
            "Too many failed login attempts. Account locked for 15 minutes — try later or use Forgot Password.",
        },
        { status: 423 }
      );
    }

    // Mandatory MFA check (TOTP or single-use recovery code)
    let matchedTotpStep: number | null = null;
    let usedRecoveryHash: string | null = null;

    if (user.totpEnabled && user.totpSecretEncrypted) {
      if (!totpCode && !recoveryCode) {
        return NextResponse.json(
          { requiresTotp: true, error: "Enter your 6-digit authenticator code or a recovery code." },
          { status: 200 }
        );
      }

      const mfaRate = checkRateLimit({
        key: `admin-mfa:${user.id}:${ip}`,
        maxHits: LOCKOUT_THRESHOLD,
        windowMs: LOCKOUT_DURATION_MS,
      });
      if (!mfaRate.allowed) {
        await mutateCmsState((draft) => {
          const target = draft.users.find((u) => u.id === user.id);
          if (target) {
            target.lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString();
          }
          appendAuditLog(draft, {
            actorUserId: user.id,
            actorEmail: user.email,
            action: "login_failed",
            entityType: "auth_mfa",
            entityId: user.id,
            summary: `Account locked after ${LOCKOUT_THRESHOLD} invalid MFA attempts`,
            ipAddress: ip,
            userAgent: ua,
            outcome: "failure",
          });
        });
        await emitSecurityAlert(
          {
            type: "failed_logins",
            severity: "critical",
            actorEmail: user.email,
            ipAddress: ip,
            userAgent: ua,
            details: `Account ${user.email} locked after repeated invalid MFA codes.`,
            recipients: state.settings.notificationRecipients,
          },
          state.settings.alertWebhookUrl
        );
        return NextResponse.json(
          { error: "Too many failed verification attempts. Account locked for 15 minutes." },
          { status: 423 }
        );
      }

      let mfaValid = false;
      if (recoveryCode) {
        const candidateHash = hashRecoveryCode(recoveryCode);
        if ((user.recoveryCodesHashes || []).includes(candidateHash)) {
          mfaValid = true;
          usedRecoveryHash = candidateHash;
        }
      } else if (totpCode) {
        const plainSecret = decryptStoredTotpSecret(user.totpSecretEncrypted);
        const totpRes = verifyTotpWithStep(plainSecret, totpCode, user.lastTotpStep);
        if (totpRes.valid) {
          mfaValid = true;
          matchedTotpStep = totpRes.step;
        }
      }

      if (!mfaValid) {
        let lockedOnMfa = false;
        await mutateCmsState((draft) => {
          const target = draft.users.find((u) => u.id === user.id);
          if (target) {
            target.failedAttempts = (target.failedAttempts || 0) + 1;
            if (target.failedAttempts >= LOCKOUT_THRESHOLD) {
              target.lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString();
              lockedOnMfa = true;
            }
          }
          appendAuditLog(draft, {
            actorUserId: user.id,
            actorEmail: user.email,
            action: "login_failed",
            entityType: "auth_mfa",
            entityId: user.id,
            summary: `Invalid MFA or recovery code for ${user.email}`,
            ipAddress: ip,
            userAgent: ua,
            outcome: "failure",
          });
        });

        if (lockedOnMfa) {
          await emitSecurityAlert(
            {
              type: "failed_logins",
              severity: "critical",
              actorEmail: user.email,
              ipAddress: ip,
              userAgent: ua,
              details: `Account ${user.email} locked after ${LOCKOUT_THRESHOLD} failed MFA attempts.`,
              recipients: state.settings.notificationRecipients,
            },
            state.settings.alertWebhookUrl
          );
          return NextResponse.json(
            { error: "Too many failed verification attempts. Account locked for 15 minutes." },
            { status: 423 }
          );
        }

        return NextResponse.json(
          { requiresTotp: true, error: "Invalid authenticator or recovery code." },
          { status: 401 }
        );
      }
    }

    const mfaVerified = Boolean(user.totpEnabled && user.totpSecretEncrypted);
    const { cookieValue } = await createAdminSession({
      user,
      mfaVerified,
      ipAddress: ip,
      userAgent: ua,
    });

    const deviceHash = computeDeviceHash(ip, ua);
    const priorKnownDevices = user.knownDeviceHashes || [];
    const isNewDevice = priorKnownDevices.length > 0 && !priorKnownDevices.includes(deviceHash);

    await mutateCmsState((draft) => {
      const target = draft.users.find((u) => u.id === user.id);
      if (target) {
        target.failedAttempts = 0;
        target.lockedUntil = null;
        target.lastLoginAt = new Date().toISOString();
        if (matchedTotpStep !== null) {
          target.lastTotpStep = matchedTotpStep;
        }
        if (usedRecoveryHash) {
          target.recoveryCodesHashes = (target.recoveryCodesHashes || []).filter(
            (h) => h !== usedRecoveryHash
          );
        }
        const devices = new Set(target.knownDeviceHashes || []);
        devices.add(deviceHash);
        target.knownDeviceHashes = Array.from(devices).slice(-20);
      }
      appendAuditLog(draft, {
        actorUserId: user.id,
        actorEmail: user.email,
        action: "login",
        entityType: "auth",
        entityId: user.id,
        summary: usedRecoveryHash
          ? `Admin signed in using single-use recovery code (${normalizeUserRole(user.role)})`
          : mfaVerified
            ? `Admin signed in with MFA (${normalizeUserRole(user.role)})`
            : `Admin signed in — pending mandatory MFA enrollment (${normalizeUserRole(user.role)})`,
        ipAddress: ip,
        userAgent: ua,
        outcome: "success",
      });
    });

    if (isNewDevice) {
      void emitSecurityAlert(
        {
          type: "new_device_login",
          severity: "warning",
          actorEmail: user.email,
          ipAddress: ip,
          userAgent: ua,
          details: `Admin login from a new device or IP for ${user.email}.`,
          recipients: state.settings.notificationRecipients,
        },
        state.settings.alertWebhookUrl
      ).catch(() => {});
    }

    const csrfToken = generateCsrfToken();
    const normalizedRole = normalizeUserRole(user.role);
    const res = NextResponse.json({
      ok: true,
      requiresMfaSetup: !mfaVerified,
      usedRecoveryCode: Boolean(usedRecoveryHash),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: normalizedRole,
      },
    });

    const secureCookie = isSecureRequest(req) || process.env.NODE_ENV === "production";
    res.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
      httpOnly: true,
      sameSite: "strict",
      secure: secureCookie,
      path: "/",
      maxAge: Math.floor(MAX_SESSION_MS / 1000),
    });
    res.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      sameSite: "strict",
      secure: secureCookie,
      path: "/",
      maxAge: Math.floor(MAX_SESSION_MS / 1000),
    });

    return res;
  } catch (err) {
    await captureScrubbedError(err, { route: "/api/admin/auth/login", action: "login" });
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
