import { redirect, unauthorized } from "next/navigation";
import { getCurrentAdminSession, type ActiveAdminSession } from "@/lib/auth";
import { getAdminRoutePath } from "@/lib/constants";
import { hasPermission } from "@/lib/rbac";
import type { PermissionKey, UserRole } from "@/lib/types";

export interface PortalAuthContext {
  session: ActiveAdminSession;
  basePath: string;
}

export async function requirePortalSession(
  allowedRoles?: UserRole[],
  requiredPermission?: PermissionKey
): Promise<PortalAuthContext> {
  const basePath = getAdminRoutePath().replace(/\/$/, "");
  const session = await getCurrentAdminSession({
    allowPendingMfa: true,
    touchActivity: true,
  });

  if (!session) {
    unauthorized();
  }

  if (!session.mfaVerified) {
    redirect(`${basePath}/mfa-setup`);
  }

  const roleAllowed = !allowedRoles || allowedRoles.includes(session.role);
  const permAllowed =
    !requiredPermission ||
    hasPermission(session.role, requiredPermission, session.customPermissions);

  if (!roleAllowed && (!requiredPermission || !permAllowed)) {
    if (session.role === "lead_handler") {
      redirect(`${basePath}/leads`);
    }
    redirect(basePath);
  }

  if (requiredPermission && !permAllowed) {
    if (session.role === "lead_handler") {
      redirect(`${basePath}/leads`);
    }
    redirect(basePath);
  }

  return { session, basePath };
}
