import { renderBrandedOgImage } from "@/lib/og-image";
import { AEO_GUIDES } from "@/data/guides";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = AEO_GUIDES.find((g) => g.slug === slug);
  return renderBrandedOgImage({
    eyebrow: "Buying Guide",
    title: guide?.title || "Kolhapur IT Buying Guide",
    subtitle: guide?.audience || "Shree Enterprises · Rajarampuri, Kolhapur",
  });
}

