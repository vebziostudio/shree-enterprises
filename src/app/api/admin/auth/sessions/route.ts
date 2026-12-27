import { NextRequest, NextResponse } from "next/server";
import {
  extractRequestIp,
  extractUserAgent,
  getCurrentAdminSession,
  revokeAllUserSessions,
  revokeSessionById,
} from "@/lib/auth";
import { validateCsrfRequest } from "@/lib/csrf";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/constants";

export async function GET() {
  const session = await getCurrentAdminSession({ touchActivity: false });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const state = await readCmsState();
  const now = Date.now();
  const activeSessions = state.sessions
    .filter(
      (s) =>
        s.userId === session.userId &&
        !s.revokedAt &&
        Date.parse(s.expiresAt) > now
    )
    .map((s) => ({
      id: s.id,
      ipAddress: s.ipAddress,
      deviceLabel: s.deviceLabel || "Browser Session",
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      lastActivityAt: s.lastActivityAt,
      expiresAt: s.expiresAt,
      isCurrent: s.id === session.sessionId,
    }));

  return NextResponse.json({ sessions: activeSessions });
}

export async function DELETE(req: NextRequest) {
  const session = await getCurrentAdminSession({ touchActivity: false });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await validateCsrfRequest(req))) {
    return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  const all = req.nextUrl.searchParams.get("all") === "true";
  const ip = extractRequestIp(req);
  const ua = extractUserAgent(req);

  if (all) {
    await revokeAllUserSessions(session.userId);
    await mutateCmsState((draft) => {
      appendAuditLog(draft, {
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "logout_all",
        entityType: "auth_session",
        entityId: session.userId,
        summary: "Logged out from all devices and revoked all sessions",
        ipAddress: ip,
        userAgent: ua,
        outcome: "success",
      });
    });

    const res = NextResponse.json({ ok: true, loggedOutCurrent: true });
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

  if (!id) {
    return NextResponse.json({ error: "Session id is required." }, { status: 400 });
  }

  const state = await readCmsState();
  const target = state.sessions.find((s) => s.id === id && s.userId === session.userId);
  if (!target) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  await revokeSessionById(id);
  await mutateCmsState((draft) => {
    appendAuditLog(draft, {
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "logout",
      entityType: "auth_session",
      entityId: id,
      summary: `Revoked active session (${target.deviceLabel || target.ipAddress})`,
      ipAddress: ip,
      userAgent: ua,
      outcome: "success",
    });
  });

  return NextResponse.json({ ok: true, loggedOutCurrent: id === session.sessionId });
}

