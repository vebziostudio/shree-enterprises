import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Trusted IT Partner",
    title: "Shree Enterprises — Kolhapur",
    subtitle:
      "Desktops, Laptops, PC Hardware, Wi-Fi & LAN Networking, Microsoft & AVG Authorized Software in Rajarampuri.",
  });
}

