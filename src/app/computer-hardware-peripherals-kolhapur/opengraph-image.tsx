import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Hardware & Peripherals",
    title: "PC Hardware, Monitors & Peripherals",
    subtitle: "Intel Core CPUs, RAM, SSD upgrades, BenQ monitors, Logitech & Creative audio in Kolhapur.",
  });
}

