import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { decryptField, encryptField } from "@/lib/crypto-fields";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { sanitizePlainText } from "@/lib/sanitize";
import { leadPatchSchema } from "@/lib/admin-validators";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";
import type { LeadRecord } from "@/lib/types";

export function resolveDecryptedLeadText(
  lead: LeadRecord,
  field: "name" | "message" | "internalNotes"
): string {
  if (field === "name") {
    return (lead.nameEncrypted ? decryptField(lead.nameEncrypted) : "") || lead.name;
  }
  if (field === "message") {
    return (lead.messageEncrypted ? decryptField(lead.messageEncrypted) : "") || lead.message;
  }
  return (
    (lead.internalNotesEncrypted ? decryptField(lead.internalNotesEncrypted) : "") ||
    lead.internalNotes ||
    ""
  );
}

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "leads:read");
  if (!auth.ok) return auth.response;

  const state = await readCmsState();
  const statusFilter = req.nextUrl.searchParams.get("status") || "";
  const sourceFilter = req.nextUrl.searchParams.get("source") || "";
  const assignedFilter = req.nextUrl.searchParams.get("assignedTo") || "";
  const categoryFilter = req.nextUrl.searchParams.get("category") || "";
  const fromFilter = req.nextUrl.searchParams.get("from") || "";
  const toFilter = req.nextUrl.searchParams.get("to") || "";
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";

  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(req.nextUrl.searchParams.get("pageSize") || DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE)
  );

  const decryptedList = state.leads
    .filter((l) => (includeArchived ? true : !l.deletedAt))
    .map((l) => {
      const name = resolveDecryptedLeadText(l, "name");
      const message = resolveDecryptedLeadText(l, "message");
      const internalNotes = resolveDecryptedLeadText(l, "internalNotes");
      return {
        id: l.id,
        source: l.source,
        name,
        phoneMasked: l.phoneMasked,
        emailMasked: l.emailMasked,
        useCase: l.useCase,
        budgetTier: l.budgetTier,
        category: l.category,
        preferredBrand: l.preferredBrand,
        quantity: l.quantity,
        message,
        status: l.status,
        assignedToUserId: l.assignedToUserId || null,
        internalNotes,
        pagePath: l.pagePath,
        consentAccepted: l.consentAccepted,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
      };
    });

  const filtered = decryptedList.filter((l) => {
    if (statusFilter && l.status !== statusFilter) return false;
    if (sourceFilter && l.source !== sourceFilter) return false;
    if (assignedFilter && (l.assignedToUserId || "") !== assignedFilter) return false;
    if (
      categoryFilter &&
      !(l.category || "").toLowerCase().includes(categoryFilter.toLowerCase())
    ) {
      return false;
    }
    if (fromFilter) {
      const fromMs = Date.parse(fromFilter);
      if (!Number.isNaN(fromMs) && Date.parse(l.createdAt) < fromMs) return false;
    }
    if (toFilter) {
      const toMs = Date.parse(toFilter) + 24 * 60 * 60 * 1000;
      if (!Number.isNaN(toMs) && Date.parse(l.createdAt) > toMs) return false;
    }
    if (q) {
      const haystack = `${l.name} ${l.message} ${l.category || ""} ${l.preferredBrand || ""} ${l.phoneMasked}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const paged = filtered.slice(start, start + pageSize);

  const staffOptions = state.users
    .filter((u) => u.isActive && !u.deletedAt)
    .map((u) => ({ id: u.id, name: u.name, role: u.role }));

  return NextResponse.json({
    leads: paged,
    total,
    page: safePage,
    pageSize,
    totalPages,
    staffOptions,
    spamBlockCount: (state.spamBlocklist || []).length,
    whatsappAutoReplyTemplate:
      state.settings.whatsappAutoReplyTemplate ||
      "Hello {name}, thank you for contacting Shree Enterprises Kolhapur regarding {topic}.",
    canReveal: hasPermission(auth.session.role, "leads:reveal_pii", auth.session.customPermissions),
    canUpdateStatus: hasPermission(
      auth.session.role,
      "leads:update_status",
      auth.session.customPermissions
    ),
    canExport: hasPermission(auth.session.role, "leads:export", auth.session.customPermissions),
    canDelete: hasPermission(auth.session.role, "leads:delete", auth.session.customPermissions),
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req, "leads:update_status");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = leadPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid lead update payload." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const updated = await mutateCmsState((draft) => {
    const lead = draft.leads.find((l) => l.id === body.id);
    if (!lead) throw new Error("Lead not found");
    const beforeStatus = lead.status;
    if (body.status) lead.status = body.status;
    if (body.assignedToUserId !== undefined) {
      lead.assignedToUserId = body.assignedToUserId || null;
    }
    if (typeof body.internalNotes === "string") {
      const cleanNotes = sanitizePlainText(body.internalNotes);
      lead.internalNotesEncrypted = cleanNotes ? encryptField(cleanNotes) : "";
      lead.internalNotes = "";
    }
    if (body.restore) {
      lead.deletedAt = null;
    }
    if (body.blockSender && (lead.phoneHash || lead.emailHash)) {
      if (!draft.spamBlocklist) draft.spamBlocklist = [];
      if (
        lead.phoneHash &&
        !draft.spamBlocklist.some((b) => b.valueHash === lead.phoneHash)
      ) {
        draft.spamBlocklist.push({
          id: crypto.randomUUID(),
          kind: "phone",
          valueHash: lead.phoneHash,
          valueMasked: lead.phoneMasked,
          reason: "Marked repeat spam by admin",
          createdByEmail: auth.session.email,
          createdAt: new Date().toISOString(),
        });
      }
      if (
        lead.emailHash &&
        !draft.spamBlocklist.some((b) => b.valueHash === lead.emailHash)
      ) {
        draft.spamBlocklist.push({
          id: crypto.randomUUID(),
          kind: "email",
          valueHash: lead.emailHash,
          valueMasked: lead.emailMasked,
          reason: "Marked repeat spam by admin",
          createdByEmail: auth.session.email,
          createdAt: new Date().toISOString(),
        });
      }
    }
    lead.updatedAt = new Date().toISOString();

    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: body.restore ? "restore" : "update",
      entityType: "lead",
      entityId: lead.id,
      summary: `Updated lead ${lead.phoneMasked} status to ${lead.status}${body.blockSender ? " (sender blocked)" : ""}`,
      changedFields: { status: { before: beforeStatus, after: lead.status } },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });

    return {
      id: lead.id,
      status: lead.status,
      assignedToUserId: lead.assignedToUserId || null,
      internalNotes: resolveDecryptedLeadText(lead, "internalNotes"),
    };
  });

  return NextResponse.json({ ok: true, lead: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, "leads:delete");
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await mutateCmsState((draft) => {
    const lead = draft.leads.find((l) => l.id === id);
    if (!lead) throw new Error("Lead not found");
    lead.deletedAt = new Date().toISOString();
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "delete",
      entityType: "lead",
      entityId: id,
      summary: `Archived (30-day undo) lead ${lead.phoneMasked}`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
  });

  return NextResponse.json({ ok: true });
}
