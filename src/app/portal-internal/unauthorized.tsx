import React, { Suspense } from "react";
import { getAdminRoutePath } from "@/lib/constants";
import { LoginClient } from "@/components/admin/LoginClient";

export default function PortalUnauthorizedPage() {
  const basePath = getAdminRoutePath().replace(/\/$/, "");
  return (
    <Suspense fallback={null}>
      <LoginClient basePath={basePath} />
    </Suspense>
  );
}

