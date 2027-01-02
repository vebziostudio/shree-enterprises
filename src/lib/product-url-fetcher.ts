import {
  assertSafePublicHttpUrl,
  buildDefaultAltText,
  buildShortDescription,
  inferCategoryId,
  matchBrandSlug,
  parsePriceInr,
  type ExtractedProductDraft,
} from "@/lib/product-extractor";
import { sanitizePlainText } from "@/lib/sanitize";
import type { BrandRecord } from "@/lib/types";

const MAX_HTML_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_REDIRECTS = 5;
const FETCH_TIMEOUT_MS = 10_000;

async function safeFetchWithRedirects(rawUrl: string, accept: string): Promise<Response> {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicHttpUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(safeUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; ShreeEnterprisesCatalogBot/1.0; +https://www.shreeenterpriseskop.com)",
          Accept: accept,
          "Accept-Language": "en-IN,en;q=0.9",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) throw new Error("Website returned an invalid redirect.");
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }
      return res;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Too many redirects while fetching product page.");
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function extractMetaContent(html: string, attrName: string, attrVal: string): string {
  const escaped = attrVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(
    `<meta[^>]+${attrName}\\s*=\\s*["']${escaped}["'][^>]+content\\s*=\\s*["']([^"']+)["']`,
    "i"
  );
  const re2 = new RegExp(
    `<meta[^>]+content\\s*=\\s*["']([^"']+)["'][^>]+${attrName}\\s*=\\s*["']${escaped}["']`,
    "i"
  );
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtmlEntities(m[1]) : "";
}

function resolveCandidateUrl(raw: string, base: URL): string | null {
  try {
    const u = new URL(raw.trim(), base);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (/\.svg(\?|$)|data:|favicon|sprite|logo|icon|badge|pixel|blank\.gif/i.test(u.pathname + u.search)) {
      return null;
    }
    return u.toString();
  } catch {
    return null;
  }
}

interface JsonLdProduct {
  name?: string;
  description?: string;
  brand?: string | { name?: string };
  image?: string | string[] | { url?: string }[];
  offers?:
    | { price?: string | number; availability?: string }
    | { price?: string | number; availability?: string }[];
  additionalProperty?: { name?: string; value?: string }[];
}

function findJsonLdProduct(node: unknown): JsonLdProduct | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJsonLdProduct(item);
      if (found) return found;
    }
    return null;
  }
  const rec = node as Record<string, unknown>;
  const typeVal = rec["@type"];
  const isProduct =
    typeVal === "Product" ||
    (Array.isArray(typeVal) && typeVal.includes("Product"));
  if (isProduct) return rec as unknown as JsonLdProduct;

  if (Array.isArray(rec["@graph"])) {
    return findJsonLdProduct(rec["@graph"]);
  }
  return null;
}

export async function fetchAndExtractProductFromUrl(
  rawUrl: string,
  brands: Pick<BrandRecord, "slug" | "name">[]
): Promise<{
  ok: true;
  draft: ExtractedProductDraft;
  sourceUrl: string;
}> {
  const baseUrl = await assertSafePublicHttpUrl(rawUrl);
  const res = await safeFetchWithRedirects(
    baseUrl.toString(),
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
  );

  if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 503) {
    throw new Error(
      "This website blocks automated fetching. Copy the product text and use the Paste Description tab instead."
    );
  }
  if (!res.ok) {
    throw new Error(`Could not load product page (HTTP ${res.status}).`);
  }

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new Error("The URL did not return a standard HTML product page.");
  }

  const arrayBuf = await res.arrayBuffer();
  if (arrayBuf.byteLength > MAX_HTML_BYTES) {
    throw new Error("Product page is too large to parse safely (max 4 MB).");
  }
  const html = new TextDecoder("utf-8", { fatal: false }).decode(arrayBuf);

  // Detect common anti-bot / CAPTCHA challenge pages
  if (
    /captcha|verify you are human|robot check|access denied|cloudflare ray id/i.test(
      html.slice(0, 6000)
    ) &&
    html.length < 40_000
  ) {
    throw new Error(
      "This website requires human verification (anti-bot protection). Please copy the product description and use the Paste Description tab."
    );
  }

  const warnings: string[] = [];
  let ldProduct: JsonLdProduct | null = null;
  const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1].trim());
      const found = findJsonLdProduct(parsed);
      if (found) {
        ldProduct = found;
        break;
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  const ogTitle = extractMetaContent(html, "property", "og:title");
  const twitterTitle = extractMetaContent(html, "name", "twitter:title");
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "";
  const h1Tag = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "";

  let name = sanitizePlainText(
    decodeHtmlEntities(
      ldProduct?.name || ogTitle || stripTags(h1Tag) || twitterTitle || stripTags(titleTag)
    )
  );
  // Trim noisy storefront suffixes like " | Dell India" or " - Buy Online"
  name = name.replace(/\s*[|\-–]\s*(?:buy online|amazon\.in|flipkart|india|official site).*$/i, "").trim();
  if (!name) {
    name = baseUrl.hostname.replace(/^www\./, "");
    warnings.push("Could not detect exact product title — please verify.");
  }

  const ogDesc = extractMetaContent(html, "property", "og:description");
  const metaDesc = extractMetaContent(html, "name", "description");
  const rawDesc = sanitizePlainText(
    decodeHtmlEntities(
      (typeof ldProduct?.description === "string" ? ldProduct.description : "") ||
        ogDesc ||
        metaDesc ||
        ""
    )
  );

  // Extract technical specifications
  const specs: Record<string, string> = {};
  if (Array.isArray(ldProduct?.additionalProperty)) {
    for (const prop of ldProduct.additionalProperty) {
      const k = sanitizePlainText(String(prop?.name || ""));
      const v = sanitizePlainText(String(prop?.value || ""));
      if (k && v && k.length <= 60 && v.length <= 220 && Object.keys(specs).length < 18) {
        specs[k] = v;
      }
    }
  }

  // Fallback: extract simple <tr><th>Key</th><td>Value</td></tr> rows
  if (Object.keys(specs).length < 4) {
    const trRegex = /<tr[^>]*>\s*<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi;
    let trMatch: RegExpExecArray | null;
    while ((trMatch = trRegex.exec(html)) !== null && Object.keys(specs).length < 15) {
      const k = sanitizePlainText(stripTags(trMatch[1]));
      const v = sanitizePlainText(stripTags(trMatch[2]));
      if (
        k &&
        v &&
        k.length >= 2 &&
        k.length <= 45 &&
        v.length >= 1 &&
        v.length <= 180 &&
        !specs[k] &&
        !/^(feature|specification|parameter|description)$/i.test(k)
      ) {
        specs[k] = v;
      }
    }
  }

  // Extract candidate HD images
  const candidateSet = new Set<string>();
  const addImg = (raw?: string | null) => {
    if (!raw) return;
    const resolved = resolveCandidateUrl(raw, baseUrl);
    if (resolved) candidateSet.add(resolved);
  };

  if (ldProduct?.image) {
    const imgs = Array.isArray(ldProduct.image) ? ldProduct.image : [ldProduct.image];
    for (const img of imgs) {
      if (typeof img === "string") addImg(img);
      else if (img && typeof img === "object" && "url" in img) addImg(img.url);
    }
  }
  addImg(extractMetaContent(html, "property", "og:image"));
  addImg(extractMetaContent(html, "name", "twitter:image"));

  // Additional large image URLs from <img> tags
  const imgTagRegex = /<img[^>]+(?:data-src|src)=["']([^"']+)["'][^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgTagRegex.exec(html)) !== null && candidateSet.size < 10) {
    const src = imgMatch[1];
    if (/\.(?:jpg|jpeg|png|webp|avif)(?:\?|$)/i.test(src)) {
      addImg(src);
    }
  }

  const imageCandidates = Array.from(candidateSet).slice(0, 8);
  const ldBrand =
    typeof ldProduct?.brand === "string"
      ? ldProduct.brand
      : ldProduct?.brand?.name || "";

  const offerObj = Array.isArray(ldProduct?.offers)
    ? ldProduct.offers[0]
    : ldProduct?.offers;
  const priceInr = parsePriceInr(offerObj?.price ?? null);
  const availability = String(offerObj?.availability || "").toLowerCase();
  const stockStatus = availability.includes("outofstock")
    ? "out_of_stock"
    : availability.includes("limited")
      ? "limited"
      : "in_stock";

  const brandSlug = matchBrandSlug(`${ldBrand} ${name} ${baseUrl.hostname}`, brands);
  const brandObj = brands.find((b) => b.slug === brandSlug);
  const categoryId = inferCategoryId(`${name} ${rawDesc} ${Object.values(specs).join(" ")}`);
  const shortDescription = buildShortDescription(name, rawDesc, specs);

  if (imageCandidates.length === 0) {
    warnings.push("No product images found on that page — use Find HD Image or upload manually.");
  }

  return {
    ok: true,
    sourceUrl: baseUrl.toString(),
    draft: {
      name: name.slice(0, 140),
      brandSlug,
      categoryId,
      shortDescription,
      fullDescription: (rawDesc || shortDescription).slice(0, 2800),
      specs,
      pricingMode: priceInr ? "fixed" : "call_for_price",
      priceInr,
      stockStatus,
      imageUrl: imageCandidates[0] || "",
      imageCandidates,
      altText: buildDefaultAltText(name, brandObj?.name),
      isFeatured: false,
      warnings,
    },
  };
}

