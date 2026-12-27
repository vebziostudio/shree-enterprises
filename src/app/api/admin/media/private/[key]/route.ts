import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { readPrivateUploadObject } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const auth = await requireApiAuth(req, "trust_badges:read", { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const { key } = await context.params;
  const obj = await readPrivateUploadObject(key, true);
  if (!obj) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(obj.buffer), {
    status: 200,
    headers: {
      "Content-Type": obj.contentType,
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Disposition": "inline",
    },
  });
}

