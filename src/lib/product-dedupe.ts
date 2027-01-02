import type { CmsDatabaseState, ProductRecord } from "@/lib/types";

export const RECYCLE_BIN_RETENTION_DAYS = 30;
export const RECYCLE_BIN_RETENTION_MS =
  RECYCLE_BIN_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function norm(val: string | undefined | null): string {
  return (val || "").replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Computes a normalized fingerprint representing a product's complete information
 * (name, brand, category, short description, pricing, and sorted technical specs).
 */
export function buildProductFingerprint(
  p: Pick<
    ProductRecord,
    | "name"
    | "brandSlug"
    | "categoryId"
    | "shortDescription"
    | "fullDescription"
    | "pricingMode"
    | "priceInr"
    | "specs"
  >
): string {
  const sortedSpecs = Object.entries(p.specs || {})
    .map(([k, v]) => [norm(k), norm(v)] as const)
    .filter(([k, v]) => k && v)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join(";");

  return [
    norm(p.name),
    norm(p.brandSlug),
    norm(p.categoryId),
    norm(p.shortDescription),
    norm(p.fullDescription),
    norm(p.pricingMode),
    p.priceInr ?? "",
    sortedSpecs,
  ].join("||");
}

/**
 * Returns how many full days remain before a recycled product is permanently purged.
 */
export function daysLeftInRecycleBin(
  deletedAt: string | null | undefined,
  nowMs = Date.now()
): number {
  if (!deletedAt) return RECYCLE_BIN_RETENTION_DAYS;
  const deletedMs = Date.parse(deletedAt);
  if (!Number.isFinite(deletedMs)) return RECYCLE_BIN_RETENTION_DAYS;
  const expiresMs = deletedMs + RECYCLE_BIN_RETENTION_MS;
  const remainingMs = expiresMs - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
}

/**
 * Permanently removes products from the array whose deletedAt is older than 30 days.
 */
export function purgeExpiredRecycleBinProducts(
  products: ProductRecord[],
  nowMs = Date.now()
): { kept: ProductRecord[]; purged: ProductRecord[] } {
  const kept: ProductRecord[] = [];
  const purged: ProductRecord[] = [];

  for (const p of products) {
    if (!p.deletedAt) {
      kept.push(p);
      continue;
    }
    const deletedMs = Date.parse(p.deletedAt);
    if (Number.isFinite(deletedMs) && nowMs - deletedMs >= RECYCLE_BIN_RETENTION_MS) {
      purged.push(p);
    } else {
      kept.push(p);
    }
  }

  return { kept, purged };
}

/**
 * Scans active products and automatically moves exact complete-information duplicates
 * to the 30-day Recycle Bin (keeping the first original copy active).
 */
export function moveDuplicateProductsToRecycleBin(
  products: ProductRecord[],
  nowIso = new Date().toISOString()
): { movedCount: number; movedIds: string[]; movedNames: string[] } {
  const seenFingerprints = new Set<string>();
  const movedIds: string[] = [];
  const movedNames: string[] = [];

  for (const p of products) {
    if (p.deletedAt) continue;
    const fp = buildProductFingerprint(p);
    if (seenFingerprints.has(fp)) {
      p.isActive = false;
      p.deletedAt = nowIso;
      p.updatedAt = nowIso;
      movedIds.push(p.id);
      movedNames.push(p.name);
    } else {
      seenFingerprints.add(fp);
    }
  }

  return { movedCount: movedIds.length, movedIds, movedNames };
}

export type RecycleEntityType =
  | "product"
  | "brand"
  | "hero_media"
  | "gallery"
  | "faq"
  | "trust_badge"
  | "lead";

export interface RecycledItemSummary {
  id: string;
  entityType: RecycleEntityType;
  label: string;
  title: string;
  subtitle: string;
  deletedAt: string;
  daysLeft: number;
}

/**
 * Lists all soft-deleted items currently stored in the 30-day Recycle Bin across the entire CMS.
 */
export function listAllRecycledItems(
  state: CmsDatabaseState,
  nowMs = Date.now()
): RecycledItemSummary[] {
  const items: RecycledItemSummary[] = [];

  for (const p of state.products || []) {
    if (!p.deletedAt) continue;
    items.push({
      id: p.id,
      entityType: "product",
      label: "Product",
      title: p.name,
      subtitle: `${p.brandSlug.toUpperCase()} · ${p.categoryId}`,
      deletedAt: p.deletedAt,
      daysLeft: daysLeftInRecycleBin(p.deletedAt, nowMs),
    });
  }
  for (const b of state.brands || []) {
    if (!b.deletedAt) continue;
    items.push({
      id: b.id,
      entityType: "brand",
      label: "Brand",
      title: b.name,
      subtitle: b.tagline || b.slug,
      deletedAt: b.deletedAt,
      daysLeft: daysLeftInRecycleBin(b.deletedAt, nowMs),
    });
  }
  for (const h of state.heroMedia || []) {
    if (!h.deletedAt) continue;
    items.push({
      id: h.id,
      entityType: "hero_media",
      label: "Hero Media",
      title: h.title,
      subtitle: `${h.mediaType} · ${h.seasonTag}`,
      deletedAt: h.deletedAt,
      daysLeft: daysLeftInRecycleBin(h.deletedAt, nowMs),
    });
  }
  for (const g of state.gallery || []) {
    if (!g.deletedAt) continue;
    items.push({
      id: g.id,
      entityType: "gallery",
      label: "Gallery",
      title: g.title,
      subtitle: g.category,
      deletedAt: g.deletedAt,
      daysLeft: daysLeftInRecycleBin(g.deletedAt, nowMs),
    });
  }
  for (const f of state.faqs || []) {
    if (!f.deletedAt) continue;
    items.push({
      id: f.id,
      entityType: "faq",
      label: "FAQ",
      title: f.question,
      subtitle: f.pageScope,
      deletedAt: f.deletedAt,
      daysLeft: daysLeftInRecycleBin(f.deletedAt, nowMs),
    });
  }
  for (const tb of state.trustBadges || []) {
    if (!tb.deletedAt) continue;
    items.push({
      id: tb.id,
      entityType: "trust_badge",
      label: "Trust Badge",
      title: tb.label,
      subtitle: tb.issuer || tb.slug,
      deletedAt: tb.deletedAt,
      daysLeft: daysLeftInRecycleBin(tb.deletedAt, nowMs),
    });
  }
  for (const l of state.leads || []) {
    if (!l.deletedAt) continue;
    items.push({
      id: l.id,
      entityType: "lead",
      label: "Inquiry",
      title: l.phoneMasked || l.emailMasked || "Customer Inquiry",
      subtitle: `${l.source} · ${l.status}`,
      deletedAt: l.deletedAt,
      daysLeft: daysLeftInRecycleBin(l.deletedAt, nowMs),
    });
  }

  return items.sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));
}

function purgeExpiredList<T extends { deletedAt?: string | null }>(
  list: T[],
  nowMs: number
): { kept: T[]; purgedCount: number } {
  const kept: T[] = [];
  let purgedCount = 0;
  for (const item of list) {
    if (!item.deletedAt) {
      kept.push(item);
      continue;
    }
    const dMs = Date.parse(item.deletedAt);
    if (Number.isFinite(dMs) && nowMs - dMs >= RECYCLE_BIN_RETENTION_MS) {
      purgedCount++;
    } else {
      kept.push(item);
    }
  }
  return { kept, purgedCount };
}

/**
 * Permanently removes expired Recycle Bin items older than 30 days across all CMS collections.
 */
export function purgeAllExpiredRecycleBinItems(
  draft: CmsDatabaseState,
  nowMs = Date.now()
): { purgedCount: number } {
  const p = purgeExpiredList(draft.products || [], nowMs);
  draft.products = p.kept;
  const b = purgeExpiredList(draft.brands || [], nowMs);
  draft.brands = b.kept;
  const h = purgeExpiredList(draft.heroMedia || [], nowMs);
  draft.heroMedia = h.kept;
  const g = purgeExpiredList(draft.gallery || [], nowMs);
  draft.gallery = g.kept;
  const f = purgeExpiredList(draft.faqs || [], nowMs);
  draft.faqs = f.kept;
  const tb = purgeExpiredList(draft.trustBadges || [], nowMs);
  draft.trustBadges = tb.kept;
  const l = purgeExpiredList(draft.leads || [], nowMs);
  draft.leads = l.kept;

  return {
    purgedCount:
      p.purgedCount +
      b.purgedCount +
      h.purgedCount +
      g.purgedCount +
      f.purgedCount +
      tb.purgedCount +
      l.purgedCount,
  };
}

/**
 * Scans active items across Products, Gallery, FAQs, Trust Badges, and Hero Media
 * and moves exact complete-information duplicates to the 30-day Recycle Bin.
 */
export function dedupeAllCmsCollections(
  draft: CmsDatabaseState,
  nowIso = new Date().toISOString()
): { totalMoved: number; byType: Record<string, number> } {
  const prodRes = moveDuplicateProductsToRecycleBin(draft.products || [], nowIso);
  let galleryMoved = 0;
  let faqMoved = 0;
  let badgeMoved = 0;
  let heroMoved = 0;

  const seenGallery = new Set<string>();
  for (const g of draft.gallery || []) {
    if (g.deletedAt) continue;
    const fp = `${norm(g.title)}||${norm(g.caption)}||${norm(g.category)}||${norm(g.imageUrl)}`;
    if (seenGallery.has(fp)) {
      g.isActive = false;
      g.deletedAt = nowIso;
      galleryMoved++;
    } else {
      seenGallery.add(fp);
    }
  }

  const seenFaqs = new Set<string>();
  for (const f of draft.faqs || []) {
    if (f.deletedAt) continue;
    const fp = `${norm(f.question)}||${norm(f.answer)}||${norm(f.pageScope)}`;
    if (seenFaqs.has(fp)) {
      f.isActive = false;
      f.deletedAt = nowIso;
      f.updatedAt = nowIso;
      faqMoved++;
    } else {
      seenFaqs.add(fp);
    }
  }

  const seenBadges = new Set<string>();
  for (const tb of draft.trustBadges || []) {
    if (tb.deletedAt) continue;
    const fp = `${norm(tb.label)}||${norm(tb.issuer)}||${norm(tb.brandSlug)}`;
    if (seenBadges.has(fp)) {
      tb.deletedAt = nowIso;
      tb.updatedAt = nowIso;
      badgeMoved++;
    } else {
      seenBadges.add(fp);
    }
  }

  const seenHero = new Set<string>();
  for (const h of draft.heroMedia || []) {
    if (h.deletedAt) continue;
    const fp = `${norm(h.title)}||${norm(h.mediaType)}||${norm(h.desktopUrl)}||${norm(h.seasonTag)}`;
    if (seenHero.has(fp)) {
      h.isActive = false;
      h.deletedAt = nowIso;
      h.updatedAt = nowIso;
      heroMoved++;
    } else {
      seenHero.add(fp);
    }
  }

  return {
    totalMoved: prodRes.movedCount + galleryMoved + faqMoved + badgeMoved + heroMoved,
    byType: {
      products: prodRes.movedCount,
      gallery: galleryMoved,
      faqs: faqMoved,
      trustBadges: badgeMoved,
      heroMedia: heroMoved,
    },
  };
}

