/**
 * Pure brand filtering logic and XSS-safe DOM rendering for the 12 partner brands.
 */

import { PARTNER_BRANDS } from "../data/catalog.js";

/**
 * Filters partner brands by category and search keyword.
 * @param {readonly typeof PARTNER_BRANDS[number][]} brands
 * @param {{ category?: string, query?: string }} criteria
 */
export function filterBrands(brands, criteria = {}) {
  const category = (criteria.category || "all").trim().toLowerCase();
  const query = (criteria.query || "").trim().toLowerCase();

  return brands.filter((brand) => {
    const matchesCategory = category === "all" || brand.categories.includes(category);
    if (!matchesCategory) return false;

    if (!query) return true;
    const haystack = [
      brand.name,
      brand.tagline,
      brand.badge || "",
      ...(brand.keywords || []),
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });
}

/**
 * Renders filtered brand cards cleanly via DOM methods (no innerHTML).
 * @param {object} opts
 * @param {HTMLElement} opts.gridEl
 * @param {HTMLElement} opts.emptyEl
 * @param {HTMLElement} opts.countEl
 * @param {string} opts.category
 * @param {string} opts.query
 * @param {(brandName: string) => void} opts.onInquireBrand
 */
export function renderBrandsDirectory({
  gridEl,
  emptyEl,
  countEl,
  category,
  query,
  onInquireBrand,
}) {
  const matches = filterBrands(PARTNER_BRANDS, { category, query });
  gridEl.replaceChildren();

  countEl.textContent =
    matches.length === PARTNER_BRANDS.length
      ? `Showing all ${matches.length} partner brands`
      : `Showing ${matches.length} of ${PARTNER_BRANDS.length} partner brands`;

  if (matches.length === 0) {
    emptyEl.hidden = false;
    return matches;
  }

  emptyEl.hidden = true;
  const fragment = document.createDocumentFragment();

  for (const brand of matches) {
    const card = document.createElement("article");
    card.className = "brand-card";
    card.dataset.brandId = brand.id;

    const logoWrap = document.createElement("div");
    logoWrap.className = "brand-card__logo-wrap";

    const logoImg = document.createElement("img");
    logoImg.src = `./assets/brands/${brand.id}.svg`;
    logoImg.alt = brand.badge ? `${brand.name} (${brand.badge}) logo` : `${brand.name} logo`;
    logoImg.width = 140;
    logoImg.height = 44;
    logoImg.loading = "lazy";
    logoWrap.appendChild(logoImg);

    const header = document.createElement("div");
    header.className = "brand-card__header";

    const title = document.createElement("h3");
    title.className = "brand-card__name";
    title.textContent = brand.name;
    header.appendChild(title);

    if (brand.badge) {
      const badge = document.createElement("span");
      badge.className = "brand-card__badge";
      badge.textContent = brand.badge;
      header.appendChild(badge);
    }

    const tagline = document.createElement("p");
    tagline.className = "brand-card__tagline";
    tagline.textContent = brand.tagline;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn--outline btn--sm brand-card__action";
    btn.textContent = `Inquire about ${brand.name}`;
    btn.addEventListener("click", () => onInquireBrand(brand.name));

    card.append(logoWrap, header, tagline, btn);
    fragment.appendChild(card);
  }

  gridEl.appendChild(fragment);
  return matches;
}

