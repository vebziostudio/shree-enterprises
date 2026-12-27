import { NextResponse } from "next/server";
import { readCmsState } from "@/lib/db";
import { getSiteUrl } from "@/lib/seo";
import { AEO_GUIDES, KOLHAPUR_LOCALITIES } from "@/data/guides";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readCmsState();
  const siteUrl = getSiteUrl();
  const c = state.shopCard;

  const lines = [
    `# ${c.businessName} — Kolhapur`,
    "",
    `> ${c.tagline} Led by ${c.ownerName} (${c.ownerTitle}).`,
    "",
    "## Business Identity & Location",
    `- Name: ${c.businessName}`,
    `- Business Head: ${c.ownerName} (${c.ownerTitle})`,
    `- Address: ${c.streetAddress}, ${c.city}, ${c.state} ${c.postalCode}, India`,
    `- Phone: ${c.phoneDisplay}`,
    `- WhatsApp: ${c.whatsappDisplay}`,
    `- Email: ${c.email}`,
    `- Website: ${siteUrl}`,
    `- Full LLM Reference: ${siteUrl}/llms-full.txt`,
    `- RSS Feed: ${siteUrl}/feed.xml`,
    `- Google Maps: ${c.googleMapsUrl}`,
    `- Pricing Policy: ${state.settings.pricingPolicyText}`,
    `- Warranty Policy: ${state.settings.warrantyPolicyText}`,
    "",
    "## Core Product & Service Pages",
    ...state.categories.map(
      (cat) => `- [${cat.name}](${siteUrl}/${cat.slug}): ${cat.aeoIntroAnswer}`
    ),
    `- [Bulk Quotes for Schools, Offices & Clinics](${siteUrl}/services/bulk-quotes-schools-offices-clinics): Multi-unit quotations for desktops, laptops, LAN switches, and Microsoft/AVG licenses.`,
    "",
    "## 12 Brand Partners",
    ...state.brands
      .filter((b) => b.isActive)
      .map(
        (b) =>
          `- [${b.name}${b.isAuthorizationVerified && b.badge ? ` (${b.badge})` : ""}](${siteUrl}/brands/${b.slug}): ${b.tagline} — ${b.productTypes.join(", ")}.`
      ),
    "",
    "## Buying Guides (Kolhapur)",
    ...AEO_GUIDES.map((g) => `- [${g.title}](${siteUrl}/blog/${g.slug}): ${g.directAnswer}`),
    "",
    "## Local Service Areas in Kolhapur",
    ...KOLHAPUR_LOCALITIES.map((l) => `- [${l.name}](${siteUrl}/areas/${l.slug}): ${l.summary}`),
    "",
    "## Key Store Pages",
    `- [About ${c.ownerName} & Store](${siteUrl}/about)`,
    `- [Contact, Map & Inquiry](${siteUrl}/contact)`,
    `- [Visual Gallery](${siteUrl}/gallery)`,
    `- [Frequently Asked Questions](${siteUrl}/faq)`,
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}

