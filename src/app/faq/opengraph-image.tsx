import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Buyer FAQ",
    title: "Answers for Kolhapur IT Buyers",
    subtitle: "Stock checks, genuine Microsoft & AVG licenses, warranty & bulk quote details.",
  });
}

