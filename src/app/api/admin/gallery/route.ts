import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import { galleryCreateSchema, galleryPutSchema } from "@/lib/admin-validators";
import type { GalleryItem } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "gallery:read");
  if (!auth.ok) return auth.response;

  const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";
  const state = await readCmsState();
  return NextResponse.json({
    items: [...state.gallery]
      .filter((i) => (includeArchived ? true : !i.deletedAt))
      .sort((a, b) => a.sortOrder - b.sortOrder),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "gallery:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = galleryCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid gallery item." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const item = await mutateCmsState((draft) => {
    const maxOrder = draft.gallery.reduce((m, i) => Math.max(m, i.sortOrder), 0);
    const title = sanitizePlainText(body.title);
    const caption = sanitizePlainText(body.caption);
    const created: GalleryItem = {
      id: `gal-${crypto.randomUUID().slice(0, 8)}`,
      title,
      caption,
      altText: sanitizePlainText(body.altText || caption || title),
      category: body.category,
      imageUrl: body.imageUrl,
      thumbnailUrl: body.thumbnailUrl || body.imageUrl,
      isDemo: false,
      isFeatured: body.isFeatured,
      fileSizeBytes: body.fileSizeBytes,
      width: body.width || 1200,
      height: body.height || 800,
      sortOrder: maxOrder + 1,
      isActive: body.isActive,
      deletedAt: null,
      createdAt: new Date().toISOString(),
    };
    draft.gallery.push(created);
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "create",
      entityType: "gallery",
      entityId: created.id,
      summary: `Uploaded gallery photo "${created.title}"`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return created;
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, item }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, "gallery:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = galleryPutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid gallery update." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const items = await mutateCmsState((draft) => {
    if ("reorderIds" in body) {
      body.reorderIds.forEach((id, idx) => {
        const t = draft.gallery.find((g) => g.id === id);
        if (t) t.sortOrder = idx + 1;
      });
    } else if ("restoreId" in body) {
      const target = draft.gallery.find((g) => g.id === body.restoreId);
      if (!target) throw new Error("Gallery item not found");
      target.deletedAt = null;
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "restore",
        entityType: "gallery",
        entityId: target.id,
        summary: `Restored gallery item "${target.title}"`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if ("item" in body) {
      const idx = draft.gallery.findIndex((g) => g.id === body.item.id);
      if (idx === -1) throw new Error("Gallery item not found");
      const before = draft.gallery[idx];
      const patch = body.item;
      draft.gallery[idx] = {
        ...before,
        title: patch.title !== undefined ? sanitizePlainText(patch.title) : before.title,
        caption: patch.caption !== undefined ? sanitizePlainText(patch.caption) : before.caption,
        altText: patch.altText !== undefined ? sanitizePlainText(patch.altText) : before.altText,
        category: patch.category ?? before.category,
        isFeatured: patch.isFeatured ?? before.isFeatured,
        isActive: patch.isActive ?? before.isActive,
      };
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "update",
        entityType: "gallery",
        entityId: before.id,
        summary: `Updated gallery item "${draft.gallery[idx].title}"`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }
    return [...draft.gallery].filter((i) => !i.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder);
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, items });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, "gallery:write");
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await mutateCmsState((draft) => {
    const target = draft.gallery.find((g) => g.id === id);
    if (!target) throw new Error("Gallery item not found");
    target.deletedAt = new Date().toISOString();
    target.isActive = false;
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "delete",
      entityType: "gallery",
      entityId: id,
      summary: `Archived (30-day undo) gallery item "${target.title}"`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true });
}
