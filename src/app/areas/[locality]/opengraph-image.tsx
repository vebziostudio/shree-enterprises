import { renderBrandedOgImage } from "@/lib/og-image";
import { KOLHAPUR_LOCALITIES } from "@/data/guides";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ locality: string }>;
}) {
  const { locality } = await params;
  const area = KOLHAPUR_LOCALITIES.find((l) => l.slug === locality);
  return renderBrandedOgImage({
    eyebrow: area?.name || "Kolhapur",
    title: area?.title || "Shree Enterprises Kolhapur",
    subtitle: area?.summary || "Genuine IT hardware, networking & software in Rajarampuri.",
  });
}

