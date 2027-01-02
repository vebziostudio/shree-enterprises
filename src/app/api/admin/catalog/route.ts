import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import { generateProductSeo } from "@/lib/product-seo";
import { catalogPutSchema, productCreateSchema } from "@/lib/admin-validators";
import {
  buildProductFingerprint,
  moveDuplicateProductsToRecycleBin,
  purgeExpiredRecycleBinProducts,
} from "@/lib/product-dedupe";
import type { BrandRecord, CategoryRecord, ProductRecord } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "catalog:read");
  if (!auth.ok) return auth.response;

  const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";

  // Automatically permanently delete Recycle Bin products older than 30 days
  const existing = await readCmsState();
  const { purged } = purgeExpiredRecycleBinProducts(existing.products);
  if (purged.length > 0) {
    await mutateCmsState((draft) => {
      const check = purgeExpiredRecycleBinProducts(draft.products);
      if (check.purged.length > 0) {
        draft.products = check.kept;
        appendAuditLog(draft, {
          actorUserId: auth.session.userId,
          actorEmail: auth.session.email,
          action: "delete",
          entityType: "product_bulk",
          entityId: "recycle_bin_purge",
          summary: `Auto-deleted ${check.purged.length} product(s) from Recycle Bin after 30 days`,
          ipAddress: auth.ip,
          userAgent: auth.userAgent,
          outcome: "success",
        });
      }
    });
  }

  const state = await readCmsState();
  return NextResponse.json({
    categories: state.categories,
    brands: state.brands.filter((b) => (includeArchived ? true : !b.deletedAt)),
    products: state.products.filter((p) => (includeArchived ? true : !p.deletedAt)),
    archivedProducts: state.products.filter((p) => Boolean(p.deletedAt)),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "catalog:write");
  if (!auth.ok) return auth.response;

  const rawBody = (await req.json().catch(() => null)) as {
    type?: string;
    data?: unknown;
  } | null;

  const payload = rawBody?.type === "product" ? rawBody.data : rawBody;
  const parsed = productCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload." },
      { status: 400 }
    );
  }

  const p = parsed.data;
  if (!p.imageUrl || !p.imageUrl.trim()) {
    return NextResponse.json(
      { error: "Product image is required." },
      { status: 400 }
    );
  }
  const createdOutcome = await mutateCmsState((draft) => {
    // 1. Auto-purge expired (>30 days) Recycle Bin products first
    const purgeCheck = purgeExpiredRecycleBinProducts(draft.products);
    if (purgeCheck.purged.length > 0) {
      draft.products = purgeCheck.kept;
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "delete",
        entityType: "product_bulk",
        entityId: "recycle_bin_purge",
        summary: `Auto-deleted ${purgeCheck.purged.length} product(s) from Recycle Bin after 30 days`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }

    const cleanName = sanitizePlainText(p.name);
    const slug =
      (p.slug || cleanName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `product-${Date.now()}`;
    const shortDesc = sanitizePlainText(p.shortDescription);
    const cleanSpecs: Record<string, string> = {};
    if (p.specs) {
      for (const [k, v] of Object.entries(p.specs)) {
        const ck = sanitizePlainText(k);
        const cv = sanitizePlainText(v);
        if (ck && cv) cleanSpecs[ck] = cv;
      }
    }

    const cleanBrandSlug = sanitizePlainText(p.brandSlug);
    const brandObj = draft.brands.find((b) => b.slug === cleanBrandSlug);
    const catObj = draft.categories.find((c) => c.id === p.categoryId);
    const fullDesc = sanitizePlainText(p.fullDescription || shortDesc);
    const autoSeo = generateProductSeo({
      name: cleanName,
      brandName: brandObj?.name || cleanBrandSlug,
      brandSlug: cleanBrandSlug,
      categoryId: p.categoryId,
      categorySlug: catObj?.slug,
      categoryName: catObj?.name,
      shortDescription: shortDesc,
      fullDescription: fullDesc,
      specs: cleanSpecs,
      isFeatured: p.isFeatured,
    });

    const newFp = buildProductFingerprint({
      name: cleanName,
      brandSlug: cleanBrandSlug,
      categoryId: p.categoryId,
      shortDescription: shortDesc,
      fullDescription: fullDesc,
      pricingMode: p.pricingMode,
      priceInr: p.priceInr ?? null,
      specs: cleanSpecs,
    });

    const isExactDuplicate = draft.products.some(
      (existing) => !existing.deletedAt && buildProductFingerprint(existing) === newFp
    );

    const record: ProductRecord = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      slug,
      name: cleanName,
      brandSlug: cleanBrandSlug,
      categoryId: p.categoryId,
      shortDescription: shortDesc,
      fullDescription: fullDesc,
      specs: cleanSpecs,
      useCases: (p.useCases || []).map((u) => sanitizePlainText(u)).filter(Boolean),
      pricingMode: p.pricingMode,
      priceInr: p.priceInr ?? null,
      priceMaxInr: p.priceMaxInr ?? null,
      stockStatus: p.stockStatus,
      imageUrl: p.imageUrl || "/assets/media/desktop-computers.webp",
      altText: sanitizePlainText(p.altText || cleanName),
      seoTitle: p.seoTitle?.trim() ? sanitizePlainText(p.seoTitle) : autoSeo.seoTitle,
      seoDescription: p.seoDescription?.trim()
        ? sanitizePlainText(p.seoDescription)
        : autoSeo.seoDescription,
      linkedPagePaths:
        p.linkedPagePaths && p.linkedPagePaths.length > 0
          ? p.linkedPagePaths
          : autoSeo.linkedPagePaths,
      isFeatured: p.isFeatured,
      sortOrder: draft.products.length + 1,
      isActive: isExactDuplicate ? false : p.isActive,
      deletedAt: isExactDuplicate ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    };
    draft.products.push(record);
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: isExactDuplicate ? "delete" : "create",
      entityType: "product",
      entityId: record.id,
      summary: isExactDuplicate
        ? `Duplicate product "${record.name}" auto-moved to Recycle Bin (30-day retention)`
        : `Created product "${record.name}"`,
      changedFields: { name: { before: null, after: record.name } },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return { record, movedToRecycleBin: isExactDuplicate };
  });

  revalidatePublicSite();
  return NextResponse.json(
    {
      ok: true,
      product: createdOutcome.record,
      movedToRecycleBin: createdOutcome.movedToRecycleBin,
    },
    { status: 201 }
  );
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(req, "catalog:write");
  if (!auth.ok) return auth.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = catalogPutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid catalog update payload." },
      { status: 400 }
    );
  }

  const body = parsed.data;
  if (body.type === "brand" && typeof body.data.isAuthorizationVerified === "boolean") {
    const state = await readCmsState();
    const existingBrand = state.brands.find((b) => b.id === body.data.id);
    if (
      existingBrand &&
      body.data.isAuthorizationVerified !== existingBrand.isAuthorizationVerified &&
      !hasPermission(
        auth.session.role,
        "catalog:verify_brand",
        auth.session.customPermissions
      )
    ) {
      return NextResponse.json(
        { error: "Forbidden: Only Owner role may change brand authorization verification." },
        { status: 403 }
      );
    }
  }

  await mutateCmsState((draft) => {
    if (body.type === "product") {
      const idx = draft.products.findIndex((p) => p.id === body.data.id);
      if (idx === -1) throw new Error("Product not found");
      const before = draft.products[idx];
      const d = body.data;
      const next: ProductRecord = {
        ...before,
        name: d.name !== undefined ? sanitizePlainText(d.name) : before.name,
        slug: d.slug !== undefined ? sanitizePlainText(d.slug) : before.slug,
        brandSlug: d.brandSlug !== undefined ? sanitizePlainText(d.brandSlug) : before.brandSlug,
        categoryId: d.categoryId ?? before.categoryId,
        shortDescription:
          d.shortDescription !== undefined
            ? sanitizePlainText(d.shortDescription)
            : before.shortDescription,
        fullDescription:
          d.fullDescription !== undefined
            ? sanitizePlainText(d.fullDescription)
            : before.fullDescription,
        specs: d.specs ?? before.specs,
        useCases: d.useCases ?? before.useCases,
        pricingMode: d.pricingMode ?? before.pricingMode,
        priceInr: d.priceInr !== undefined ? d.priceInr : before.priceInr,
        priceMaxInr: d.priceMaxInr !== undefined ? d.priceMaxInr : before.priceMaxInr,
        stockStatus: d.stockStatus ?? before.stockStatus,
        imageUrl: d.imageUrl ?? before.imageUrl,
        altText: d.altText !== undefined ? sanitizePlainText(d.altText) : before.altText,
        seoTitle: d.seoTitle !== undefined ? sanitizePlainText(d.seoTitle) : before.seoTitle,
        seoDescription:
          d.seoDescription !== undefined
            ? sanitizePlainText(d.seoDescription)
            : before.seoDescription,
        linkedPagePaths: d.linkedPagePaths ?? before.linkedPagePaths,
        isFeatured: d.isFeatured ?? before.isFeatured,
        isActive: d.isActive ?? before.isActive,
        deletedAt: d.restore ? null : before.deletedAt,
        updatedAt: new Date().toISOString(),
      };
      draft.products[idx] = next;
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: d.restore ? "restore" : "update",
        entityType: "product",
        entityId: next.id,
        summary: `Updated product "${next.name}"`,
        changedFields: { stockStatus: { before: before.stockStatus, after: next.stockStatus } },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if (body.type === "product_bulk") {
      const { ids, action, categoryId, stockStatus } = body.data;
      let count = 0;
      for (const p of draft.products) {
        if (!ids.includes(p.id)) continue;
        if (action === "change_category" && categoryId) p.categoryId = categoryId;
        if (action === "change_stock" && stockStatus) p.stockStatus = stockStatus;
        if (action === "archive") p.isActive = false;
        if (action === "activate") p.isActive = true;
        if (action === "regenerate_seo") {
          const brandObj = draft.brands.find((b) => b.slug === p.brandSlug);
          const catObj = draft.categories.find((c) => c.id === p.categoryId);
          const seo = generateProductSeo({
            name: p.name,
            brandName: brandObj?.name || p.brandSlug,
            brandSlug: p.brandSlug,
            categoryId: p.categoryId,
            categorySlug: catObj?.slug,
            categoryName: catObj?.name,
            shortDescription: p.shortDescription,
            fullDescription: p.fullDescription,
            specs: p.specs,
            isFeatured: p.isFeatured,
          });
          p.seoTitle = seo.seoTitle;
          p.seoDescription = seo.seoDescription;
          p.linkedPagePaths = seo.linkedPagePaths;
        }
        p.updatedAt = new Date().toISOString();
        count++;
      }
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "update",
        entityType: "product_bulk",
        entityId: action,
        summary: `Bulk action ${action} applied to ${count} product(s)`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if (body.type === "product_dedupe") {
      const purgeCheck = purgeExpiredRecycleBinProducts(draft.products);
      if (purgeCheck.purged.length > 0) {
        draft.products = purgeCheck.kept;
      }
      const dedupeRes = moveDuplicateProductsToRecycleBin(draft.products);
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "delete",
        entityType: "product_bulk",
        entityId: "dedupe_recycle_bin",
        summary: `Moved ${dedupeRes.movedCount} duplicate product(s) to 30-day Recycle Bin (purged ${purgeCheck.purged.length} expired)`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if (body.type === "brand") {
      const idx = draft.brands.findIndex((b) => b.id === body.data.id);
      if (idx === -1) throw new Error("Brand not found");
      const before = draft.brands[idx];
      const incoming = body.data;
      const next: BrandRecord = {
        ...before,
        badge: incoming.badge !== undefined ? incoming.badge : before.badge,
        isAuthorizationVerified:
          incoming.isAuthorizationVerified ?? before.isAuthorizationVerified,
        certificateDocumentUrl:
          incoming.certificateDocumentUrl !== undefined
            ? incoming.certificateDocumentUrl
            : before.certificateDocumentUrl,
        tagline: incoming.tagline ? sanitizePlainText(incoming.tagline) : before.tagline,
        description: incoming.description
          ? sanitizePlainText(incoming.description)
          : before.description,
        warrantyNote: incoming.warrantyNote
          ? sanitizePlainText(incoming.warrantyNote)
          : before.warrantyNote,
        isActive: incoming.isActive ?? before.isActive,
      };
      draft.brands[idx] = next;
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "update",
        entityType: "brand",
        entityId: next.id,
        summary: `Updated brand "${next.name}"`,
        changedFields: {
          isAuthorizationVerified: {
            before: before.isAuthorizationVerified,
            after: next.isAuthorizationVerified,
          },
        },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    } else if (body.type === "category") {
      const idx = draft.categories.findIndex((c) => c.id === body.data.id);
      if (idx === -1) throw new Error("Category not found");
      const before = draft.categories[idx];
      const next: CategoryRecord = {
        ...before,
        name: body.data.name ? sanitizePlainText(body.data.name) : before.name,
        headline: body.data.headline ? sanitizePlainText(body.data.headline) : before.headline,
        summary: body.data.summary ? sanitizePlainText(body.data.summary) : before.summary,
        isActive: body.data.isActive ?? before.isActive,
      };
      draft.categories[idx] = next;
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "update",
        entityType: "category",
        entityId: body.data.id,
        summary: `Updated category "${next.name}"`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    }
  });

  revalidatePublicSite();
  const state = await readCmsState();
  return NextResponse.json({
    ok: true,
    categories: state.categories,
    brands: state.brands.filter((b) => !b.deletedAt),
    products: state.products.filter((p) => !p.deletedAt),
    archivedProducts: state.products.filter((p) => Boolean(p.deletedAt)),
  });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, "catalog:write");
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  const permanent = req.nextUrl.searchParams.get("permanent") === "true";
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const outcome = await mutateCmsState((draft) => {
    const idx = draft.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Product not found");
    const prod = draft.products[idx];

    if (permanent && prod.deletedAt) {
      draft.products.splice(idx, 1);
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "delete",
        entityType: "product",
        entityId: id,
        summary: `Permanently deleted "${prod.name}" from Recycle Bin`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
      return { permanentlyDeleted: true, archivedOnly: false };
    }

    const isLinkedToPage = Boolean(prod.linkedPagePaths && prod.linkedPagePaths.length > 0);
    prod.isActive = false;
    if (!isLinkedToPage) {
      prod.deletedAt = new Date().toISOString();
    }
    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: isLinkedToPage ? "update" : "delete",
      entityType: "product",
      entityId: id,
      summary: isLinkedToPage
        ? `Archived linked product "${prod.name}" instead of deleting`
        : `Moved product "${prod.name}" to 30-day Recycle Bin`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });
    return { archivedOnly: isLinkedToPage, permanentlyDeleted: false };
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, ...outcome });
}
