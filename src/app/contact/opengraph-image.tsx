import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Contact & Map",
    title: "Visit 3rd Lane, Rajarampuri, Kolhapur",
    subtitle: "Call +91 8446081010 or WhatsApp +91 7875359705 for live stock and pricing.",
  });
}

