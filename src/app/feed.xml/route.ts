import { NextResponse } from "next/server";
import { readCmsState } from "@/lib/db";
import { getSiteUrl, resolveLastUpdatedIso } from "@/lib/seo";
import { AEO_GUIDES } from "@/data/guides";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const state = await readCmsState();
  const siteUrl = getSiteUrl();
  const c = state.shopCard;
  const activeFaqs = state.faqs.filter((f) => f.isActive && f.pageScope === "home");
  const lastUpdated = resolveLastUpdatedIso({
    shopCard: c,
    settings: state.settings,
    faqs: activeFaqs,
  });
  const pubDate = new Date(`${lastUpdated}T10:30:00.000Z`).toUTCString();

  const items = [
    ...AEO_GUIDES.map((g) => ({
      title: g.title,
      link: `${siteUrl}/blog/${g.slug}`,
      description: g.directAnswer,
      author: `${c.email} (${c.ownerName})`,
      category: "Buying Guide",
    })),
    ...state.categories
      .filter((cat) => cat.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((cat) => ({
        title: cat.headline,
        link: `${siteUrl}/${cat.slug}`,
        description: cat.aeoIntroAnswer,
        author: `${c.email} (${c.ownerName})`,
        category: cat.name,
      })),
    {
      title: "Bulk IT Quotes for Schools, Offices, Clinics & Coaching Classes in Kolhapur",
      link: `${siteUrl}/services/bulk-quotes-schools-offices-clinics`,
      description:
        "Written multi-unit quotations for desktops, laptops, BenQ displays, D-Link & Cisco switches, and genuine Microsoft or AVG licences in Kolhapur.",
      author: `${c.email} (${c.ownerName})`,
      category: "Business & Bulk Supply",
    },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${c.businessName} Kolhapur — IT Guides & Store Updates`)}</title>
    <link>${escapeXml(`${siteUrl}/`)}</link>
    <description>${escapeXml(
      `Practical computer, laptop, PC hardware, networking, and genuine software buying guides from ${c.businessName}, ${c.streetAddress}, ${c.city}.`
    )}</description>
    <language>en-in</language>
    <lastBuildDate>${escapeXml(pubDate)}</lastBuildDate>
    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
${items
  .map(
    (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <author>${escapeXml(item.author)}</author>
      <category>${escapeXml(item.category)}</category>
      <description>${escapeXml(item.description)}</description>
    </item>`
  )
  .join("\n")}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}

