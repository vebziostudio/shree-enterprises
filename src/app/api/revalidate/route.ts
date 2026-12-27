import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePublicSite } from "@/lib/revalidate";

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-revalidate-secret") || "";
  const expected = process.env.REVALIDATE_SECRET || "";
  if (!expected || !secret) {
    return NextResponse.json({ error: "Invalid revalidation secret" }, { status: 401 });
  }
  const a = Buffer.from(secret);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid revalidation secret" }, { status: 401 });
  }
  revalidatePublicSite();
  return NextResponse.json({ ok: true, revalidatedAt: new Date().toISOString() });
}
