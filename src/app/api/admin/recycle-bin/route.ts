import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import {
  dedupeAllCmsCollections,
  listAllRecycledItems,
  purgeAllExpiredRecycleBinItems,
  type RecycleEntityType,
} from "@/lib/product-dedupe";

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("dedupe_all") }),
  z.object({ action: z.literal("purge_expired") }),
  z.object({
    action: z.literal("restore"),
    entityType: z.enum([
      "product",
      "brand",
      "hero_media",
      "gallery",
      "faq",
      "trust_badge",
      "lead",
    ]),
    id: z.string().trim().min(1).max(100),
  }),
]);

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "settings:read");
  if (!auth.ok) return auth.response;

  const state = await readCmsState();
  const items = listAllRecycledItems(state);
  const hasExpired = items.some((i) => i.daysLeft === 0);

  if (hasExpired) {
    const purged = await mutateCmsState((draft) => {
      const res = purgeAllExpiredRecycleBinItems(draft);
      if (res.purgedCount > 0) {
        appendAuditLog(draft, {
          actorUserId: auth.session.userId,
          actorEmail: auth.session.email,
          action: "delete",
          entityType: "recycle_bin",
          entityId: "auto_purge",
          summary: `Auto-purged ${res.purgedCount} expired Recycle Bin item(s) older than 30 days`,
          ipAddress: auth.ip,
          userAgent: auth.userAgent,
          outcome: "success",
        });
      }
      return {
        purgedCount: res.purgedCount,
        items: listAllRecycledItems(draft),
      };
    });
    return NextResponse.json({
      ok: true,
      purgedCount: purged.purgedCount,
      items: purged.items,
      total: purged.items.length,
    });
  }

  return NextResponse.json({
    ok: true,
    purgedCount: 0,
    items,
    total: items.length,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "settings:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = postSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Recycle Bin action." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const result = await mutateCmsState((draft) => {
    const purgeRes = purgeAllExpiredRecycleBinItems(draft);

    if (body.action === "purge_expired") {
      if (purgeRes.purgedCount > 0) {
        appendAuditLog(draft, {
          actorUserId: auth.session.userId,
          actorEmail: auth.session.email,
          action: "delete",
          entityType: "recycle_bin",
          entityId: "purge_expired",
          summary: `Purged ${purgeRes.purgedCount} expired item(s) from Recycle Bin`,
          ipAddress: auth.ip,
          userAgent: auth.userAgent,
          outcome: "success",
        });
      }
      return {
        message: `Purged ${purgeRes.purgedCount} expired item(s).`,
        items: listAllRecycledItems(draft),
      };
    }

    if (body.action === "dedupe_all") {
      const dedupeRes = dedupeAllCmsCollections(draft);
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "delete",
        entityType: "recycle_bin",
        entityId: "dedupe_all",
        summary: `Global duplicate scan moved ${dedupeRes.totalMoved} duplicate(s) to 30-day Recycle Bin`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
      return {
        totalMoved: dedupeRes.totalMoved,
        byType: dedupeRes.byType,
        message:
          dedupeRes.totalMoved > 0
            ? `Moved ${dedupeRes.totalMoved} exact duplicate item(s) to the 30-day Recycle Bin.`
            : "No exact complete-information duplicates found across the CMS.",
        items: listAllRecycledItems(draft),
      };
    }

    // Restore single item
    const restoreFrom = <T extends { id: string; deletedAt?: string | null; isActive?: boolean }>(
      list: T[],
      id: string
    ) => {
      const found = list.find((x) => x.id === id);
      if (!found) return false;
      found.deletedAt = null;
      if ("isActive" in found) found.isActive = true;
      return true;
    };

    const map: Record<RecycleEntityType, boolean> = {
      product: body.entityType === "product" && restoreFrom(draft.products, body.id),
      brand: body.entityType === "brand" && restoreFrom(draft.brands, body.id),
      hero_media: body.entityType === "hero_media" && restoreFrom(draft.heroMedia, body.id),
      gallery: body.entityType === "gallery" && restoreFrom(draft.gallery, body.id),
      faq: body.entityType === "faq" && restoreFrom(draft.faqs, body.id),
      trust_badge: body.entityType === "trust_badge" && restoreFrom(draft.trustBadges, body.id),
      lead: body.entityType === "lead" && restoreFrom(draft.leads, body.id),
    };

    if (!map[body.entityType]) {
      throw new Error("Item not found in Recycle Bin.");
    }

    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "restore",
      entityType: body.entityType,
      entityId: body.id,
      summary: `Restored ${body.entityType} (${body.id}) from Recycle Bin`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });

    return {
      message: `Restored item from Recycle Bin.`,
      items: listAllRecycledItems(draft),
    };
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, ...result, total: result.items.length });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, "settings:write");
  if (!auth.ok) return auth.response;

  const emptyAll = req.nextUrl.searchParams.get("emptyAll") === "true";
  const entityType = req.nextUrl.searchParams.get("entityType") as RecycleEntityType | null;
  const id = req.nextUrl.searchParams.get("id");

  const result = await mutateCmsState((draft) => {
    if (emptyAll) {
      let count = 0;
      const strip = <T extends { deletedAt?: string | null }>(list: T[]) => {
        const before = list.length;
        const next = list.filter((x) => !x.deletedAt);
        count += before - next.length;
        return next;
      };
      draft.products = strip(draft.products);
      draft.brands = strip(draft.brands);
      draft.heroMedia = strip(draft.heroMedia);
      draft.gallery = strip(draft.gallery);
      draft.faqs = strip(draft.faqs);
      draft.trustBadges = strip(draft.trustBadges);
      draft.leads = strip(draft.leads);

      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "delete",
        entityType: "recycle_bin",
        entityId: "empty_all",
        summary: `Permanently emptied ${count} item(s) from Recycle Bin`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });

      return {
        message: `Permanently deleted ${count} item(s) from Recycle Bin.`,
        items: listAllRecycledItems(draft),
      };
    }

    if (!entityType || !id) {
      throw new Error("Missing entityType or id.");
    }

    const removeOne = <T extends { id: string; deletedAt?: string | null }>(list: T[]) =>
      list.filter((x) => !(x.id === id && Boolean(x.deletedAt)));

    if (entityType === "product") draft.products = removeOne(draft.products);
    else if (entityType === "brand") draft.brands = removeOne(draft.brands);
    else if (entityType === "hero_media") draft.heroMedia = removeOne(draft.heroMedia);
    else if (entityType === "gallery") draft.gallery = removeOne(draft.gallery);
    else if (entityType === "faq") draft.faqs = removeOne(draft.faqs);
    else if (entityType === "trust_badge") draft.trustBadges = removeOne(draft.trustBadges);
    else if (entityType === "lead") draft.leads = removeOne(draft.leads);

    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "delete",
      entityType,
      entityId: id,
      summary: `Permanently deleted ${entityType} (${id}) from Recycle Bin`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });

    return {
      message: "Permanently deleted item from Recycle Bin.",
      items: listAllRecycledItems(draft),
    };
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, ...result, total: result.items.length });
}

