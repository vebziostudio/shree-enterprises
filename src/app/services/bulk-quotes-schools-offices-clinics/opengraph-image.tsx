import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Institutional Supply",
    title: "Bulk Quotes for Kolhapur Offices & Schools",
    subtitle: "Multi-unit desktops, laptops, LAN switches & Microsoft/AVG licensing.",
  });
}

