import { NextRequest, NextResponse } from "next/server";
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/constants";
import {
  extractRequestIp,
  extractUserAgent,
  getCurrentAdminSession,
  revokeSessionById,
} from "@/lib/auth";
import { validateCsrfRequest } from "@/lib/csrf";
import { appendAuditLog, mutateCmsState } from "@/lib/db";

export async function POST(req: NextRequest) {
  const session = await getCurrentAdminSession({ allowPendingMfa: true, touchActivity: false });
  if (session) {
    const csrfOk = await validateCsrfRequest(req);
    if (!csrfOk) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }
    await revokeSessionById(session.sessionId);
    await mutateCmsState((draft) => {
      appendAuditLog(draft, {
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "logout",
        entityType: "auth",
        entityId: session.sessionId,
        summary: "Admin signed out and session invalidated",
        ipAddress: extractRequestIp(req),
        userAgent: extractUserAgent(req),
        outcome: "success",
      });
    });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(CSRF_COOKIE_NAME, "", {
    httpOnly: false,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
