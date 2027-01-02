import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { appendAuditLog, mutateCmsState } from "@/lib/db";
import {
  downloadAndStoreExternalImage,
  searchHdProductImages,
} from "@/lib/image-finder";
import { captureScrubbedError } from "@/lib/error-tracker";

const imageActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("search"),
    query: z.string().trim().min(2, "Enter a product name to search.").max(140),
  }),
  z.object({
    action: z.literal("fetch_store"),
    url: z.string().trim().url("Enter a valid image URL.").max(1000),
    hintName: z.string().trim().max(100).optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "media:upload");
  if (!auth.ok) return auth.response;

  const rate = checkRateLimit({
    key: `catalog-images:${auth.session.userId}`,
    maxHits: 40,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Image lookup limit reached. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = imageActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid image request." },
      { status: 400 }
    );
  }

  try {
    if (parsed.data.action === "search") {
      const searchRes = await searchHdProductImages(parsed.data.query);
      return NextResponse.json({ ok: true, ...searchRes });
    }

    const stored = await downloadAndStoreExternalImage(
      parsed.data.url,
      parsed.data.hintName || "product"
    );

    await mutateCmsState((draft) => {
      appendAuditLog(draft, {
        actorUserId: auth.session.userId,
        actorEmail: auth.session.email,
        action: "upload",
        entityType: "media",
        entityId: "external_image",
        summary: `Fetched and optimized external product image (${stored.fileSizeBytes} bytes)`,
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
        outcome: "success",
      });
    });

    return NextResponse.json({
      ok: true,
      desktopUrl: stored.desktopUrl,
      thumbnailUrl: stored.thumbnailUrl,
      width: stored.width,
      height: stored.height,
      fileSizeBytes: stored.fileSizeBytes,
      originalSizeBytes: stored.originalSizeBytes,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Image operation failed.";
    await captureScrubbedError(err, {
      route: "/api/admin/catalog/images",
      action: parsed.data.action,
    });
    return NextResponse.json({ error: msg }, { status: 422 });
  }
}

