import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { readCmsState } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseProductDescriptionText } from "@/lib/product-extractor";
import { fetchAndExtractProductFromUrl } from "@/lib/product-url-fetcher";
import { generateProductSeo } from "@/lib/product-seo";
import { captureScrubbedError } from "@/lib/error-tracker";

const extractSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("text"),
    text: z.string().trim().min(4, "Paste product details first.").max(20_000),
  }),
  z.object({
    mode: z.literal("url"),
    url: z.string().trim().url("Enter a valid product URL.").max(1000),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "catalog:write");
  if (!auth.ok) return auth.response;

  const rate = checkRateLimit({
    key: `catalog-extract:${auth.session.userId}`,
    maxHits: 40,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many extraction requests. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = extractSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid extract request." },
      { status: 400 }
    );
  }

  const state = await readCmsState();
  const activeBrands = state.brands.filter((b) => !b.deletedAt);

  try {
    let draft;
    let sourceUrl: string | undefined;

    if (parsed.data.mode === "url") {
      const result = await fetchAndExtractProductFromUrl(parsed.data.url, activeBrands);
      draft = result.draft;
      sourceUrl = result.sourceUrl;
    } else {
      draft = parseProductDescriptionText(parsed.data.text, activeBrands);
    }

    const brandObj = activeBrands.find((b) => b.slug === draft.brandSlug);
    const catObj = state.categories.find((c) => c.id === draft.categoryId);
    const seo = generateProductSeo({
      name: draft.name,
      brandName: brandObj?.name || draft.brandSlug,
      brandSlug: draft.brandSlug,
      categoryId: draft.categoryId,
      categorySlug: catObj?.slug,
      categoryName: catObj?.name,
      shortDescription: draft.shortDescription,
      fullDescription: draft.fullDescription,
      specs: draft.specs,
      isFeatured: draft.isFeatured,
    });

    return NextResponse.json({
      ok: true,
      mode: parsed.data.mode,
      sourceUrl,
      draft,
      seo,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not extract product information.";
    await captureScrubbedError(err, {
      route: "/api/admin/catalog/extract",
      action: parsed.data.mode,
    });
    return NextResponse.json({ error: msg }, { status: 422 });
  }
}

