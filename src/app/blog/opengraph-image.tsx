import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Buying Guides",
    title: "Kolhapur Computer & Wi-Fi Guides",
    subtitle: "Student laptops, Tally & GST billing PCs, and office networking recommendations.",
  });
}

