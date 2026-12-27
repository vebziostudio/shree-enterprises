import { renderBrandedOgImage } from "@/lib/og-image";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderBrandedOgImage({
    eyebrow: "DPDP Privacy Notice",
    title: "Privacy & Data Protection",
    subtitle:
      "AES-256-GCM field-level encryption, cookie consent controls, and DPDP Act 2023 data erasure requests.",
  });
}

