import { assertSafePublicHttpUrl } from "@/lib/product-extractor";
import { inspectMagicBytesAndValidate, MAX_IMAGE_SIZE } from "@/lib/magic-bytes";
import { processAndStorePrivateMedia, scanUploadBufferForMalware } from "@/lib/storage";

export interface ImageSearchCandidate {
  url: string;
  thumbnailUrl: string;
  title: string;
  width: number;
  height: number;
  sourceDomain: string;
}

export interface ImageSearchResponse {
  configured: boolean;
  provider: "google_cse" | "serpapi" | "none";
  message?: string;
  results: ImageSearchCandidate[];
}

const WATERMARK_DOMAINS = [
  "shutterstock.com",
  "gettyimages.com",
  "istockphoto.com",
  "dreamstime.com",
  "123rf.com",
  "alamy.com",
  "depositphotos.com",
  "vecteezy.com",
];

function isCleanDomain(rawUrl: string): { ok: boolean; domain: string } {
  try {
    const u = new URL(rawUrl);
    const domain = u.hostname.toLowerCase().replace(/^www\./, "");
    const blocked = WATERMARK_DOMAINS.some((w) => domain === w || domain.endsWith(`.${w}`));
    return { ok: !blocked, domain };
  } catch {
    return { ok: false, domain: "" };
  }
}

/**
 * Searches official image search APIs (Google Custom Search JSON API or SerpAPI).
 * Never scrapes Google Images HTML or bypasses CAPTCHAs.
 */
export async function searchHdProductImages(query: string): Promise<ImageSearchResponse> {
  const cleanQuery = query.replace(/\s+/g, " ").trim().slice(0, 140);
  if (!cleanQuery) {
    return {
      configured: true,
      provider: "none",
      message: "Enter a Product Name first to search HD images.",
      results: [],
    };
  }

  // Provider 1: Google Programmable Search JSON API (Official)
  const googleKey = (process.env.GOOGLE_CSE_API_KEY || "").trim();
  const googleCx = (process.env.GOOGLE_CSE_CX || "").trim();
  if (googleKey && googleCx) {
    const apiUrl = new URL("https://www.googleapis.com/customsearch/v1");
    apiUrl.searchParams.set("key", googleKey);
    apiUrl.searchParams.set("cx", googleCx);
    apiUrl.searchParams.set("searchType", "image");
    apiUrl.searchParams.set("imgSize", "large");
    apiUrl.searchParams.set("safe", "active");
    apiUrl.searchParams.set("num", "8");
    apiUrl.searchParams.set("q", cleanQuery);

    const res = await fetch(apiUrl.toString(), { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) {
      throw new Error(`Google Image Search API returned HTTP ${res.status}.`);
    }
    const data = (await res.json()) as {
      items?: {
        link?: string;
        title?: string;
        image?: { thumbnailLink?: string; width?: number; height?: number };
      }[];
    };

    const results: ImageSearchCandidate[] = [];
    for (const item of data.items || []) {
      if (!item.link) continue;
      const dom = isCleanDomain(item.link);
      if (!dom.ok) continue;
      const w = item.image?.width || 0;
      const h = item.image?.height || 0;
      if (w > 0 && w < 500) continue;
      results.push({
        url: item.link,
        thumbnailUrl: item.image?.thumbnailLink || item.link,
        title: (item.title || cleanQuery).slice(0, 120),
        width: w,
        height: h,
        sourceDomain: dom.domain,
      });
    }
    return { configured: true, provider: "google_cse", results };
  }

  // Provider 2: SerpAPI (Google Images structured JSON API)
  const serpKey = (process.env.SERPAPI_API_KEY || "").trim();
  if (serpKey) {
    const apiUrl = new URL("https://serpapi.com/search.json");
    apiUrl.searchParams.set("engine", "google_images");
    apiUrl.searchParams.set("api_key", serpKey);
    apiUrl.searchParams.set("q", cleanQuery);
    apiUrl.searchParams.set("safe", "active");
    apiUrl.searchParams.set("ijn", "0");

    const res = await fetch(apiUrl.toString(), { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) {
      throw new Error(`SerpAPI returned HTTP ${res.status}.`);
    }
    const data = (await res.json()) as {
      images_results?: {
        original?: string;
        thumbnail?: string;
        title?: string;
        original_width?: number;
        original_height?: number;
      }[];
    };

    const results: ImageSearchCandidate[] = [];
    for (const item of data.images_results || []) {
      if (!item.original) continue;
      const dom = isCleanDomain(item.original);
      if (!dom.ok) continue;
      const w = item.original_width || 0;
      const h = item.original_height || 0;
      if (w > 0 && w < 600) continue;
      results.push({
        url: item.original,
        thumbnailUrl: item.thumbnail || item.original,
        title: (item.title || cleanQuery).slice(0, 120),
        width: w,
        height: h,
        sourceDomain: dom.domain,
      });
      if (results.length >= 8) break;
    }
    return { configured: true, provider: "serpapi", results };
  }

  return {
    configured: false,
    provider: "none",
    message:
      "Web HD Image Search API is not configured yet. Add GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX (or SERPAPI_API_KEY) in your server .env file. Meanwhile, you can use Import from URL, Paste Image URL, or Upload from Device.",
    results: [],
  };
}

/**
 * Safely downloads an external image URL (SSRF check + magic bytes + malware hook + Sharp WebP/AVIF optimize)
 * and stores it in Shree CMS private media storage.
 */
export async function downloadAndStoreExternalImage(
  rawUrl: string,
  hintName = "product"
) {
  let currentUrl = rawUrl.trim();
  let res: Response | null = null;

  for (let hop = 0; hop <= 4; hop++) {
    const safeUrl = await assertSafePublicHttpUrl(currentUrl);
    const attempt = await fetch(safeUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ShreeEnterprisesCatalogBot/1.0; +https://www.shreeenterpriseskop.com)",
        Accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5",
      },
    });
    if (attempt.status >= 300 && attempt.status < 400) {
      const loc = attempt.headers.get("location");
      if (!loc) throw new Error("Image URL redirected to an invalid location.");
      currentUrl = new URL(loc, safeUrl).toString();
      continue;
    }
    res = attempt;
    break;
  }

  if (!res || !res.ok) {
    throw new Error(`Could not download image (HTTP ${res?.status || "error"}).`);
  }

  const contentLength = Number(res.headers.get("content-length") || "0");
  if (contentLength > MAX_IMAGE_SIZE) {
    throw new Error("Remote image exceeds the 5 MB size limit.");
  }

  const arrBuf = await res.arrayBuffer();
  if (arrBuf.byteLength > MAX_IMAGE_SIZE) {
    throw new Error("Remote image exceeds the 5 MB size limit.");
  }

  const buffer = Buffer.from(arrBuf);
  const magic = await inspectMagicBytesAndValidate(buffer, false);
  if (!magic.ok || magic.kind !== "image") {
    throw new Error(
      magic.ok ? "URL did not point to a valid raster image." : magic.error
    );
  }

  const scanRes = await scanUploadBufferForMalware(buffer, `${hintName}.img`);
  if (!scanRes.clean) {
    throw new Error(scanRes.reason || "Downloaded image failed security scan.");
  }

  const safeFileName = `${hintName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "product"}.webp`;
  return processAndStorePrivateMedia({
    buffer,
    filename: safeFileName,
    mimeType: magic.mime,
    kind: "image",
  });
}

