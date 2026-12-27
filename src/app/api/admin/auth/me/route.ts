import { NextResponse } from "next/server";
import { getCurrentAdminSession } from "@/lib/auth";
import { generateCsrfToken } from "@/lib/csrf";
import { CSRF_COOKIE_NAME, MAX_SESSION_MS } from "@/lib/constants";
import { getEffectivePermissions } from "@/lib/rbac";

export async function GET() {
  const session = await getCurrentAdminSession({ allowPendingMfa: true, touchActivity: false });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const csrfToken = generateCsrfToken();
  const res = NextResponse.json({
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      permissions: Array.from(
        getEffectivePermissions(session.role, session.customPermissions)
      ),
      mfaVerified: session.mfaVerified,
      totpEnabled: session.totpEnabled,
    },
    csrfToken,
  });
  res.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(MAX_SESSION_MS / 1000),
  });
  return res;
}
