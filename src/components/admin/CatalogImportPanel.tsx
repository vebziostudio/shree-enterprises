"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Globe,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import type {
  BrandRecord,
  CategoryRecord,
  PricingMode,
  ProductRecord,
  ShortCategoryId,
  StockStatus,
} from "@/lib/types";

export interface ExtractedDraftPayload {
  name: string;
  brandSlug: string;
  categoryId: ShortCategoryId;
  shortDescription: string;
  fullDescription: string;
  specs: Record<string, string>;
  pricingMode: PricingMode;
  priceInr: number | null;
  stockStatus: StockStatus;
  imageUrl: string;
  imageCandidates?: string[];
  altText: string;
  isFeatured: boolean;
  warnings?: string[];
}

interface PreviewImportRow extends ExtractedDraftPayload {
  rowIndex: number;
  seoTitle: string;
  seoDescription: string;
  isDuplicate: boolean;
  warnings: string[];
  errors: string[];
}

export function CatalogImportPanel({
  mode,
  brands,
  categories,
  onApplyDraft,
  onBulkImported,
  onMessage,
  onError,
}: {
  mode: "url" | "excel" | "paste";
  brands: BrandRecord[];
  categories: CategoryRecord[];
  onApplyDraft: (draft: ExtractedDraftPayload, seo?: { seoTitle?: string; seoDescription?: string }) => void;
  onBulkImported: (
    products: ProductRecord[],
    summaryText: string,
    archivedProducts?: ProductRecord[]
  ) => void;
  onMessage: (msg: string) => void;
  onError: (err: string) => void;
}) {
  // URL Import state
  const [productUrl, setProductUrl] = useState("");
  const [fetchingUrl, setFetchingUrl] = useState(false);

  // Paste Description state
  const [pasteText, setPasteText] = useState("");
  const [extractingText, setExtractingText] = useState(false);

  // Excel / CSV Bulk Import state
  const [parsingSheet, setParsingSheet] = useState(false);
  const [committingSheet, setCommittingSheet] = useState(false);
  const [sheetFileName, setSheetFileName] = useState<string | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewImportRow[]>([]);
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [duplicateStrategy, setDuplicateStrategy] = useState<"skip" | "update" | "create">("skip");
  const [defaultActive, setDefaultActive] = useState(true);
  const [fetchExternalImages, setFetchExternalImages] = useState(false);
  const [truncatedNotice, setTruncatedNotice] = useState(false);

  const handleFetchUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productUrl.trim()) return;
    setFetchingUrl(true);
    onError("");
    try {
      const res = await adminFetch("/api/admin/catalog/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "url", url: productUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Could not fetch product details from that URL.");
        return;
      }
      onApplyDraft(data.draft, data.seo);
      const warnCount = data.draft?.warnings?.length || 0;
      onMessage(
        `Fetched "${data.draft.name}" from URL and auto-filled form & SEO.${
          warnCount > 0 ? ` (${warnCount} note(s) to review.)` : ""
        }`
      );
    } catch {
      onError("Network error while fetching product URL.");
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleExtractPaste = async () => {
    if (!pasteText.trim()) return;
    setExtractingText(true);
    onError("");
    try {
      const res = await adminFetch("/api/admin/catalog/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "text", text: pasteText.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Could not extract details from pasted text.");
        return;
      }
      onApplyDraft(data.draft, data.seo);
      onMessage(`Extracted "${data.draft.name}" and filled the form + SEO automatically.`);
    } catch {
      onError("Network error while parsing description.");
    } finally {
      setExtractingText(false);
    }
  };

  const handleSheetUpload = async (file: File) => {
    setParsingSheet(true);
    onError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await adminFetch("/api/admin/catalog/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Could not parse spreadsheet.");
        return;
      }
      const rows = (data.rows || []) as PreviewImportRow[];
      setSheetFileName(data.fileName || file.name);
      setPreviewRows(rows);
      setTruncatedNotice(Boolean(data.truncated));
      setSelectedRows(
        rows.filter((r) => r.errors.length === 0).map((r) => r.rowIndex)
      );
      onMessage(`Loaded ${rows.length} product row(s) from ${file.name}. Review below before importing.`);
    } catch {
      onError("Network error while reading spreadsheet.");
    } finally {
      setParsingSheet(false);
    }
  };

  const handleCommitImport = async () => {
    const chosen = previewRows.filter(
      (r) => selectedRows.includes(r.rowIndex) && r.errors.length === 0
    );
    if (chosen.length === 0) {
      onError("Select at least one valid product row to import.");
      return;
    }
    setCommittingSheet(true);
    onError("");
    try {
      const res = await adminFetch("/api/admin/catalog/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: chosen.map((r) => ({
            name: r.name,
            brandSlug: r.brandSlug,
            categoryId: r.categoryId,
            shortDescription: r.shortDescription,
            fullDescription: r.fullDescription,
            specs: r.specs,
            pricingMode: r.pricingMode,
            priceInr: r.priceInr,
            stockStatus: r.stockStatus,
            imageUrl: r.imageUrl,
            altText: r.altText,
            seoTitle: r.seoTitle,
            seoDescription: r.seoDescription,
            isFeatured: r.isFeatured,
          })),
          duplicateStrategy,
          defaultActive,
          fetchExternalImages,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Bulk import failed.");
        return;
      }
      const recycledText =
        data.recycledDuplicates > 0
          ? `, ${data.recycledDuplicates} duplicate(s) auto-moved to 30-day Recycle Bin`
          : "";
      const summaryText = `Import complete: ${data.created} added, ${data.updated} updated, ${data.skipped} skipped${recycledText}.`;
      onBulkImported(data.products, summaryText, data.archivedProducts);
      setPreviewRows([]);
      setSelectedRows([]);
      setSheetFileName(null);
    } catch {
      onError("Network error while importing products.");
    } finally {
      setCommittingSheet(false);
    }
  };

  const updatePreviewRow = (rowIndex: number, patch: Partial<PreviewImportRow>) => {
    setPreviewRows((prev) =>
      prev.map((r) => (r.rowIndex === rowIndex ? { ...r, ...patch } : r))
    );
  };

  if (mode === "url") {
    return (
      <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-bold text-slate-900">Import Product from URL</p>
            <p className="mt-0.5 text-slate-600">
              Paste a product page link (Dell, HP, Lenovo, D-Link, distributor site) to automatically pull name, description, specs, HD image candidates &amp; SEO into the form below.
            </p>
            <form onSubmit={handleFetchUrl} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                required
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://www.dell.com/en-in/shop/..."
                className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <button
                type="submit"
                disabled={fetchingUrl}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#c62828] px-4 text-xs font-bold text-white hover:bg-[#b71c1c] disabled:opacity-60"
              >
                {fetchingUrl ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Fetching...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Fetch &amp; Fill Form</span>
                  </>
                )}
              </button>
            </form>
            <p className="mt-2 text-[11px] text-slate-500">
              Tip: Some sites like Amazon or Flipkart block automated requests. If blocked, copy the text and switch to <strong>Paste Description</strong>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "paste") {
    return (
      <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <ClipboardPaste className="mt-0.5 h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-bold text-slate-900">Paste Supplier / WhatsApp Description</p>
            <p className="mt-0.5 text-slate-600">
              Paste raw product details or spec sheets — automatically extracts Product Name, Brand, Category, Specs, Price, Short/Full Description &amp; SEO.
            </p>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Example:\nDell Inspiron 15 3520 Laptop\nProcessor: Intel Core i5-1235U\nRAM: 16GB DDR4\nStorage: 512GB NVMe SSD\nDisplay: 15.6" FHD 120Hz\nPrice: ₹49,990\nWarranty: 1 Year Onsite`}
              className="mt-3 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed"
            />
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                disabled={extractingText || !pasteText.trim()}
                onClick={handleExtractPaste}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#c62828] px-4 text-xs font-bold text-white hover:bg-[#b71c1c] disabled:opacity-60"
              >
                {extractingText ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Extracting...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Extract &amp; Fill Form</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[#c62828]" aria-hidden="true" />
          <div>
            <p className="font-bold text-slate-900">Bulk Import from Excel / CSV</p>
            <p className="mt-0.5 text-slate-600">
              Upload `.xlsx` or `.csv` (up to 200 rows, max 5 MB). Columns, Brand, Category, Specs &amp; SEO auto-match before you review and publish.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/catalog/import?format=xlsx"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 font-bold text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sample .xlsx</span>
          </a>
          <a
            href="/api/admin/catalog/import?format=csv"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 font-bold text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sample .csv</span>
          </a>
        </div>
      </div>

      <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-6 text-center transition hover:border-[#c62828]">
        {parsingSheet ? (
          <Loader2 className="h-6 w-6 animate-spin text-[#c62828]" aria-hidden="true" />
        ) : (
          <Upload className="h-6 w-6 text-slate-500" aria-hidden="true" />
        )}
        <span className="mt-2 font-bold text-slate-800">
          {parsingSheet
            ? "Reading spreadsheet..."
            : sheetFileName
              ? `Loaded: ${sheetFileName} (click to replace)`
              : "Click to choose .xlsx or .csv file"}
        </span>
        <span className="mt-0.5 text-[11px] text-slate-500">
          Auto-maps headers like Product Name, Brand, Category, Price, RAM, Processor, Warranty, Image URL
        </span>
        <input
          type="file"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleSheetUpload(f);
            e.target.value = "";
          }}
        />
      </label>

      {truncatedNotice && (
        <p className="mt-2 rounded-lg bg-amber-100 px-3 py-1.5 font-semibold text-amber-900">
          Only the first 200 rows were loaded. Split larger files into smaller batches.
        </p>
      )}

      {previewRows.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                <span>Duplicates:</span>
                <select
                  value={duplicateStrategy}
                  onChange={(e) =>
                    setDuplicateStrategy(e.target.value as "skip" | "update" | "create")
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                >
                  <option value="skip">Skip existing</option>
                  <option value="update">Update existing</option>
                  <option value="create">Add as new</option>
                </select>
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={defaultActive}
                  onChange={(e) => setDefaultActive(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Publish Active</span>
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={fetchExternalImages}
                  onChange={(e) => setFetchExternalImages(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Download &amp; optimize Image URLs</span>
              </label>
            </div>
            <button
              type="button"
              disabled={committingSheet || selectedRows.length === 0}
              onClick={handleCommitImport}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[#c62828] px-4 font-bold text-white hover:bg-[#b71c1c] disabled:opacity-60"
            >
              {committingSheet ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Importing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Import Selected ({selectedRows.length})</span>
                </>
              )}
            </button>
          </div>

          <div className="max-h-96 overflow-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[760px] text-left text-[11px]">
              <thead className="sticky top-0 bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-2">
                    <input
                      type="checkbox"
                      aria-label="Select all valid rows"
                      checked={
                        selectedRows.length > 0 &&
                        selectedRows.length ===
                          previewRows.filter((r) => r.errors.length === 0).length
                      }
                      onChange={(e) =>
                        setSelectedRows(
                          e.target.checked
                            ? previewRows.filter((r) => r.errors.length === 0).map((r) => r.rowIndex)
                            : []
                        )
                      }
                    />
                  </th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Product Name</th>
                  <th className="p-2">Brand</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Price</th>
                  <th className="p-2">Specs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row) => {
                  const hasErr = row.errors.length > 0;
                  const hasWarn = row.warnings.length > 0;
                  return (
                    <tr key={row.rowIndex} className={hasErr ? "bg-red-50/60" : ""}>
                      <td className="p-2">
                        <input
                          type="checkbox"
                          disabled={hasErr}
                          checked={selectedRows.includes(row.rowIndex)}
                          onChange={(e) =>
                            setSelectedRows((prev) =>
                              e.target.checked
                                ? [...prev, row.rowIndex]
                                : prev.filter((id) => id !== row.rowIndex)
                            )
                          }
                        />
                      </td>
                      <td className="p-2">
                        {hasErr ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-700" title={row.errors.join(" ")}>
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Error
                          </span>
                        ) : hasWarn ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800" title={row.warnings.join(" ")}>
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            {row.isDuplicate ? "Duplicate" : "Review"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Ready
                          </span>
                        )}
                      </td>
                      <td className="p-2">
                        <input
                          value={row.name}
                          onChange={(e) => updatePreviewRow(row.rowIndex, { name: e.target.value })}
                          className="w-full rounded border border-slate-200 px-2 py-1 font-semibold"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={row.brandSlug}
                          onChange={(e) =>
                            updatePreviewRow(row.rowIndex, { brandSlug: e.target.value })
                          }
                          className="rounded border border-slate-200 bg-white px-1.5 py-1"
                        >
                          {brands.map((b) => (
                            <option key={b.slug} value={b.slug}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <select
                          value={row.categoryId}
                          onChange={(e) =>
                            updatePreviewRow(row.rowIndex, {
                              categoryId: e.target.value as ShortCategoryId,
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-1.5 py-1"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2 font-semibold text-slate-700">
                        {row.priceInr ? `₹${row.priceInr}` : "Call"}
                      </td>
                      <td className="p-2 text-slate-500">
                        {Object.keys(row.specs).length} spec(s)
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

