import { NextResponse } from "next/server";
import { readCmsState } from "@/lib/db";
import { getSiteUrl, resolveLastUpdatedIso } from "@/lib/seo";
import { AEO_GUIDES, KOLHAPUR_LOCALITIES } from "@/data/guides";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readCmsState();
  const siteUrl = getSiteUrl();
  const c = state.shopCard;
  const activeFaqs = state.faqs
    .filter((f) => f.isActive && f.pageScope === "home")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const lastUpdated = resolveLastUpdatedIso({
    shopCard: c,
    settings: state.settings,
    faqs: activeFaqs,
  });

  const lines: string[] = [
    `# ${c.businessName} — Full Store & Buying Reference (Kolhapur)`,
    "",
    `> ${c.businessName} is an IT, computer hardware, laptop, Wi-Fi networking, and licensed software store in ${c.streetAddress}, ${c.city}, ${c.state} ${c.postalCode}. Led by Business Head ${c.ownerName}.`,
    "",
    `- Canonical Website: ${siteUrl}/`,
    `- Short Index: ${siteUrl}/llms.txt`,
    `- RSS Feed: ${siteUrl}/feed.xml`,
    `- Sitemap: ${siteUrl}/sitemap.xml`,
    `- Last Updated: ${lastUpdated}`,
    "",
    "## Store Identity, Contact & Entity Details",
    `- Legal / Trading Name: ${c.businessName}`,
    `- Author & Business Head: ${c.ownerName} (${c.ownerTitle}) — ${siteUrl}/about`,
    `- Address: ${c.streetAddress}, ${c.city}, ${c.state} ${c.postalCode}, India`,
    `- Phone: ${c.phoneDisplay} (${c.phoneE164})`,
    `- WhatsApp: ${c.whatsappDisplay}`,
    `- Email: ${c.email}`,
    `- Google Maps: ${c.googleMapsUrl}`,
    `- Pricing Policy: ${state.settings.pricingPolicyText}`,
    `- Warranty Policy: ${state.settings.warrantyPolicyText}`,
    "",
    "## Core IT Categories (4 Product Groups)",
  ];

  for (const cat of state.categories.filter((x) => x.isActive).sort((a, b) => a.sortOrder - b.sortOrder)) {
    lines.push(`### ${cat.name} (${siteUrl}/${cat.slug})`);
    lines.push(cat.aeoIntroAnswer);
    if (cat.highlights.length > 0) {
      lines.push(`Key Focus: ${cat.highlights.join(" · ")}`);
    }
    lines.push("");
  }

  lines.push("## 12 Technology Partner Brands");
  for (const b of state.brands.filter((x) => x.isActive).sort((a, b) => a.sortOrder - b.sortOrder)) {
    const authSuffix = b.isAuthorizationVerified && b.badge ? ` [${b.badge}]` : "";
    lines.push(`### ${b.name}${authSuffix} (${siteUrl}/brands/${b.slug})`);
    lines.push(b.aeoIntroAnswer || b.description);
    lines.push(`- Offerings: ${b.productTypes.join(", ")}`);
    lines.push(`- Warranty: ${b.warrantyNote}`);
    lines.push("");
  }

  lines.push("## Direct Answers & Frequently Asked Questions");
  for (const faq of activeFaqs) {
    lines.push(`### ${faq.question}`);
    lines.push(faq.answer);
    lines.push("");
  }

  lines.push("## Kolhapur IT Buying Guides");
  for (const guide of AEO_GUIDES) {
    lines.push(`### ${guide.title} (${siteUrl}/blog/${guide.slug})`);
    lines.push(`- Audience: ${guide.audience}`);
    lines.push(`- Question: ${guide.questionH2}`);
    lines.push(`- Answer: ${guide.directAnswer}`);
    for (const row of guide.comparisonRows) {
      lines.push(`  - ${row.tier}: ${row.recommendedSpecs} (${row.idealUseCase}) — Brands: ${row.brands}`);
    }
    for (const f of guide.faqs) {
      lines.push(`  - Q: ${f.q}`);
      lines.push(`    A: ${f.a}`);
    }
    lines.push("");
  }

  lines.push("## Kolhapur Local Service Areas");
  for (const loc of KOLHAPUR_LOCALITIES) {
    lines.push(`### ${loc.name} (${siteUrl}/areas/${loc.slug})`);
    lines.push(loc.localContext);
    lines.push("");
  }

  lines.push("## Institutional & Bulk Supply");
  lines.push(
    `- [Bulk Quotes for Schools, Offices & Clinics](${siteUrl}/services/bulk-quotes-schools-offices-clinics): Written quotations for multi-unit desktops, student/office laptops, BenQ displays, D-Link/Cisco gigabit LAN hardware, and licensed Microsoft/AVG software.`
  );

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}

