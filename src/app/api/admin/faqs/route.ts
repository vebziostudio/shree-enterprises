import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import { faqCreateSchema, faqPutSchema } from "@/lib/admin-validators";
import type { FaqItem } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "faqs:read");
  if (!auth.ok) return auth.response;

  const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";
  const state = await readCmsState();
  return NextResponse.json({
    faqs: [...state.faqs]
      .filter((f) => (includeArchived ? true : !f.deletedAt))
      .sort((a, b) => a.sortOrder - b.sortOrder),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "faqs:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = faqCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid FAQ payload." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const faq = await mutateCmsState((draft) => {
    const maxOrder = draft.faqs.reduce((m, f) => Math.max(m, f.sortOrder), 0);
    const created: FaqItem = {
      id: `faq-${crypto.randomUUID().slice(0, 8)}`,
      question: sanitizePlainText(body.question),
      answer: sanitizePlainText(body.answer),
      pageScope: sanitizePlainText(body.pageScope),
      isSpeakable: body.isSpeakable,
      sortOrder: maxOrder + 1,
      isActive: body.isActive,
      deletedAt: null,
      updatedAt: new Date().toISOString(),
    };
    draft.faqs.push(created);
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "create",
      entityType: "faq",
      entityId: created.id,
      summary: `Added FAQ "${created.question.slice(0, 50)}"`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return created;
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, faq }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, "faqs:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = faqPutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid FAQ update." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const faqs = await mutateCmsState((draft) => {
    if ("reorderIds" in body) {
      body.reorderIds.forEach((id, idx) => {
        const f = draft.faqs.find((x) => x.id === id);
        if (f) f.sortOrder = idx + 1;
      });
    } else if ("restoreId" in body) {
      const f = draft.faqs.find((x) => x.id === body.restoreId);
      if (!f) throw new Error("FAQ not found");
      f.deletedAt = null;
      f.updatedAt = new Date().toISOString();
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "restore",
        entityType: "faq",
        entityId: f.id,
        summary: `Restored FAQ "${f.question.slice(0, 50)}"`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if ("faq" in body) {
      const idx = draft.faqs.findIndex((f) => f.id === body.faq.id);
      if (idx === -1) throw new Error("FAQ not found");
      const before = draft.faqs[idx];
      const patch = body.faq;
      draft.faqs[idx] = {
        ...before,
        question: patch.question !== undefined ? sanitizePlainText(patch.question) : before.question,
        answer: patch.answer !== undefined ? sanitizePlainText(patch.answer) : before.answer,
        pageScope: patch.pageScope !== undefined ? sanitizePlainText(patch.pageScope) : before.pageScope,
        isSpeakable: patch.isSpeakable ?? before.isSpeakable,
        isActive: patch.isActive ?? before.isActive,
        updatedAt: new Date().toISOString(),
      };
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "update",
        entityType: "faq",
        entityId: before.id,
        summary: `Updated FAQ "${draft.faqs[idx].question.slice(0, 50)}"`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }
    return [...draft.faqs].filter((f) => !f.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder);
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, faqs });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, "faqs:write");
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await mutateCmsState((draft) => {
    const target = draft.faqs.find((f) => f.id === id);
    if (!target) throw new Error("FAQ not found");
    target.deletedAt = new Date().toISOString();
    target.isActive = false;
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "delete",
      entityType: "faq",
      entityId: id,
      summary: `Archived (30-day undo) FAQ "${target.question.slice(0, 50)}"`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true });
}
