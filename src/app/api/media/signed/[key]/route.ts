import { NextRequest, NextResponse } from "next/server";
import { readPrivateUploadObject, verifySignedMediaParams } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const { key } = await context.params;
  if (key.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Private documents require admin authentication" }, { status: 403 });
  }

  const exp = req.nextUrl.searchParams.get("exp");
  const sig = req.nextUrl.searchParams.get("sig");

  if (!verifySignedMediaParams(key, exp, sig)) {
    return NextResponse.json({ error: "Signed URL expired or invalid" }, { status: 403 });
  }

  const obj = await readPrivateUploadObject(key, false);
  if (!obj) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(obj.buffer), {
    status: 200,
    headers: {
      "Content-Type": obj.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
      "Content-Disposition": "inline",
    },
  });
}
