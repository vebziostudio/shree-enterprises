import crypto from "node:crypto";
import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { appendAuditLog, mutateCmsState, readCmsState } from "@/lib/db";
import { revalidatePublicSite } from "@/lib/revalidate";
import { sanitizePlainText } from "@/lib/sanitize";
import { generateProductSeo } from "@/lib/product-seo";
import { downloadAndStoreExternalImage } from "@/lib/image-finder";
import {
  moveDuplicateProductsToRecycleBin,
  purgeExpiredRecycleBinProducts,
} from "@/lib/product-dedupe";
import {
  buildDefaultAltText,
  buildShortDescription,
  escapeCsvCell,
  inferCategoryId,
  mapSpreadsheetHeaders,
  matchBrandSlug,
  parseCsvText,
  parsePriceInr,
  parseStockStatus,
} from "@/lib/product-extractor";
import type { PricingMode, ProductRecord, ShortCategoryId, StockStatus } from "@/lib/types";

const MAX_SHEET_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_IMPORT_ROWS = 200;

const importRowSchema = z.object({
  name: z.string().trim().min(2).max(140),
  brandSlug: z.string().trim().min(1).max(80),
  categoryId: z.enum(["computers", "hardware", "networking", "software"]),
  shortDescription: z.string().trim().min(4).max(260),
  fullDescription: z.string().trim().max(3000).optional(),
  specs: z.record(z.string().trim().max(80), z.string().trim().max(240)).optional(),
  pricingMode: z.enum(["call_for_price", "range", "fixed"]).default("call_for_price"),
  priceInr: z.number().min(0).max(50_000_000).nullable().optional(),
  stockStatus: z.enum(["in_stock", "limited", "on_order", "out_of_stock"]).default("in_stock"),
  imageUrl: z.string().trim().max(1000).optional(),
  altText: z.string().trim().max(260).optional(),
  seoTitle: z.string().trim().max(80).optional(),
  seoDescription: z.string().trim().max(180).optional(),
  isFeatured: z.boolean().optional(),
});

const commitSchema = z.object({
  rows: z.array(importRowSchema).min(1).max(MAX_IMPORT_ROWS),
  duplicateStrategy: z.enum(["skip", "update", "create"]).default("skip"),
  defaultActive: z.boolean().default(true),
  fetchExternalImages: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, "catalog:read");
  if (!auth.ok) return auth.response;

  const isExport = req.nextUrl.searchParams.get("export") === "true";
  const format = req.nextUrl.searchParams.get("format") || "xlsx";

  if (isExport) {
    const state = await readCmsState();
    const products = state.products.filter((p) => !p.deletedAt);
    const headers = [
      "Product Name",
      "Brand",
      "Category",
      "Stock Status",
      "Price INR",
      "Short Description",
      "Full Description",
      "Image URL",
      "Alt Text",
      "SEO Title",
      "SEO Description",
      "Featured",
      "Active",
      "Specs",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...products.map((p) =>
        [
          p.name,
          p.brandSlug,
          p.categoryId,
          p.stockStatus,
          p.priceInr ?? "",
          p.shortDescription,
          p.fullDescription,
          p.imageUrl,
          p.altText,
          p.seoTitle,
          p.seoDescription,
          p.isFeatured ? "Yes" : "No",
          p.isActive ? "Yes" : "No",
          Object.entries(p.specs || {})
            .map(([k, v]) => `${k}: ${v}`)
            .join(" | "),
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="shree-products-export.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Sample template download (.xlsx or .csv)
  const sampleRows = [
    {
      name: "Dell Inspiron 15 3520 Laptop",
      brand: "Dell",
      category: "computers",
      stock: "in_stock",
      price: 49990,
      shortDesc: "15.6-inch FHD laptop with Intel Core i5, 16GB RAM, and 512GB NVMe SSD.",
      processor: "Intel Core i5-1235U",
      ram: "16GB DDR4",
      storage: "512GB NVMe SSD",
      display: "15.6 FHD 120Hz",
      warranty: "1 Year Onsite",
      imageUrl: "",
    },
    {
      name: "Kingston NV3 1TB NVMe SSD",
      brand: "Kingston",
      category: "hardware",
      stock: "in_stock",
      price: 5400,
      shortDesc: "Fast PCIe 4.0 M.2 NVMe solid-state drive for laptops and desktops.",
      processor: "",
      ram: "",
      storage: "1TB PCIe 4.0 NVMe",
      display: "",
      warranty: "3 Years Official",
      imageUrl: "",
    },
    {
      name: "D-Link DIR-825 Dual-Band Wi-Fi Router",
      brand: "D-Link",
      category: "networking",
      stock: "limited",
      price: 2450,
      shortDesc: "AC1200 Gigabit dual-band wireless router for offices and homes.",
      processor: "",
      ram: "",
      storage: "",
      display: "",
      warranty: "3 Years Official",
      imageUrl: "",
    },
    {
      name: "Microsoft 365 Personal (1 Year)",
      brand: "Microsoft",
      category: "software",
      stock: "in_stock",
      price: "",
      shortDesc: "Genuine 1-year subscription with Word, Excel, PowerPoint, and OneDrive.",
      processor: "",
      ram: "",
      storage: "1TB OneDrive",
      display: "",
      warranty: "Official License",
      imageUrl: "",
    },
  ];

  if (format === "csv") {
    const headers = [
      "Product Name",
      "Brand",
      "Category",
      "Stock Status",
      "Price INR",
      "Short Description",
      "Processor",
      "RAM",
      "Storage",
      "Display",
      "Warranty",
      "Image URL",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...sampleRows.map((r) =>
        [
          r.name,
          r.brand,
          r.category,
          r.stock,
          r.price,
          r.shortDesc,
          r.processor,
          r.ram,
          r.storage,
          r.display,
          r.warranty,
          r.imageUrl,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="shree-product-template.csv"`,
      },
    });
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Products");
  sheet.columns = [
    { header: "Product Name", key: "name", width: 32 },
    { header: "Brand", key: "brand", width: 14 },
    { header: "Category", key: "category", width: 14 },
    { header: "Stock Status", key: "stock", width: 14 },
    { header: "Price INR", key: "price", width: 12 },
    { header: "Short Description", key: "shortDesc", width: 46 },
    { header: "Processor", key: "processor", width: 22 },
    { header: "RAM", key: "ram", width: 14 },
    { header: "Storage", key: "storage", width: 18 },
    { header: "Display", key: "display", width: 16 },
    { header: "Warranty", key: "warranty", width: 16 },
    { header: "Image URL", key: "imageUrl", width: 28 },
  ];
  sheet.getRow(1).font = { bold: true };
  for (const r of sampleRows) sheet.addRow(r);
  const buffer = await workbook.xlsx.writeBuffer();

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="shree-product-template.xlsx"`,
    },
  });
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    if ("text" in val && typeof (val as { text?: unknown }).text === "string") {
      return (val as { text: string }).text.trim();
    }
    if ("result" in val) {
      return String((val as { result?: unknown }).result ?? "").trim();
    }
    if ("richText" in val && Array.isArray((val as { richText?: unknown[] }).richText)) {
      return (val as { richText: { text?: string }[] }).richText
        .map((r) => r.text || "")
        .join("")
        .trim();
    }
  }
  return String(val).trim();
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, "catalog:write");
  if (!auth.ok) return auth.response;

  const contentType = (req.headers.get("content-type") || "").toLowerCase();

  // Mode A: Parse uploaded .xlsx or .csv file into preview rows
  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please upload an .xlsx or .csv file." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_SHEET_BYTES) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const fileName = file.name.toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());
    let tableRows: string[][] = [];

    if (fileName.endsWith(".csv")) {
      tableRows = parseCsvText(buffer.toString("utf8"));
    } else if (fileName.endsWith(".xlsx")) {
      try {
        const workbook = new ExcelJS.Workbook();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await workbook.xlsx.load(buffer as any);
        const sheet = workbook.worksheets[0];
        if (!sheet) {
          return NextResponse.json({ error: "Excel workbook has no worksheets." }, { status: 400 });
        }
        sheet.eachRow({ includeEmpty: false }, (row) => {
          const values = Array.isArray(row.values) ? row.values.slice(1) : [];
          const mapped = values.map(cellToString);
          if (mapped.some((c) => c !== "")) tableRows.push(mapped);
        });
      } catch {
        return NextResponse.json(
          { error: "Could not read Excel file. Make sure it is a valid .xlsx workbook." },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        { error: "Unsupported format. Upload an .xlsx or .csv file." },
        { status: 400 }
      );
    }

    if (tableRows.length < 2) {
      return NextResponse.json(
        { error: "Spreadsheet must include a header row and at least 1 product row." },
        { status: 400 }
      );
    }

    const headers = tableRows[0];
    const mappings = mapSpreadsheetHeaders(headers);
    const dataRows = tableRows.slice(1, MAX_IMPORT_ROWS + 1);
    const truncated = tableRows.length - 1 > MAX_IMPORT_ROWS;

    const state = await readCmsState();
    const activeBrands = state.brands.filter((b) => !b.deletedAt);
    const existingKeys = new Set(
      state.products
        .filter((p) => !p.deletedAt)
        .map((p) => `${p.name.trim().toLowerCase()}::${p.brandSlug.toLowerCase()}`)
    );

    const previewRows = dataRows.map((cells, idx) => {
      let name = "";
      let rawBrand = "";
      let rawCategory = "";
      let shortDesc = "";
      let fullDesc = "";
      let rawPrice = "";
      let rawStock = "";
      let imageUrl = "";
      let altText = "";
      let seoTitle = "";
      let seoDescription = "";
      let isFeatured = false;
      const specs: Record<string, string> = {};

      for (let c = 0; c < mappings.length; c++) {
        const val = sanitizePlainText(cells[c] || "");
        if (!val) continue;
        const m = mappings[c];
        switch (m.field) {
          case "name":
            if (!name) name = val;
            break;
          case "brand":
            if (!rawBrand) rawBrand = val;
            break;
          case "category":
            if (!rawCategory) rawCategory = val;
            break;
          case "shortDescription":
            if (!shortDesc) shortDesc = val;
            break;
          case "fullDescription":
            if (!fullDesc) fullDesc = val;
            break;
          case "priceInr":
            if (!rawPrice) rawPrice = val;
            break;
          case "stockStatus":
            if (!rawStock) rawStock = val;
            break;
          case "imageUrl":
            if (!imageUrl && (/^https?:\/\//i.test(val) || val.startsWith("/"))) {
              imageUrl = val;
            }
            break;
          case "altText":
            if (!altText) altText = val;
            break;
          case "seoTitle":
            if (!seoTitle) seoTitle = val;
            break;
          case "seoDescription":
            if (!seoDescription) seoDescription = val;
            break;
          case "isFeatured":
            isFeatured = /^(yes|true|1|featured)$/i.test(val);
            break;
          case "spec":
            if (m.specKey && Object.keys(specs).length < 18) {
              specs[m.specKey] = val.slice(0, 220);
            }
            break;
        }
      }

      const brandSlug = matchBrandSlug(`${rawBrand} ${name}`, activeBrands);
      const brandObj = activeBrands.find((b) => b.slug === brandSlug);
      const categoryId: ShortCategoryId = inferCategoryId(
        `${rawCategory} ${name} ${shortDesc} ${fullDesc}`,
        rawCategory
      );
      const catObj = state.categories.find((c) => c.id === categoryId);
      const stockStatus: StockStatus = parseStockStatus(rawStock);
      const priceInr = parsePriceInr(rawPrice);
      const pricingMode: PricingMode = priceInr ? "fixed" : "call_for_price";
      const cleanShort = buildShortDescription(name || "Product", shortDesc || fullDesc, specs);
      const cleanFull = (fullDesc || cleanShort).slice(0, 2800);
      const cleanAlt = altText || buildDefaultAltText(name || "Product", brandObj?.name);

      const seo = generateProductSeo({
        name: name || "",
        brandName: brandObj?.name || brandSlug,
        brandSlug,
        categoryId,
        categorySlug: catObj?.slug,
        categoryName: catObj?.name,
        shortDescription: cleanShort,
        fullDescription: cleanFull,
        specs,
        isFeatured,
      });

      const warnings: string[] = [];
      const errors: string[] = [];
      if (!name || name.length < 2) errors.push("Missing Product Name.");
      if (!imageUrl) warnings.push("No image URL — placeholder will be used.");
      const isDuplicate =
        Boolean(name) && existingKeys.has(`${name.trim().toLowerCase()}::${brandSlug.toLowerCase()}`);
      if (isDuplicate) warnings.push("Matches an existing product.");

      return {
        rowIndex: idx + 2,
        name: name.slice(0, 140),
        brandSlug,
        categoryId,
        shortDescription: cleanShort.slice(0, 260),
        fullDescription: cleanFull,
        specs,
        pricingMode,
        priceInr,
        stockStatus,
        imageUrl,
        altText: cleanAlt.slice(0, 260),
        seoTitle: (seoTitle || seo.seoTitle).slice(0, 80),
        seoDescription: (seoDescription || seo.seoDescription).slice(0, 180),
        isFeatured,
        isDuplicate,
        warnings,
        errors,
      };
    });

    return NextResponse.json({
      ok: true,
      fileName: file.name,
      headers,
      mappings,
      truncated,
      rows: previewRows,
    });
  }

  // Mode B: Commit confirmed preview rows into CMS
  const rawBody = await req.json().catch(() => null);
  const parsed = commitSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid import batch payload." },
      { status: 400 }
    );
  }

  const { rows, duplicateStrategy, defaultActive, fetchExternalImages } = parsed.data;
  const resolvedRows = await Promise.all(
    rows.map(async (r) => {
      let finalImg = r.imageUrl || "";
      if (
        fetchExternalImages &&
        finalImg &&
        /^https?:\/\//i.test(finalImg) &&
        !finalImg.includes("/api/media/signed/")
      ) {
        try {
          const stored = await downloadAndStoreExternalImage(finalImg, r.name);
          finalImg = stored.desktopUrl;
        } catch {
          finalImg = "";
        }
      }
      return { ...r, finalImg };
    })
  );

  const summary = await mutateCmsState((draft) => {
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const failed: { name: string; reason: string }[] = [];

    for (const r of resolvedRows) {
      const cleanName = sanitizePlainText(r.name);
      if (!cleanName || cleanName.length < 2) {
        failed.push({ name: r.name || "(blank)", reason: "Invalid product name" });
        continue;
      }

      const brandSlug = sanitizePlainText(r.brandSlug);
      const brandObj = draft.brands.find((b) => b.slug === brandSlug);
      const catObj = draft.categories.find((c) => c.id === r.categoryId);
      const existingIdx = draft.products.findIndex(
        (p) =>
          !p.deletedAt &&
          p.name.trim().toLowerCase() === cleanName.toLowerCase() &&
          p.brandSlug.toLowerCase() === brandSlug.toLowerCase()
      );

      if (existingIdx !== -1 && duplicateStrategy === "skip") {
        skipped++;
        continue;
      }

      const cleanSpecs: Record<string, string> = {};
      for (const [k, v] of Object.entries(r.specs || {})) {
        const ck = sanitizePlainText(k);
        const cv = sanitizePlainText(v);
        if (ck && cv) cleanSpecs[ck] = cv;
      }

      const shortDesc = sanitizePlainText(r.shortDescription);
      const fullDesc = sanitizePlainText(r.fullDescription || shortDesc);
      const autoSeo = generateProductSeo({
        name: cleanName,
        brandName: brandObj?.name || brandSlug,
        brandSlug,
        categoryId: r.categoryId,
        categorySlug: catObj?.slug,
        categoryName: catObj?.name,
        shortDescription: shortDesc,
        fullDescription: fullDesc,
        specs: cleanSpecs,
        isFeatured: Boolean(r.isFeatured),
      });

      const safeImage =
        r.finalImg && (r.finalImg.startsWith("/") || /^https:\/\//i.test(r.finalImg))
          ? r.finalImg
          : "/assets/media/desktop-computers.webp";

      if (existingIdx !== -1 && duplicateStrategy === "update") {
        const before = draft.products[existingIdx];
        draft.products[existingIdx] = {
          ...before,
          categoryId: r.categoryId,
          shortDescription: shortDesc,
          fullDescription: fullDesc,
          specs: Object.keys(cleanSpecs).length > 0 ? cleanSpecs : before.specs,
          pricingMode: r.pricingMode,
          priceInr: r.priceInr ?? before.priceInr,
          stockStatus: r.stockStatus,
          imageUrl: r.finalImg ? safeImage : before.imageUrl,
          altText: sanitizePlainText(r.altText || before.altText || cleanName),
          seoTitle: r.seoTitle?.trim() ? sanitizePlainText(r.seoTitle) : autoSeo.seoTitle,
          seoDescription: r.seoDescription?.trim()
            ? sanitizePlainText(r.seoDescription)
            : autoSeo.seoDescription,
          linkedPagePaths: autoSeo.linkedPagePaths,
          updatedAt: new Date().toISOString(),
        };
        updated++;
        continue;
      }

      const slug =
        cleanName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `product-${Date.now()}`;

      const record: ProductRecord = {
        id: `prod-${crypto.randomUUID().slice(0, 8)}`,
        slug,
        name: cleanName,
        brandSlug,
        categoryId: r.categoryId,
        shortDescription: shortDesc,
        fullDescription: fullDesc,
        specs: cleanSpecs,
        useCases: [],
        pricingMode: r.pricingMode,
        priceInr: r.priceInr ?? null,
        priceMaxInr: null,
        stockStatus: r.stockStatus,
        imageUrl: safeImage,
        altText: sanitizePlainText(r.altText || buildDefaultAltText(cleanName, brandObj?.name)),
        seoTitle: r.seoTitle?.trim() ? sanitizePlainText(r.seoTitle) : autoSeo.seoTitle,
        seoDescription: r.seoDescription?.trim()
          ? sanitizePlainText(r.seoDescription)
          : autoSeo.seoDescription,
        linkedPagePaths: autoSeo.linkedPagePaths,
        isFeatured: Boolean(r.isFeatured),
        sortOrder: draft.products.length + 1,
        isActive: defaultActive,
        deletedAt: null,
        updatedAt: new Date().toISOString(),
      };
      draft.products.push(record);
      created++;
    }

    // Auto-purge expired (>30 days) Recycle Bin items and move any exact duplicates to Recycle Bin
    const purgeRes = purgeExpiredRecycleBinProducts(draft.products);
    if (purgeRes.purged.length > 0) {
      draft.products = purgeRes.kept;
    }
    const dedupeRes = moveDuplicateProductsToRecycleBin(draft.products);

    appendAuditLog(draft, {
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      action: "create",
      entityType: "product_bulk",
      entityId: "import",
      summary: `Bulk import: ${created} created, ${updated} updated, ${skipped} skipped, ${dedupeRes.movedCount} duplicate(s) moved to 30-day Recycle Bin`,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
      outcome: "success",
    });

    return {
      created,
      updated,
      skipped,
      recycledDuplicates: dedupeRes.movedCount,
      failed,
      products: draft.products.filter((p) => !p.deletedAt),
      archivedProducts: draft.products.filter((p) => Boolean(p.deletedAt)),
    };
  });

  revalidatePublicSite();
  return NextResponse.json({ ok: true, ...summary });
}

