import type { HeroMediaItem, TrustBadgeItem } from "./types";

export function getServerNowMs(): number {
  return Date.now();
}

export function getValidTrustBadges(
  badges: TrustBadgeItem[],
  referenceMs: number = Date.now()
): TrustBadgeItem[] {
  return badges
    .filter(
      (b) =>
        !b.deletedAt &&
        b.isVerified &&
        (!b.validUntil ||
          Number.isNaN(Date.parse(b.validUntil)) ||
          Date.parse(b.validUntil) >= referenceMs)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Resolves which hero background items should display right now:
 * 1. Filters to published, active, non-deleted items.
 * 2. Checks seasonal items (seasonTag !== "Default") whose startDate/endDate window
 *    includes `referenceDate`.
 * 3. If one or more seasonal items are active right now, returns those sorted by `sortOrder`.
 * 4. Otherwise automatically falls back to active "Default" items whose optional dates allow now.
 */
export function resolveActiveHeroMedia(
  items: HeroMediaItem[],
  referenceDate: Date = new Date()
): { activeSeason: string; items: HeroMediaItem[] } {
  const nowMs = referenceDate.getTime();

  const publishedActive = items
    .filter((item) => !item.deletedAt && item.isActive && item.status === "published")
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const withinDateWindow = (item: HeroMediaItem): boolean => {
    if (item.startDate) {
      const startMs = Date.parse(item.startDate);
      if (!Number.isNaN(startMs) && nowMs < startMs) return false;
    }
    if (item.endDate) {
      const normalizedEnd = /^\d{4}-\d{2}-\d{2}$/.test(item.endDate.trim())
        ? `${item.endDate.trim()}T23:59:59.999Z`
        : item.endDate;
      const endMs = Date.parse(normalizedEnd);
      if (!Number.isNaN(endMs) && nowMs > endMs) return false;
    }
    return true;
  };

  const activeSeasonal = publishedActive.filter(
    (item) => item.seasonTag !== "Default" && withinDateWindow(item)
  );

  if (activeSeasonal.length > 0) {
    return {
      activeSeason: activeSeasonal[0].seasonTag,
      items: activeSeasonal,
    };
  }

  const defaults = publishedActive.filter(
    (item) => item.seasonTag === "Default" && withinDateWindow(item)
  );

  return {
    activeSeason: "Default",
    items: defaults.length > 0 ? defaults : publishedActive.slice(0, 1),
  };
}

