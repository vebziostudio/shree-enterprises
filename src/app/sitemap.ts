import type { MetadataRoute } from "next";
import { readCmsState } from "@/lib/db";
import { getSiteUrl } from "@/lib/seo";
import { AEO_GUIDES, KOLHAPUR_LOCALITIES } from "@/data/guides";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const state = await readCmsState();
  const now = new Date();

  const staticRoutes = [
    { path: "/", priority: 1.0, changeFrequency: "weekly" as const },
    { path: "/computers-laptops-kolhapur", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/computer-hardware-peripherals-kolhapur", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/networking-wifi-lan-kolhapur", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/genuine-software-microsoft-office-kolhapur", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/services/bulk-quotes-schools-offices-clinics", priority: 0.85, changeFrequency: "monthly" as const },
    { path: "/about", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/contact", priority: 0.85, changeFrequency: "monthly" as const },
    { path: "/gallery", priority: 0.75, changeFrequency: "weekly" as const },
    { path: "/faq", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/blog", priority: 0.8, changeFrequency: "weekly" as const },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" as const },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" as const },
  ];

  const brandRoutes = state.brands
    .filter((b) => b.isActive)
    .map((b) => ({
      path: `/brands/${b.slug}`,
      priority: 0.8,
      changeFrequency: "monthly" as const,
    }));

  const guideRoutes = AEO_GUIDES.map((g) => ({
    path: `/blog/${g.slug}`,
    priority: 0.75,
    changeFrequency: "monthly" as const,
  }));

  const localityRoutes = KOLHAPUR_LOCALITIES.map((l) => ({
    path: `/areas/${l.slug}`,
    priority: 0.75,
    changeFrequency: "monthly" as const,
  }));

  return [...staticRoutes, ...brandRoutes, ...guideRoutes, ...localityRoutes].map((r) => ({
    url: r.path === "/" ? siteUrl : `${siteUrl}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}

