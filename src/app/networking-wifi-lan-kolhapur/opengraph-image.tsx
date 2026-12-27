import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Wi-Fi & LAN Networking",
    title: "Wi-Fi Routers & Office LAN Gear",
    subtitle: "Genuine D-Link & Cisco Systems networking equipment in Rajarampuri, Kolhapur.",
  });
}

