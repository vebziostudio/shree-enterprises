import { NextResponse } from "next/server";
import { readCmsState } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readCmsState();
  const c = state.shopCard;

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${c.ownerName.split(" ").slice(-1)[0] || c.ownerName};${c.ownerName.split(" ")[0] || ""};;;`,
    `FN:${c.ownerName} - ${c.businessName}`,
    `ORG:${c.businessName}`,
    `TITLE:${c.ownerTitle}`,
    `TEL;TYPE=WORK,VOICE:${c.phoneE164}`,
    `TEL;TYPE=CELL,WHATSAPP:+${c.whatsappDigits}`,
    `EMAIL;TYPE=INTERNET:${c.email}`,
    `ADR;TYPE=WORK:;;${c.streetAddress};${c.city};${c.state};${c.postalCode};India`,
    `URL:${c.websiteUrl}`,
    `NOTE:${c.tagline}`,
    "END:VCARD",
  ];

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": 'attachment; filename="Shree-Enterprises-Amit-Gadgil.vcf"',
      "Cache-Control": "no-cache",
    },
  });
}

