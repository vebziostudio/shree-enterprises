import { HeroMediaManager } from "@/components/admin/HeroMediaManager";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalHeroMediaPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "hero:read"
  );
  const state = await readCmsState();

  return (
    <HeroMediaManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialItems={state.heroMedia.filter((h) => !h.deletedAt)}
      initialArchived={state.heroMedia.filter((h) => Boolean(h.deletedAt))}
    />
  );
}

