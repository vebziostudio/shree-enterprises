import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdminSession } from "@/lib/auth";
import { getAdminRoutePath } from "@/lib/constants";
import { LoginClient } from "@/components/admin/LoginClient";

export const dynamic = "force-dynamic";

export default async function PortalLoginPage() {
  const basePath = getAdminRoutePath().replace(/\/$/, "");
  const session = await getCurrentAdminSession({
    allowPendingMfa: true,
    touchActivity: false,
  });

  if (session?.mfaVerified) {
    redirect(session.role === "lead_handler" ? `${basePath}/leads` : basePath);
  }
  if (session && !session.mfaVerified) {
    redirect(`${basePath}/mfa-setup`);
  }

  return (
    <Suspense fallback={null}>
      <LoginClient basePath={basePath} />
    </Suspense>
  );
}

