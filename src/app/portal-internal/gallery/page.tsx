import { GalleryManager } from "@/components/admin/GalleryManager";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalGalleryPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "gallery:read"
  );
  const state = await readCmsState();

  return (
    <GalleryManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialItems={state.gallery.filter((g) => !g.deletedAt)}
      initialArchived={state.gallery.filter((g) => Boolean(g.deletedAt))}
    />
  );
}
