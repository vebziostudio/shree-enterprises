import { FaqsManager } from "@/components/admin/FaqsManager";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalFaqsPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "editor", "content_viewer"],
    "faqs:read"
  );
  const state = await readCmsState();

  return (
    <FaqsManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialFaqs={state.faqs.filter((f) => !f.deletedAt)}
      initialArchived={state.faqs.filter((f) => Boolean(f.deletedAt))}
    />
  );
}
