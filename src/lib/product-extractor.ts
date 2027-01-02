import dns from "node:dns/promises";
import net from "node:net";
import type { BrandRecord, PricingMode, ShortCategoryId, StockStatus } from "@/lib/types";

export interface ExtractedProductDraft {
  name: string;
  brandSlug: string;
  categoryId: ShortCategoryId;
  shortDescription: string;
  fullDescription: string;
  specs: Record<string, string>;
  pricingMode: PricingMode;
  priceInr: number | null;
  stockStatus: StockStatus;
  imageUrl: string;
  imageCandidates?: string[];
  altText: string;
  isFeatured: boolean;
  warnings: string[];
}

const BRAND_ALIAS_MAP: Record<string, string[]> = {
  dell: ["dell", "inspiron", "latitude", "vostro", "optiplex", "xps", "alienware"],
  hp: ["hp", "hewlett", "pavilion", "elitebook", "probook", "envy", "victus", "omen", "laserjet"],
  lenovo: ["lenovo", "thinkpad", "ideapad", "thinkcentre", "yoga", "legion", "loq"],
  acer: ["acer", "aspire", "nitro", "swift", "travelmate", "extensa"],
  intel: ["intel", "core i3", "core i5", "core i7", "core i9", "core ultra", "pentium", "celeron", "xeon"],
  kingston: ["kingston", "fury", "nv2", "nv3", "kc3000"],
  seagate: ["seagate", "barracuda", "ironwolf", "skyhawk", "one touch"],
  benq: ["benq", "zowie", "mobiuz", "gw2480", "gw2780"],
  logitech: ["logitech", "logi", "mx master", "mk270", "mk235", "g102"],
  apc: ["apc", "schneider", "back-ups", "smart-ups"],
  "d-link": ["d-link", "dlink", "d link", "dir-", "dgs-", "des-"],
  "tp-link": ["tp-link", "tplink", "tp link", "archer", "deco", "tl-sg", "tl-wr"],
  cisco: ["cisco", "catalyst", "meraki", "cbs"],
  microsoft: ["microsoft", "windows 11", "windows 10", "windows", "office 365", "microsoft 365", "ms office", "office home"],
  avg: ["avg", "antivirus", "internet security", "tuneup"],
};

const CATEGORY_KEYWORDS: Record<ShortCategoryId, string[]> = {
  software: [
    "windows",
    "office",
    "microsoft 365",
    "license",
    "licence",
    "antivirus",
    "avg",
    "quick heal",
    "kaspersky",
    "subscription",
    "activation key",
    "product key",
    "software",
    "tally",
  ],
  networking: [
    "router",
    "switch",
    "wifi",
    "wi-fi",
    "lan",
    "gigabit",
    "poe",
    "access point",
    "mesh",
    "ethernet",
    "cat6",
    "d-link",
    "tp-link",
    "cisco",
    "modem",
    "firewall",
    "wireless",
  ],
  hardware: [
    "processor",
    "cpu",
    "ram",
    "ddr4",
    "ddr5",
    "ssd",
    "nvme",
    "hdd",
    "hard disk",
    "hard drive",
    "motherboard",
    "monitor",
    "keyboard",
    "mouse",
    "webcam",
    "speaker",
    "ups",
    "power supply",
    "smps",
    "cabinet",
    "graphics card",
    "gpu",
    "pendrive",
    "pen drive",
    "printer",
    "toner",
    "adapter",
    "cable",
    "dock",
  ],
  computers: [
    "laptop",
    "notebook",
    "desktop",
    "pc",
    "all-in-one",
    "aio",
    "workstation",
    "ultrabook",
    "chromebook",
    "mini pc",
    "server",
  ],
};

export function matchBrandSlug(
  text: string,
  brands: Pick<BrandRecord, "slug" | "name">[],
  fallbackSlug?: string
): string {
  const hay = ` ${text.toLowerCase().replace(/[_]/g, " ")} `;

  // 1. Exact brand name/slug match
  for (const b of brands) {
    const slugLow = b.slug.toLowerCase();
    const nameLow = b.name.toLowerCase();
    if (
      hay.includes(` ${slugLow} `) ||
      hay.includes(` ${nameLow} `) ||
      (slugLow.length >= 4 && hay.includes(slugLow)) ||
      (nameLow.length >= 4 && hay.includes(nameLow))
    ) {
      return b.slug;
    }
  }

  // 2. Alias / product line match
  for (const b of brands) {
    const aliases = BRAND_ALIAS_MAP[b.slug.toLowerCase()] || [];
    for (const alias of aliases) {
      if (hay.includes(alias)) return b.slug;
    }
  }

  return fallbackSlug || brands[0]?.slug || "dell";
}

export function inferCategoryId(
  text: string,
  explicitCategory?: string
): ShortCategoryId {
  const exp = (explicitCategory || "").toLowerCase().trim();
  if (exp === "computers" || exp.includes("laptop") || exp.includes("desktop")) return "computers";
  if (exp === "hardware" || exp.includes("peripheral") || exp.includes("component")) return "hardware";
  if (exp === "networking" || exp.includes("wifi") || exp.includes("wi-fi") || exp.includes("lan")) return "networking";
  if (exp === "software" || exp.includes("license") || exp.includes("licence")) return "software";

  const hay = text.toLowerCase();
  const scores: Record<ShortCategoryId, number> = {
    computers: 0,
    hardware: 0,
    networking: 0,
    software: 0,
  };

  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS) as [
    ShortCategoryId,
    string[],
  ][]) {
    for (const w of words) {
      if (hay.includes(w)) scores[cat] += 1;
    }
  }

  // Prefer computers when a laptop/desktop mentions RAM/SSD/Processor
  if (/\b(laptop|notebook|desktop pc|all-in-one|workstation|mini pc)\b/i.test(hay)) {
    scores.computers += 4;
  }

  let best: ShortCategoryId = "computers";
  let maxScore = 0;
  for (const [cat, score] of Object.entries(scores) as [ShortCategoryId, number][]) {
    if (score > maxScore) {
      maxScore = score;
      best = cat;
    }
  }
  return best;
}

export function parseStockStatus(raw?: string): StockStatus {
  const s = (raw || "").toLowerCase().trim();
  if (s.includes("out") || s.includes("unavailable") || s.includes("sold")) return "out_of_stock";
  if (s.includes("limit") || s.includes("low") || s.includes("few")) return "limited";
  if (s.includes("order") || s.includes("call") || s.includes("check") || s.includes("pre")) return "on_order";
  return "in_stock";
}

export function parsePriceInr(raw?: string | number | null): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw.replace(/,/g, "");
  const match = cleaned.match(/(?:rs\.?|inr|₹)?\s*(\d{3,8})(?:\.\d{1,2})?/i);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0 || num > 50_000_000) return null;
  return Math.round(num);
}

export function buildShortDescription(
  name: string,
  rawDesc: string,
  specs: Record<string, string>
): string {
  const clean = rawDesc.replace(/\s+/g, " ").trim();
  if (clean.length >= 12) {
    if (clean.length <= 200) return clean;
    const cut = clean.slice(0, 197);
    const lastSpace = cut.lastIndexOf(" ");
    return `${(lastSpace > 100 ? cut.slice(0, lastSpace) : cut).replace(/[,.;:–-]+$/, "")}...`;
  }
  const specSummary = Object.entries(specs)
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");
  if (specSummary) return `${name} — ${specSummary}`.slice(0, 220);
  return `${name} available with GST billing & official warranty at Shree Enterprises, Kolhapur.`;
}

export function buildDefaultAltText(name: string, brandName?: string): string {
  const clean = name.replace(/\s+/g, " ").trim();
  const hasBrand =
    brandName && clean.toLowerCase().includes(brandName.toLowerCase());
  const base = hasBrand || !brandName ? clean : `${brandName} ${clean}`;
  return `${base} — Shree Enterprises Kolhapur`.slice(0, 220);
}

const KNOWN_SPEC_LABELS = [
  "processor",
  "cpu",
  "ram",
  "memory",
  "storage",
  "ssd",
  "hdd",
  "display",
  "screen",
  "graphics",
  "gpu",
  "os",
  "operating system",
  "battery",
  "weight",
  "warranty",
  "ports",
  "connectivity",
  "wifi",
  "wi-fi",
  "bluetooth",
  "color",
  "colour",
  "dimensions",
  "resolution",
  "refresh rate",
  "panel",
  "speed",
  "capacity",
  "interface",
  "form factor",
  "power",
  "socket",
  "cache",
  "cores",
  "threads",
  "model",
  "sku",
  "part number",
  "license",
  "edition",
  "users",
  "validity",
  "keyboard",
  "camera",
  "audio",
  "speakers",
  "charger",
  "adapter",
  "chipset",
];

function normalizeSpecKey(raw: string): string {
  const key = raw.replace(/^[•*\-–\d.)\s]+/, "").replace(/[:–-]+$/, "").trim();
  if (!key) return "";
  return key
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .slice(0, 60);
}

/**
 * Rule-based parser for WhatsApp messages, supplier brochures, and pasted spec sheets.
 * Instant, free, and runs with zero external API keys.
 */
export function parseProductDescriptionText(
  rawText: string,
  brands: Pick<BrandRecord, "slug" | "name">[]
): ExtractedProductDraft {
  const text = rawText.replace(/\r\n/g, "\n").trim();
  const warnings: string[] = [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let name = "";
  let explicitBrand = "";
  let explicitCategory = "";
  let explicitStock = "";
  let priceInr: number | null = null;
  let imageUrl = "";
  const specs: Record<string, string> = {};
  const descLines: string[] = [];

  for (const line of lines) {
    // Check image URL in text
    if (!imageUrl) {
      const imgMatch = line.match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp|avif)(?:\?\S*)?/i);
      if (imgMatch) {
        imageUrl = imgMatch[0];
        continue;
      }
    }

    // Match "Key: Value" or "Key - Value" or "Key | Value"
    const kvMatch = line.match(/^[•*\-–\s]*([A-Za-z][A-Za-z0-9 /&()-]{1,36})\s*[:|–]\s*(.+)$/);
    if (kvMatch) {
      const rawKey = kvMatch[1].trim();
      const kLow = rawKey.toLowerCase();
      const val = kvMatch[2].trim();

      if (/^(product|product name|name|title|model name|item)$/i.test(kLow)) {
        if (!name) name = val;
        continue;
      }
      if (/^(brand|make|manufacturer)$/i.test(kLow)) {
        explicitBrand = val;
        continue;
      }
      if (/^(category|type|segment)$/i.test(kLow)) {
        explicitCategory = val;
        continue;
      }
      if (/^(price|mrp|rate|cost|offer price)$/i.test(kLow)) {
        priceInr = parsePriceInr(val);
        continue;
      }
      if (/^(stock|availability|status)$/i.test(kLow)) {
        explicitStock = val;
        continue;
      }
      if (/^(short description|summary|overview|description|details)$/i.test(kLow)) {
        descLines.push(val);
        continue;
      }
      if (/^(image|image url|photo|thumbnail)$/i.test(kLow) && /^https:\/\//i.test(val)) {
        imageUrl = val;
        continue;
      }

      const normKey = normalizeSpecKey(rawKey);
      if (normKey && val && Object.keys(specs).length < 18) {
        specs[normKey] = val.slice(0, 220);
        continue;
      }
    }

    // If no name yet and line looks like a product title
    if (!name && line.length >= 3 && line.length <= 120) {
      name = line.replace(/^[•*\-–\s]+/, "").trim();
      continue;
    }

    descLines.push(line.replace(/^[•*\-–\s]+/, "").trim());
  }

  // Fallback regex extraction for common inline hardware patterns
  const fullCorpus = `${name} ${descLines.join(" ")}`;
  if (!specs.Processor) {
    const cpuMatch = fullCorpus.match(
      /\b((?:Intel\s+)?Core\s+(?:Ultra\s+[3579]|i[3579])[-\s]?\w+|AMD\s+Ryzen\s+[3579][-\s]?\w+)\b/i
    );
    if (cpuMatch) specs.Processor = cpuMatch[1].trim();
  }
  if (!specs.RAM && !specs.Memory) {
    const ramMatch = fullCorpus.match(/\b((?:4|8|16|24|32|64)\s*GB\s*(?:DDR[45]|LPDDR[45]X?)?\s*RAM?)\b/i);
    if (ramMatch) specs.RAM = ramMatch[1].replace(/\s+/g, " ").trim();
  }
  if (!specs.Storage && !specs.SSD) {
    const storageMatch = fullCorpus.match(/\b((?:128|256|512)\s*GB|(?:1|2|4|8)\s*TB)\s*(?:NVMe|PCIe|M\.2|SATA)?\s*(?:SSD|HDD)\b/i);
    if (storageMatch) specs.Storage = storageMatch[0].replace(/\s+/g, " ").trim();
  }
  if (!specs.Display && !specs.Screen) {
    const dispMatch = fullCorpus.match(/\b((?:13\.3|14|15\.6|16|17\.3|21\.5|23\.8|24|27|32)(?:"|\s*inch|\s*in)(?:\s*(?:FHD|QHD|4K|IPS|HD|OLED))?)\b/i);
    if (dispMatch) specs.Display = dispMatch[1].trim();
  }
  if (priceInr === null) {
    const inlinePrice = text.match(/(?:₹|rs\.?|inr)\s*([\d,]{4,10})/i);
    if (inlinePrice) priceInr = parsePriceInr(inlinePrice[1]);
  }

  // Flag unknown label check warning
  if (!name) {
    name = "New Product";
    warnings.push("Could not detect a clear Product Name — please review before saving.");
  }

  const brandSlug = matchBrandSlug(
    `${explicitBrand} ${name} ${text}`,
    brands
  );
  const brandObj = brands.find((b) => b.slug === brandSlug);
  const categoryId = inferCategoryId(`${explicitCategory} ${name} ${text}`, explicitCategory);
  const stockStatus = parseStockStatus(explicitStock || text);
  const fullDescRaw = descLines.join(" ").trim();
  const shortDescription = buildShortDescription(name, fullDescRaw, specs);
  const fullDescription = fullDescRaw || shortDescription;

  if (!imageUrl) {
    warnings.push("No image found — use Find HD Image or upload a photo before publishing.");
  }
  if (Object.keys(specs).length === 0) {
    warnings.push("No technical specifications detected — add key spec rows if needed.");
  }

  return {
    name: name.slice(0, 140),
    brandSlug,
    categoryId,
    shortDescription,
    fullDescription: fullDescription.slice(0, 2800),
    specs,
    pricingMode: priceInr ? "fixed" : "call_for_price",
    priceInr,
    stockStatus,
    imageUrl,
    altText: buildDefaultAltText(name, brandObj?.name),
    isFeatured: false,
    warnings,
  };
}

export type MappedColumnField =
  | "name"
  | "brand"
  | "category"
  | "shortDescription"
  | "fullDescription"
  | "priceInr"
  | "stockStatus"
  | "imageUrl"
  | "altText"
  | "seoTitle"
  | "seoDescription"
  | "isFeatured"
  | "spec";

export interface ColumnMappingResult {
  header: string;
  field: MappedColumnField;
  specKey?: string;
}

export function mapSpreadsheetHeaders(headers: string[]): ColumnMappingResult[] {
  return headers.map((header) => {
    const h = header.trim();
    const low = h.toLowerCase().replace(/[_-]+/g, " ");

    if (/^(product|product name|name|title|item|item name|model name|sku name)$/.test(low)) {
      return { header: h, field: "name" };
    }
    if (/^(brand|brand name|brand slug|make|manufacturer)$/.test(low)) {
      return { header: h, field: "brand" };
    }
    if (/^(category|category id|cat|type|department|segment)$/.test(low)) {
      return { header: h, field: "category" };
    }
    if (/^(short description|short desc|summary|tagline|highlights?)$/.test(low)) {
      return { header: h, field: "shortDescription" };
    }
    if (/^(full description|description|long description|details|overview|about)$/.test(low)) {
      return { header: h, field: "fullDescription" };
    }
    if (/^(price|price inr|inr|mrp|rate|selling price|cost|amount)$/.test(low)) {
      return { header: h, field: "priceInr" };
    }
    if (/^(stock|stock status|availability|in stock|status)$/.test(low)) {
      return { header: h, field: "stockStatus" };
    }
    if (/^(image|image url|photo|photo url|picture|thumbnail|img|img url)$/.test(low)) {
      return { header: h, field: "imageUrl" };
    }
    if (/^(alt|alt text|image alt|image alt text)$/.test(low)) {
      return { header: h, field: "altText" };
    }
    if (/^(seo title|meta title)$/.test(low)) {
      return { header: h, field: "seoTitle" };
    }
    if (/^(seo description|meta description|seo desc)$/.test(low)) {
      return { header: h, field: "seoDescription" };
    }
    if (/^(featured|is featured|show on homepage|homepage)$/.test(low)) {
      return { header: h, field: "isFeatured" };
    }
    // Check if it looks like a spec label
    const specKey =
      KNOWN_SPEC_LABELS.some((l) => low.includes(l)) || low.startsWith("spec")
        ? normalizeSpecKey(h.replace(/^spec\s*[:_-]?\s*/i, ""))
        : normalizeSpecKey(h);
    return { header: h, field: "spec", specKey: specKey || h };
  });
}

/**
 * Simple RFC-4180 CSV parser (handles quoted fields, escaped quotes, newlines inside quotes).
 */
export function parseCsvText(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const clean = csv.replace(/^\uFEFF/, "");
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) on CSV export.
 */
export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Blocks localhost, private/link-local/metadata IP ranges, and non-HTTP(S) schemes (SSRF defense).
 */
export function isPrivateIp(ip: string): boolean {
  const clean = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (net.isIPv4(clean)) {
    const parts = clean.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }
  if (net.isIPv6(clean)) {
    if (
      clean === "::1" ||
      clean === "::" ||
      clean.startsWith("fc") ||
      clean.startsWith("fd") ||
      clean.startsWith("fe80:") ||
      clean.startsWith("::ffff:127.") ||
      clean.startsWith("::ffff:10.") ||
      clean.startsWith("::ffff:169.254.") ||
      clean.startsWith("::ffff:192.168.")
    ) {
      return true;
    }
    return false;
  }
  return true;
}

export async function assertSafePublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Please enter a valid product URL starting with https://");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http:// and https:// URLs are allowed.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "metadata.google.internal"
  ) {
    throw new Error("Internal or local URLs are blocked for security.");
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("Private or internal IP addresses are blocked for security.");
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (records.length === 0) {
      throw new Error("Could not resolve the website domain.");
    }
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        throw new Error("URL resolves to a private/internal network address and is blocked.");
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("blocked")) throw err;
    throw new Error("Could not resolve the website domain. Check the URL and try again.");
  }

  return parsed;
}

