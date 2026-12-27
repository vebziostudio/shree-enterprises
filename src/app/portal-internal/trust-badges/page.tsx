import { TrustBadgesManager } from "@/components/admin/TrustBadgesManager";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalTrustBadgesPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "trust_badges:read"
  );
  const state = await readCmsState();

  return (
    <TrustBadgesManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialBadges={state.trustBadges.filter((b) => !b.deletedAt)}
      initialArchived={state.trustBadges.filter((b) => Boolean(b.deletedAt))}
    />
  );
}

