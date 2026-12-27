import type { ShortCategoryId } from "@/lib/types";

const CATEGORY_SLUG_MAP: Record<ShortCategoryId, string> = {
  computers: "computers-laptops-kolhapur",
  hardware: "computer-hardware-peripherals-kolhapur",
  networking: "networking-wifi-lan-kolhapur",
  software: "genuine-software-microsoft-office-kolhapur",
};

const CATEGORY_LABEL_MAP: Record<ShortCategoryId, string> = {
  computers: "Computers & Laptops",
  hardware: "Computer Hardware & Peripherals",
  networking: "Networking & Wi-Fi LAN",
  software: "Genuine Software",
};

export interface ProductSeoInput {
  name: string;
  brandName?: string;
  brandSlug?: string;
  categoryId: ShortCategoryId;
  categorySlug?: string;
  categoryName?: string;
  shortDescription?: string;
  fullDescription?: string;
  specs?: Record<string, string>;
  isFeatured?: boolean;
}

export interface GeneratedProductSeo {
  seoTitle: string;
  seoDescription: string;
  linkedPagePaths: string[];
  linkedPagesCsv: string;
}

function truncateAtWord(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, Math.max(0, maxLen - 3));
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(maxLen * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,.;:|\-–]+$/, "").trim()}...`;
}

/**
 * Generates SEO title (<=60 chars), SEO meta description (<=155 chars),
 * and canonical linked page paths for a catalog product.
 */
export function generateProductSeo(input: ProductSeoInput): GeneratedProductSeo {
  const cleanName = input.name.replace(/\s+/g, " ").trim();
  const brand = (input.brandName || "").replace(/\s+/g, " ").trim();
  const brandSlug = (input.brandSlug || "").trim().toLowerCase();
  const catSlug = (input.categorySlug || CATEGORY_SLUG_MAP[input.categoryId] || "").replace(/^\/+/, "");
  const catLabel = input.categoryName || CATEGORY_LABEL_MAP[input.categoryId] || "IT Products";

  const linkedSet = new Set<string>();
  if (catSlug) linkedSet.add(`/${catSlug}`);
  if (brandSlug) linkedSet.add(`/brands/${brandSlug}`);
  if (input.isFeatured) linkedSet.add("/");
  const linkedPagePaths = Array.from(linkedSet);
  const linkedPagesCsv = linkedPagePaths.join(", ");

  if (!cleanName) {
    return {
      seoTitle: "",
      seoDescription: "",
      linkedPagePaths,
      linkedPagesCsv,
    };
  }

  const hasBrandInName =
    Boolean(brand) && cleanName.toLowerCase().includes(brand.toLowerCase());
  const displayName = hasBrandInName || !brand ? cleanName : `${brand} ${cleanName}`;

  const titleCandidates = [
    `${displayName} | Shree Enterprises Kolhapur`,
    `${displayName} | Shree Enterprises`,
    `${displayName} | Kolhapur`,
    `${cleanName} | Shree Enterprises`,
    `${cleanName} | Kolhapur`,
  ];
  const seoTitle =
    titleCandidates.find((t) => t.length <= 60) || truncateAtWord(displayName, 60);

  const shortDesc = (input.shortDescription || "").replace(/\s+/g, " ").trim();
  const fullDesc = (input.fullDescription || "").replace(/\s+/g, " ").trim();
  const specSummary = Object.entries(input.specs || {})
    .filter(([k, v]) => k.trim() && v.trim())
    .slice(0, 2)
    .map(([k, v]) => `${k.trim()}: ${v.trim()}`)
    .join(", ");

  const detailPart = shortDesc || specSummary || fullDesc || catLabel;
  const cleanDetail = detailPart.replace(/[.]+$/, "");

  const descCandidates = [
    `Buy ${displayName} (${cleanDetail}) at Shree Enterprises, Rajarampuri, Kolhapur. Genuine warranty & store support.`,
    `Buy ${displayName} — ${cleanDetail} at Shree Enterprises, Kolhapur. Genuine warranty & support.`,
    `${displayName}: ${cleanDetail}. Available at Shree Enterprises, Kolhapur.`,
    `Buy ${displayName} at Shree Enterprises, Kolhapur. ${cleanDetail}.`,
  ];

  const seoDescription =
    descCandidates.find((d) => d.length <= 155) || truncateAtWord(descCandidates[2], 155);

  return {
    seoTitle,
    seoDescription,
    linkedPagePaths,
    linkedPagesCsv,
  };
}

export function suggestPageSeo(
  routePath: string,
  h1Override?: string | null
): { seoTitle: string; metaDescription: string } {
  const cleanRoute = routePath.trim() || "/";
  const routeTopicMap: Record<string, { topic: string; desc: string }> = {
    "/": {
      topic: "Computers, Laptops & IT Store Kolhapur",
      desc: "Shree Enterprises in Rajarampuri, Kolhapur offers Dell, HP & Lenovo laptops, desktops, Intel hardware, Wi-Fi gear, and genuine Microsoft & AVG software.",
    },
    "/about": {
      topic: "About Shree Enterprises Kolhapur (Since 2001)",
      desc: "Learn about Shree Enterprises in 3rd Lane, Rajarampuri, Kolhapur — 25+ years of trusted computer sales, genuine GST-billed IT hardware, and local support.",
    },
    "/contact": {
      topic: "Contact Shree Enterprises | Rajarampuri Kolhapur",
      desc: "Visit Shree Enterprises at 3rd Lane, Rajarampuri, Kolhapur or call +91 8446081010 for fast quotes on laptops, desktops, networking, and genuine software.",
    },
    "/faq": {
      topic: "Buyer FAQs | Shree Enterprises Kolhapur",
      desc: "Answers to common questions about laptop prices, GST billing, official India warranty, Microsoft keys, and IT hardware support at Shree Enterprises Kolhapur.",
    },
    "/gallery": {
      topic: "Store & Showroom Gallery | Shree Enterprises",
      desc: "Explore photos of Shree Enterprises showroom in Rajarampuri, Kolhapur featuring laptops, custom desktops, networking hardware, and genuine software.",
    },
    "/computers-laptops-kolhapur": {
      topic: "Laptops & Desktops in Kolhapur | Shree Enterprises",
      desc: "Buy Dell, HP, Lenovo, and Acer laptops and custom desktop PCs in Kolhapur with GST invoice, official India warranty, and setup support from Shree Enterprises.",
    },
    "/computer-hardware-peripherals-kolhapur": {
      topic: "Computer Hardware & Parts in Kolhapur | Shree",
      desc: "Shop genuine Intel, Kingston, Seagate, Logitech, and APC computer hardware, SSDs, RAM, monitors, and UPS in Rajarampuri, Kolhapur at Shree Enterprises.",
    },
    "/networking-wifi-lan-kolhapur": {
      topic: "Wi-Fi Routers & LAN Gear Kolhapur | Shree Enterprises",
      desc: "Get D-Link, TP-Link, and Cisco Wi-Fi routers, Gigabit switches, and office LAN networking hardware in Kolhapur from Shree Enterprises, Rajarampuri.",
    },
    "/genuine-software-microsoft-office-kolhapur": {
      topic: "Genuine Microsoft & AVG Software Kolhapur | Shree",
      desc: "Buy 100% genuine Microsoft Windows, Office 365, and AVG Antivirus license keys with GST billing in Kolhapur at Shree Enterprises, Rajarampuri.",
    },
  };

  const mapped = routeTopicMap[cleanRoute];
  const heading = (h1Override || "").replace(/\s+/g, " ").trim();

  if (heading) {
    const titleCandidates = [
      `${heading} | Shree Enterprises Kolhapur`,
      `${heading} | Shree Enterprises`,
      heading,
    ];
    const seoTitle =
      titleCandidates.find((t) => t.length >= 30 && t.length <= 60) ||
      truncateAtWord(titleCandidates[0], 60);
    const baseDesc = mapped?.desc ||
      `${heading} at Shree Enterprises, 3rd Lane, Rajarampuri, Kolhapur. Genuine GST-billed products, official India warranty, and fast local quotes.`;
    const metaDescription =
      baseDesc.length <= 155 ? baseDesc : truncateAtWord(baseDesc, 155);
    return { seoTitle, metaDescription };
  }

  if (mapped) {
    return {
      seoTitle: truncateAtWord(mapped.topic, 60),
      metaDescription: truncateAtWord(mapped.desc, 155),
    };
  }

  const slugLabel = cleanRoute
    .replace(/^\/+|\/+$/g, "")
    .replace(/[-/]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase()) || "IT Solutions";
  const seoTitle = truncateAtWord(`${slugLabel} | Shree Enterprises Kolhapur`, 60);
  const metaDescription = truncateAtWord(
    `Explore ${slugLabel} at Shree Enterprises, Rajarampuri, Kolhapur. Genuine IT hardware, laptops, networking, and software with GST billing and India warranty.`,
    155
  );
  return { seoTitle, metaDescription };
}

