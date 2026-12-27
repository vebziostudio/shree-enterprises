import { renderBrandedOgImage } from "@/lib/og-image";
import { readCmsState } from "@/lib/db";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const state = await readCmsState();
  const brand = state.brands.find((b) => b.slug === slug);

  return renderBrandedOgImage({
    eyebrow: brand?.badge || "Partner Brand",
    title: `${brand?.name || slug.toUpperCase()} in Kolhapur`,
    subtitle: brand?.tagline || "Available at Shree Enterprises, Rajarampuri, Kolhapur.",
  });
}

