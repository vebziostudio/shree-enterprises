import type { Metadata } from "next";
import type {
  BrandRecord,
  CategoryRecord,
  FaqItem,
  HeroMediaItem,
  ShopCardConfig,
  SiteSettings,
} from "./types";

export const QUOTE_STEPS = [
  {
    name: "Pick your use case",
    text: "Choose Study, Office or Tally, Gaming, Wi-Fi LAN, or Software in the finder tool.",
  },
  {
    name: "Choose a budget tier",
    text: "Pick Essential, Balanced, or Pro grade to fit your work load and build budget.",
  },
  {
    name: "Send your quote note",
    text: "Click Send on WhatsApp or open the web form with your name, phone, and setup need.",
  },
  {
    name: "Confirm stock and price",
    text: "Get live stock and store pricing from Amit Gadgil before coming to 3rd Lane, Rajarampuri.",
  },
] as const;

export function getSiteUrl(): string {
  const url = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.shreeenterpriseskop.com").trim();
  return url.replace(/\/+$/, "");
}

export function buildPageMetadata(params: {
  title: string;
  description: string;
  path: string;
  ogImage?: string;
}): Metadata {
  const siteUrl = getSiteUrl();
  const canonicalUrl = params.path === "/" ? siteUrl : `${siteUrl}${params.path}`;
  const ogImg =
    params.ogImage ||
    `${siteUrl}${params.path === "/" ? "/opengraph-image" : `${params.path}/opengraph-image`}`;

  return {
    title: params.title,
    description: params.description,
    authors: [{ name: "Amit Gadgil", url: `${siteUrl}/about` }],
    creator: "Amit Gadgil, Shree Enterprises",
    publisher: "Shree Enterprises",
    alternates: {
      canonical: canonicalUrl,
      languages: {
        "en-IN": canonicalUrl,
        "x-default": canonicalUrl,
      },
      types: {
        "application/rss+xml": [
          {
            url: `${siteUrl}/feed.xml`,
            title: "Shree Enterprises Kolhapur Buying Guides & Updates",
          },
        ],
      },
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "Shree Enterprises",
      title: params.title,
      description: params.description,
      url: canonicalUrl,
      images: [{ url: ogImg, width: 1200, height: 630, alt: params.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: params.title,
      description: params.description,
      images: [ogImg],
    },
  };
}

export function resolveLastUpdatedIso(params: {
  shopCard: ShopCardConfig;
  settings: SiteSettings;
  faqs: FaqItem[];
}): string {
  const dates = [
    params.shopCard.updatedAt,
    params.settings.updatedAt,
    ...params.faqs.map((f) => f.updatedAt),
  ]
    .map((d) => Date.parse(d))
    .filter((n) => !Number.isNaN(n));
  const latest = dates.length > 0 ? Math.max(...dates) : Date.parse("2026-12-24T10:30:00.000Z");
  return new Date(latest).toISOString().slice(0, 10);
}

export function buildHomepageGraphJsonLd(params: {
  pageTitle: string;
  pageDescription: string;
  shopCard: ShopCardConfig;
  settings: SiteSettings;
  categories: CategoryRecord[];
  brands: BrandRecord[];
  faqs: FaqItem[];
  heroMedia: HeroMediaItem[];
  dateModified: string;
}) {
  const siteUrl = getSiteUrl();
  const {
    pageTitle,
    pageDescription,
    shopCard,
    settings,
    categories,
    brands,
    faqs,
    heroMedia,
    dateModified,
  } = params;

  const sameAsSet = new Set<string>();
  if (settings.googleBusinessProfileUrl) sameAsSet.add(settings.googleBusinessProfileUrl);
  if (shopCard.googleMapsUrl) sameAsSet.add(shopCard.googleMapsUrl);
  if (settings.socialLinks.instagram) sameAsSet.add(settings.socialLinks.instagram);
  if (settings.socialLinks.facebook) sameAsSet.add(settings.socialLinks.facebook);
  if (settings.socialLinks.linkedin) sameAsSet.add(settings.socialLinks.linkedin);
  if (settings.socialLinks.youtube) sameAsSet.add(settings.socialLinks.youtube);
  const sameAs = Array.from(sameAsSet);

  const openingHoursSpecification = shopCard.openingHours
    ?.filter((row) => !row.closed)
    .map((row) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: row.day,
      opens: row.open,
      closes: row.close,
    }));

  const primaryImageItem = heroMedia.find((m) => m.mediaType === "image") || heroMedia[0];
  const rawHeroImage = primaryImageItem
    ? primaryImageItem.mediaType === "video"
      ? primaryImageItem.posterUrl
      : primaryImageItem.desktopUrl
    : "/assets/demo/demo-store-exterior.webp";
  const heroImageUrl = rawHeroImage.startsWith("http")
    ? rawHeroImage
    : `${siteUrl}${rawHeroImage}`;
  const logoUrl = `${siteUrl}/assets/icons/logo-mark.svg`;

  const contactPoints = [
    {
      "@type": "ContactPoint",
      telephone: shopCard.phoneE164,
      contactType: "sales",
      areaServed: "IN",
      availableLanguage: ["English", "Marathi", "Hindi"],
    },
    {
      "@type": "ContactPoint",
      telephone: `+${shopCard.whatsappDigits}`,
      contactType: "customer support",
      areaServed: "IN",
      availableLanguage: ["English", "Marathi", "Hindi"],
    },
  ];

  const organizationNode: Record<string, unknown> = {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: shopCard.businessName,
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: logoUrl,
    },
    founder: { "@id": `${siteUrl}/#amit-gadgil` },
    contactPoint: contactPoints,
  };
  if (sameAs.length > 0) organizationNode.sameAs = sameAs;

  const businessNode: Record<string, unknown> = {
    "@type": ["ComputerStore", "LocalBusiness"],
    "@id": `${siteUrl}/#business`,
    name: shopCard.businessName,
    description: shopCard.shortBio,
    url: siteUrl,
    telephone: shopCard.phoneE164,
    email: shopCard.email,
    priceRange: "Call for latest pricing",
    image: heroImageUrl,
    logo: logoUrl,
    parentOrganization: { "@id": `${siteUrl}/#organization` },
    founder: { "@id": `${siteUrl}/#amit-gadgil` },
    address: {
      "@type": "PostalAddress",
      streetAddress: shopCard.streetAddress,
      addressLocality: shopCard.city,
      addressRegion: shopCard.state,
      postalCode: shopCard.postalCode,
      addressCountry: shopCard.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: shopCard.geoLat,
      longitude: shopCard.geoLng,
    },
    areaServed: [
      { "@type": "Place", name: "Rajarampuri, Kolhapur" },
      { "@type": "City", name: "Kolhapur" },
      { "@type": "Place", name: "Shahupuri, Kolhapur" },
      { "@type": "Place", name: "Tarabai Park, Kolhapur" },
    ],
    contactPoint: contactPoints,
    brand: brands.filter((b) => b.isActive).map((b) => ({ "@type": "Brand", name: b.name })),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Computers, Hardware, Networking & Software at Shree Enterprises",
      itemListElement: categories
        .filter((c) => c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c, idx) => ({
          "@type": "OfferCatalog",
          position: idx + 1,
          name: c.name,
          description: c.summary,
          url: `${siteUrl}/${c.slug}`,
        })),
    },
  };
  if (sameAs.length > 0) businessNode.sameAs = sameAs;
  if (openingHoursSpecification && openingHoursSpecification.length > 0) {
    businessNode.openingHoursSpecification = openingHoursSpecification;
  }

  const personNode: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${siteUrl}/#amit-gadgil`,
    name: shopCard.ownerName,
    jobTitle: shopCard.ownerTitle,
    worksFor: { "@id": `${siteUrl}/#organization` },
    url: `${siteUrl}/about`,
    sameAs: sameAs.length > 0 ? sameAs : [`${siteUrl}/about`],
  };

  const breadcrumbNode = {
    "@type": "BreadcrumbList",
    "@id": `${siteUrl}/#breadcrumb`,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${siteUrl}/`,
      },
    ],
  };

  const websiteNode = {
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: shopCard.businessName,
    url: siteUrl,
    inLanguage: "en-IN",
    publisher: { "@id": `${siteUrl}/#organization` },
  };

  const webPageNode = {
    "@type": "WebPage",
    "@id": `${siteUrl}/#webpage`,
    name: pageTitle,
    description: pageDescription,
    url: siteUrl,
    inLanguage: "en-IN",
    dateModified,
    isPartOf: { "@id": `${siteUrl}/#website` },
    about: { "@id": `${siteUrl}/#business` },
    author: { "@id": `${siteUrl}/#amit-gadgil` },
    reviewedBy: { "@id": `${siteUrl}/#amit-gadgil` },
    breadcrumb: { "@id": `${siteUrl}/#breadcrumb` },
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: heroImageUrl,
    },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["#hero-intro-answer", ".speakable-answer"],
    },
  };

  const faqNode = {
    "@type": "FAQPage",
    "@id": `${siteUrl}/#faq`,
    name: "Frequently Asked Questions — Shree Enterprises Kolhapur",
    description:
      "Direct answers for Kolhapur buyers about desktops, laptops, computer components, Wi-Fi/LAN networking, software licensing, and bulk quotations.",
    inLanguage: "en-IN",
    mainEntity: faqs
      .filter((f) => f.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
  };

  const howToNode = {
    "@type": "HowTo",
    "@id": `${siteUrl}/#howto-quote`,
    name: "How to Get a Quote from Shree Enterprises Kolhapur",
    description:
      "Four steps to select your IT use case and budget tier, submit your inquiry on WhatsApp or via web form, and confirm current availability with Amit Gadgil.",
    step: QUOTE_STEPS.map((st, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: st.name,
      text: st.text,
      url: `${siteUrl}/#how-to-get-a-quote`,
    })),
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      websiteNode,
      webPageNode,
      breadcrumbNode,
      organizationNode,
      businessNode,
      personNode,
      faqNode,
      howToNode,
    ],
  };
}

export function buildLocalBusinessJsonLd(params: {
  shopCard: ShopCardConfig;
  settings: SiteSettings;
  brands: BrandRecord[];
}) {
  const siteUrl = getSiteUrl();
  const { shopCard, settings, brands } = params;

  const sameAsSet = new Set<string>();
  if (settings.googleBusinessProfileUrl) sameAsSet.add(settings.googleBusinessProfileUrl);
  if (shopCard.googleMapsUrl) sameAsSet.add(shopCard.googleMapsUrl);
  if (settings.socialLinks.instagram) sameAsSet.add(settings.socialLinks.instagram);
  if (settings.socialLinks.facebook) sameAsSet.add(settings.socialLinks.facebook);
  if (settings.socialLinks.linkedin) sameAsSet.add(settings.socialLinks.linkedin);
  if (settings.socialLinks.youtube) sameAsSet.add(settings.socialLinks.youtube);
  const sameAs = Array.from(sameAsSet);

  const openingHoursSpecification = shopCard.openingHours
    ?.filter((row) => !row.closed)
    .map((row) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: row.day,
      opens: row.open,
      closes: row.close,
    }));

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": ["ComputerStore", "LocalBusiness", "Organization"],
    "@id": `${siteUrl}/#organization`,
    name: shopCard.businessName,
    description: shopCard.shortBio,
    url: siteUrl,
    telephone: shopCard.phoneE164,
    email: shopCard.email,
    priceRange: "Call for latest pricing",
    image: `${siteUrl}/assets/demo/demo-store-exterior.webp`,
    logo: `${siteUrl}/assets/icons/logo-mark.svg`,
    address: {
      "@type": "PostalAddress",
      streetAddress: shopCard.streetAddress,
      addressLocality: shopCard.city,
      addressRegion: shopCard.state,
      postalCode: shopCard.postalCode,
      addressCountry: shopCard.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: shopCard.geoLat,
      longitude: shopCard.geoLng,
    },
    areaServed: [
      { "@type": "Place", name: "Rajarampuri, Kolhapur" },
      { "@type": "City", name: "Kolhapur" },
      { "@type": "Place", name: "Shahupuri, Kolhapur" },
      { "@type": "Place", name: "Tarabai Park, Kolhapur" },
    ],
    founder: {
      "@type": "Person",
      "@id": `${siteUrl}/#amit-gadgil`,
      name: shopCard.ownerName,
      jobTitle: shopCard.ownerTitle,
      worksFor: { "@id": `${siteUrl}/#organization` },
      url: `${siteUrl}/about`,
    },
    brand: brands.filter((b) => b.isActive).map((b) => ({ "@type": "Brand", name: b.name })),
  };

  if (sameAs.length > 0) schema.sameAs = sameAs;
  if (openingHoursSpecification && openingHoursSpecification.length > 0) {
    schema.openingHoursSpecification = openingHoursSpecification;
  }

  return schema;
}

export function buildFaqJsonLd(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    name: "Frequently Asked Questions — Shree Enterprises Kolhapur",
    description:
      "Answers to common customer questions regarding computers, laptops, hardware components, networking, and software.",
    mainEntity: faqs
      .filter((f) => f.isActive)
      .map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
  };
}

export function buildQuickQuoteHowToJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Get a Quote from Shree Enterprises Kolhapur",
    description:
      "Select your use case and budget tier in two steps to get tailored hardware recommendations and a direct WhatsApp quote from Shree Enterprises.",
    step: QUOTE_STEPS.map((st, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: st.name,
      text: st.text,
      url: `${siteUrl}/#how-to-get-a-quote`,
    })),
  };
}

export function buildSpeakableJsonLd(urlPath: string, cssSelectors: string[]) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Shree Enterprises Kolhapur",
    url: urlPath === "/" ? siteUrl : `${siteUrl}${urlPath}`,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: cssSelectors,
    },
  };
}

export function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? siteUrl : `${siteUrl}${item.path}`,
    })),
  };
}

export function buildCategoryOfferCatalogJsonLd(category: CategoryRecord, brands: BrandRecord[]) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: category.headline,
    description: category.aeoIntroAnswer,
    url: `${siteUrl}/${category.slug}`,
    about: brands.map((b) => ({ "@type": "Brand", name: b.name })),
  };
}
