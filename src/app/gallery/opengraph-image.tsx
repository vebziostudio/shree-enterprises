import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Visual Gallery",
    title: "Computers, Hardware & Networking Showcase",
    subtitle: "Explore systems and genuine components from Shree Enterprises, Kolhapur.",
  });
}

