import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { decryptField } from "@/lib/crypto-fields";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { emitSecurityAlert } from "@/lib/alerts";
import { resolveDecryptedLeadText } from "../route";

function csvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "leads:export");
  if (!auth.ok) return auth.response;

  const state = await readCmsState();
  const activeLeads = state.leads.filter((l) => !l.deletedAt);

  await mutateCmsState((draft) => {
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "export_csv",
      entityType: "leads",
      entityId: "csv",
      summary: `Exported ${activeLeads.length} encrypted leads to CSV`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
  });

  await emitSecurityAlert(
    {
      type: "bulk_export",
      severity: "warning",
      actorEmail: auth.session.email,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      details: `Owner ${auth.session.email} exported ${activeLeads.length} customer inquiries to CSV.`,
      recipients: state.settings.notificationRecipients,
    },
    state.settings.alertWebhookUrl
  );

  const headers = [
    "ID",
    "Date",
    "Status",
    "Source",
    "Name",
    "Phone",
    "Email",
    "Category",
    "Preferred Brand",
    "Use Case",
    "Budget Tier",
    "Quantity",
    "Message",
    "Internal Notes",
    "Consent Accepted",
    "Retention Expires",
  ];

  const rows = activeLeads.map((l) =>
    [
      l.id,
      l.createdAt,
      l.status,
      l.source,
      resolveDecryptedLeadText(l, "name"),
      decryptField(l.phoneEncrypted) || l.phoneMasked,
      (l.emailEncrypted ? decryptField(l.emailEncrypted) : "") || l.emailMasked,
      l.category,
      l.preferredBrand,
      l.useCase,
      l.budgetTier,
      l.quantity,
      resolveDecryptedLeadText(l, "message"),
      resolveDecryptedLeadText(l, "internalNotes"),
      l.consentAccepted ? "Yes" : "No",
      l.retentionExpiresAt,
    ]
      .map(csvCell)
      .join(",")
  );

  const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="shree-enterprises-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}
