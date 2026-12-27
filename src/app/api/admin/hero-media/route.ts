import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import { heroMediaCreateSchema, heroMediaPutSchema } from "@/lib/admin-validators";
import type { HeroMediaItem } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "hero:read");
  if (!auth.ok) return auth.response;

  const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";
  const state = await readCmsState();
  const items = [...state.heroMedia]
    .filter((i) => (includeArchived ? true : !i.deletedAt))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "hero:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = heroMediaCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid hero media payload." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const item = await mutateCmsState((draft) => {
    const maxOrder = draft.heroMedia.reduce((m, i) => Math.max(m, i.sortOrder), 0);
    const title = sanitizePlainText(body.title);
    const altText = sanitizePlainText(body.altText);
    const created: HeroMediaItem = {
      id: `hero-${crypto.randomUUID().slice(0, 8)}`,
      title,
      mediaType: body.mediaType,
      desktopUrl: body.desktopUrl,
      mobileUrl: body.mobileUrl ?? null,
      posterUrl: body.posterUrl || body.desktopUrl,
      variants: body.variants || {},
      mimeType: body.mimeType || (body.mediaType === "video" ? "video/mp4" : "image/webp"),
      fileSizeBytes: body.fileSizeBytes || 0,
      width: body.width,
      height: body.height,
      altText,
      accessibilityCaption: sanitizePlainText(body.accessibilityCaption || altText),
      seasonTag: sanitizePlainText(body.seasonTag) || "Default",
      startDate: body.startDate ?? null,
      endDate: body.endDate ?? null,
      displayDurationMs: body.displayDurationMs,
      videoMuted: body.videoMuted,
      videoLoop: body.videoLoop,
      transitionStyle: body.transitionStyle,
      focalPointDesktop: body.focalPointDesktop,
      focalPointMobile: body.focalPointMobile,
      overlayColor: body.overlayColor,
      overlayOpacity: body.overlayOpacity,
      sortOrder: maxOrder + 1,
      isActive: body.isActive,
      status: body.status,
      deletedAt: null,
      updatedAt: new Date().toISOString(),
    };
    draft.heroMedia.push(created);
    if (created.status === "published") {
      draft.settings.lastPublishedAt = new Date().toISOString();
    }
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "create",
      entityType: "hero_media",
      entityId: created.id,
      summary: `Created hero media "${created.title}" (${created.seasonTag})`,
      changedFields: {
        title: { before: null, after: created.title },
        seasonTag: { before: null, after: created.seasonTag },
        status: { before: null, after: created.status },
      },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return created;
  });

  let cacheRefreshed = false;
  if (item.status === "published") {
    revalidatePublicSite();
    cacheRefreshed = true;
    await mutateCmsState((draft) => {
      draft.settings.lastCacheRefreshAt = new Date().toISOString();
      draft.settings.lastCacheRefreshOk = true;
    });
  }

  return NextResponse.json({ ok: true, item, cacheRefreshed }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, "hero:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = heroMediaPutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid hero media update." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const items = await mutateCmsState((draft) => {
    if ("reorderIds" in body) {
      body.reorderIds.forEach((id, idx) => {
        const target = draft.heroMedia.find((h) => h.id === id);
        if (target) target.sortOrder = idx + 1;
      });
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "update",
        entityType: "hero_media",
        entityId: "order",
        summary: "Reordered hero media sequence",
        changedFields: { sortOrder: { before: "previous", after: body.reorderIds } },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if ("restoreId" in body) {
      const target = draft.heroMedia.find((h) => h.id === body.restoreId);
      if (!target) throw new Error("Hero media item not found");
      target.deletedAt = null;
      target.updatedAt = new Date().toISOString();
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "restore",
        entityType: "hero_media",
        entityId: target.id,
        summary: `Restored hero media "${target.title}"`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if ("item" in body) {
      const idx = draft.heroMedia.findIndex((h) => h.id === body.item.id);
      if (idx === -1) throw new Error("Hero media item not found");
      const before = draft.heroMedia[idx];
      const patch = body.item;
      const next: HeroMediaItem = {
        ...before,
        title: patch.title !== undefined ? sanitizePlainText(patch.title) : before.title,
        altText: patch.altText !== undefined ? sanitizePlainText(patch.altText) : before.altText,
        accessibilityCaption:
          patch.accessibilityCaption !== undefined
            ? sanitizePlainText(patch.accessibilityCaption)
            : before.accessibilityCaption,
        seasonTag:
          patch.seasonTag !== undefined ? sanitizePlainText(patch.seasonTag) : before.seasonTag,
        startDate: patch.startDate !== undefined ? patch.startDate : before.startDate,
        endDate: patch.endDate !== undefined ? patch.endDate : before.endDate,
        displayDurationMs: patch.displayDurationMs ?? before.displayDurationMs,
        videoMuted: patch.videoMuted ?? before.videoMuted,
        videoLoop: patch.videoLoop ?? before.videoLoop,
        transitionStyle: patch.transitionStyle ?? before.transitionStyle,
        focalPointDesktop: patch.focalPointDesktop ?? before.focalPointDesktop,
        focalPointMobile: patch.focalPointMobile ?? before.focalPointMobile,
        overlayColor: patch.overlayColor ?? before.overlayColor ?? "#0b1220",
        overlayOpacity: patch.overlayOpacity ?? before.overlayOpacity ?? 25,
        isActive: patch.isActive ?? before.isActive,
        status: patch.status ?? before.status,
        updatedAt: new Date().toISOString(),
      };
      draft.heroMedia[idx] = next;
      if (next.status === "published") {
        draft.settings.lastPublishedAt = new Date().toISOString();
      }
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: next.status === "published" ? "publish" : "update",
        entityType: "hero_media",
        entityId: next.id,
        summary: `Updated hero media "${next.title}"`,
        changedFields: {
          status: { before: before.status, after: next.status },
          isActive: { before: before.isActive, after: next.isActive },
        },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }
    draft.settings.lastCacheRefreshAt = new Date().toISOString();
    draft.settings.lastCacheRefreshOk = true;
    return [...draft.heroMedia].sort((a, b) => a.sortOrder - b.sortOrder);
  });

  revalidatePublicSite();
  return NextResponse.json({
    ok: true,
    items: items.filter((i) => !i.deletedAt),
    archivedItems: items.filter((i) => Boolean(i.deletedAt)),
    cacheRefreshed: true,
  });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, "hero:write");
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await mutateCmsState((draft) => {
    const target = draft.heroMedia.find((h) => h.id === id);
    if (!target) throw new Error("Hero media item not found");
    target.deletedAt = new Date().toISOString();
    target.isActive = false;
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "delete",
      entityType: "hero_media",
      entityId: id,
      summary: `Archived (30-day undo) hero media "${target.title}"`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true });
}
