import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { readCmsState } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("mode") || "whatsapp";
  const state = await readCmsState();
  const c = state.shopCard;

  let payload = `https://wa.me/${c.whatsappDigits}`;
  if (mode === "website") {
    payload = c.websiteUrl;
  } else if (mode === "maps") {
    payload = c.googleMapsUrl;
  } else if (mode === "vcard") {
    payload = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${c.ownerName} - ${c.businessName}`,
      `ORG:${c.businessName}`,
      `TITLE:${c.ownerTitle}`,
      `TEL;TYPE=WORK:${c.phoneE164}`,
      `TEL;TYPE=CELL:+${c.whatsappDigits}`,
      `EMAIL:${c.email}`,
      `ADR:;;${c.streetAddress};${c.city};${c.state};${c.postalCode};IN`,
      `URL:${c.websiteUrl}`,
      "END:VCARD",
    ].join("\n");
  }

  const svg = await QRCode.toString(payload, {
    type: "svg",
    margin: 1,
    width: 240,
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}

