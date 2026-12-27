import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "About Store",
    title: "Amit Gadgil · Shree Enterprises",
    subtitle: "Direct IT hardware & genuine software guidance in 3rd Lane, Rajarampuri, Kolhapur.",
  });
}

