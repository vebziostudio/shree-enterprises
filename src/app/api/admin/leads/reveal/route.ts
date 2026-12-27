import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { decryptField } from "@/lib/crypto-fields";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { leadRevealSchema } from "@/lib/admin-validators";
import { resolveDecryptedLeadText } from "../route";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "leads:reveal_pii");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = leadRevealSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Lead ID is required." }, { status: 400 });
  }

  const state = await readCmsState();
  const lead = state.leads.find((l) => l.id === parsed.data.id && !l.deletedAt);
  if (!lead) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }

  const name = resolveDecryptedLeadText(lead, "name");
  const phone = decryptField(lead.phoneEncrypted);
  const email = lead.emailEncrypted ? decryptField(lead.emailEncrypted) : "";
  const template =
    state.settings.whatsappAutoReplyTemplate ||
    "Hello {name}, thank you for contacting Shree Enterprises Kolhapur regarding {topic}.";
  const topic = lead.category || lead.useCase || "your inquiry";
  const filledMessage = template
    .replace(/\{name\}/g, name)
    .replace(/\{topic\}/g, topic);

  const waReplyUrl = buildWhatsAppUrl(filledMessage, phone.replace(/[^\d]/g, ""));

  await mutateCmsState((draft) => {
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "reveal_pii",
      entityType: "lead",
      entityId: lead.id,
      summary: `Decrypted & viewed full phone/email for lead (${lead.phoneMasked})`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
  });

  return NextResponse.json({ ok: true, phone, email, waReplyUrl });
}
