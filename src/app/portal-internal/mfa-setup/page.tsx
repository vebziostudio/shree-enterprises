import { redirect } from "next/navigation";
import { getCurrentAdminSession } from "@/lib/auth";
import { getAdminRoutePath } from "@/lib/constants";
import { MfaSetupClient } from "@/components/admin/MfaSetupClient";

export const dynamic = "force-dynamic";

export default async function PortalMfaSetupPage() {
  const basePath = getAdminRoutePath().replace(/\/$/, "");
  const session = await getCurrentAdminSession({
    allowPendingMfa: true,
    touchActivity: false,
  });

  if (!session) {
    redirect(`${basePath}/login`);
  }
  if (session.mfaVerified) {
    redirect(session.role === "lead_handler" ? `${basePath}/leads` : basePath);
  }

  return (
    <MfaSetupClient
      basePath={basePath}
      email={session.email}
      role={session.role}
    />
  );
}

