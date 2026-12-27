import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "Computers & Laptops",
    title: "Desktops & Laptops in Kolhapur",
    subtitle: "Genuine Dell, HP, Lenovo & Compaq systems for students, Tally/GST offices & homes.",
  });
}

