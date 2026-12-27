import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Terms & Policies",
    title: "Terms of Service — Kolhapur",
    subtitle:
      "Acceptable use, manufacturer warranties, software licensing, and trademark disclosures for Shree Enterprises.",
  });
}

