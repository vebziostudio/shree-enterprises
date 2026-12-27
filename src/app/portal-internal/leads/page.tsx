import { LeadsManager, type MaskedLeadView } from "@/components/admin/LeadsManager";
import { resolveDecryptedLeadText } from "@/app/api/admin/leads/route";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";
import { readCmsState } from "@/lib/db";
import { requirePortalSession } from "@/lib/portal-guard";

export const dynamic = "force-dynamic";

export default async function PortalLeadsPage() {
  const { session, basePath } = await requirePortalSession(
    ["owner", "lead_handler"],
    "leads:read"
  );
  const state = await readCmsState();
  const activeLeads = state.leads.filter((l) => !l.deletedAt);

  const maskedLeads: MaskedLeadView[] = activeLeads
    .slice(0, DEFAULT_PAGE_SIZE)
    .map((l) => ({
      id: l.id,
      source: l.source,
      name: resolveDecryptedLeadText(l, "name"),
      phoneMasked: l.phoneMasked,
      emailMasked: l.emailMasked,
      useCase: l.useCase,
      budgetTier: l.budgetTier,
      category: l.category,
      preferredBrand: l.preferredBrand,
      quantity: l.quantity,
      message: resolveDecryptedLeadText(l, "message"),
      status: l.status,
      assignedToUserId: l.assignedToUserId || null,
      internalNotes: resolveDecryptedLeadText(l, "internalNotes"),
      pagePath: l.pagePath,
      consentAccepted: l.consentAccepted,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
    }));

  const staffOptions = state.users
    .filter((u) => u.isActive && !u.deletedAt)
    .map((u) => ({ id: u.id, name: u.name, role: u.role }));

  return (
    <LeadsManager
      basePath={basePath}
      role={session.role}
      userEmail={session.email}
      initialLeads={maskedLeads}
      initialTotal={activeLeads.length}
      staffOptions={staffOptions}
      defaultWhatsappTemplate={state.settings.whatsappAutoReplyTemplate}
    />
  );
}
