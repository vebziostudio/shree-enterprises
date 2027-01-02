"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Globe,
  Package,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  CatalogImportPanel,
  type ExtractedDraftPayload,
} from "@/components/admin/CatalogImportPanel";
import { ProductImagePicker } from "@/components/admin/ProductImagePicker";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { PaginationBar } from "@/components/admin/ui/PaginationBar";
import { useUnsavedAutosave } from "@/components/admin/ui/useUnsavedAutosave";
import { adminFetch } from "@/lib/admin-fetch";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";
import { generateProductSeo } from "@/lib/product-seo";
import { daysLeftInRecycleBin } from "@/lib/product-dedupe";
import type {
  BrandRecord,
  CategoryRecord,
  PricingMode,
  ProductRecord,
  StockStatus,
  UserRole,
} from "@/lib/types";

interface SpecRow {
  key: string;
  value: string;
}

export function CatalogManager({
  basePath,
  role,
  userEmail,
  initialCategories,
  initialBrands,
  initialProducts,
  initialArchivedProducts = [],
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialCategories: CategoryRecord[];
  initialBrands: BrandRecord[];
  initialProducts: ProductRecord[];
  initialArchivedProducts?: ProductRecord[];
}) {
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [brands, setBrands] = useState<BrandRecord[]>(initialBrands);
  const [products, setProducts] = useState<ProductRecord[]>(initialProducts);
  const [archivedProducts, setArchivedProducts] = useState<ProductRecord[]>(
    initialArchivedProducts
  );
  const [tab, setTab] = useState<"products" | "brands">("products");
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategory, setBulkCategory] = useState<CategoryRecord["id"]>("computers");
  const [bulkStock, setBulkStock] = useState<StockStatus>("in_stock");

  // Create/Edit Product form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [brandSlug, setBrandSlug] = useState(initialBrands[0]?.slug || "dell");
  const [categoryId, setCategoryId] = useState<CategoryRecord["id"]>(
    initialCategories[0]?.id || "computers"
  );
  const [shortDescription, setShortDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [pricingMode, setPricingMode] = useState<PricingMode>("call_for_price");
  const [priceInr, setPriceInr] = useState<string>("");
  const [stockStatus, setStockStatus] = useState<StockStatus>("in_stock");
  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [linkedPagesCsv, setLinkedPagesCsv] = useState("");
  const [seoTitleEdited, setSeoTitleEdited] = useState(false);
  const [seoDescEdited, setSeoDescEdited] = useState(false);
  const [linkedPagesEdited, setLinkedPagesEdited] = useState(false);
  const [isFeatured, setIsFeatured] = useState(true);
  const [specRows, setSpecRows] = useState<SpecRow[]>([{ key: "Processor", value: "" }]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [entryMode, setEntryMode] = useState<"manual" | "url" | "excel" | "paste">("manual");
  const [urlImageCandidates, setUrlImageCandidates] = useState<string[]>([]);

  const [previewProduct, setPreviewProduct] = useState<ProductRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductRecord | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<ProductRecord | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const isDirty = Boolean(name || shortDescription || fullDescription);
  const { savedLabel, clearDraft } = useUnsavedAutosave({
    storageKey: "shree_draft_catalog_product",
    data: { name, brandSlug, categoryId, shortDescription, fullDescription, seoTitle, seoDescription },
    isDirty,
  });

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const k = p.name.trim().toLowerCase();
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return products.filter((p) => (counts.get(p.name.trim().toLowerCase()) || 0) > 1);
  }, [products]);

  const missingAltProducts = useMemo(
    () => products.filter((p) => !p.altText.trim()),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.brandSlug} ${p.categoryId} ${p.shortDescription}`.toLowerCase().includes(q)
    );
  }, [products, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / DEFAULT_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filteredProducts.slice(
    (safePage - 1) * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE
  );

  const generatedSeo = useMemo(() => {
    const brandObj = brands.find((b) => b.slug === brandSlug);
    const catObj = initialCategories.find((c) => c.id === categoryId);
    const specs: Record<string, string> = {};
    for (const row of specRows) {
      if (row.key.trim() && row.value.trim()) {
        specs[row.key.trim()] = row.value.trim();
      }
    }
    return generateProductSeo({
      name,
      brandName: brandObj?.name || brandSlug,
      brandSlug,
      categoryId,
      categorySlug: catObj?.slug,
      categoryName: catObj?.name,
      shortDescription,
      fullDescription,
      specs,
      isFeatured,
    });
  }, [
    brands,
    brandSlug,
    categoryId,
    fullDescription,
    initialCategories,
    isFeatured,
    name,
    shortDescription,
    specRows,
  ]);

  const effectiveSeoTitle = seoTitleEdited ? seoTitle : generatedSeo.seoTitle;
  const effectiveSeoDescription = seoDescEdited ? seoDescription : generatedSeo.seoDescription;
  const effectiveLinkedPagesCsv = linkedPagesEdited
    ? linkedPagesCsv
    : generatedSeo.linkedPagesCsv;

  const handleRegenerateSeo = () => {
    setSeoTitleEdited(false);
    setSeoDescEdited(false);
    setLinkedPagesEdited(false);
    setSeoTitle("");
    setSeoDescription("");
    setLinkedPagesCsv("");
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setShortDescription("");
    setFullDescription("");
    setPricingMode("call_for_price");
    setPriceInr("");
    setStockStatus("in_stock");
    setImageUrl("");
    setAltText("");
    setSeoTitle("");
    setSeoDescription("");
    setLinkedPagesCsv("");
    setSeoTitleEdited(false);
    setSeoDescEdited(false);
    setLinkedPagesEdited(false);
    setIsFeatured(true);
    setSpecRows([{ key: "Processor", value: "" }]);
    setUrlImageCandidates([]);
    clearDraft();
  };

  const applyExtractedDraft = (
    draft: ExtractedDraftPayload,
    seo?: { seoTitle?: string; seoDescription?: string }
  ) => {
    setEditingId(null);
    setName(draft.name || "");
    setBrandSlug(draft.brandSlug || brands[0]?.slug || "dell");
    setCategoryId(draft.categoryId || "computers");
    setShortDescription(draft.shortDescription || "");
    setFullDescription(draft.fullDescription || draft.shortDescription || "");
    setPricingMode(draft.pricingMode || "call_for_price");
    setPriceInr(draft.priceInr !== null && draft.priceInr !== undefined ? String(draft.priceInr) : "");
    setStockStatus(draft.stockStatus || "in_stock");
    if (draft.imageUrl) setImageUrl(draft.imageUrl);
    setUrlImageCandidates(draft.imageCandidates || []);
    setAltText(draft.altText || draft.name || "");
    const entries = Object.entries(draft.specs || {});
    setSpecRows(
      entries.length > 0
        ? entries.map(([key, value]) => ({ key, value }))
        : [{ key: "Processor", value: "" }]
    );
    if (seo?.seoTitle) {
      setSeoTitle(seo.seoTitle);
      setSeoTitleEdited(true);
    } else {
      setSeoTitleEdited(false);
    }
    if (seo?.seoDescription) {
      setSeoDescription(seo.seoDescription);
      setSeoDescEdited(true);
    } else {
      setSeoDescEdited(false);
    }
    setLinkedPagesEdited(false);
    setEntryMode("manual");
  };

  const loadIntoEditor = (p: ProductRecord) => {
    setEditingId(p.id);
    setName(p.name);
    setBrandSlug(p.brandSlug);
    setCategoryId(p.categoryId);
    setShortDescription(p.shortDescription);
    setFullDescription(p.fullDescription);
    setPricingMode(p.pricingMode);
    setPriceInr(p.priceInr !== null ? String(p.priceInr) : "");
    setStockStatus(p.stockStatus);
    setImageUrl(p.imageUrl);
    setAltText(p.altText);
    setSeoTitle(p.seoTitle || "");
    setSeoDescription(p.seoDescription || "");
    setLinkedPagesCsv((p.linkedPagePaths || []).join(", "));
    setSeoTitleEdited(Boolean(p.seoTitle?.trim()));
    setSeoDescEdited(Boolean(p.seoDescription?.trim()));
    setLinkedPagesEdited(Boolean(p.linkedPagePaths?.length));
    setIsFeatured(Boolean(p.isFeatured));
    const entries = Object.entries(p.specs || {});
    setSpecRows(
      entries.length > 0
        ? entries.map(([key, value]) => ({ key, value }))
        : [{ key: "Specs", value: "" }]
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDuplicate = async (p: ProductRecord) => {
    if (!canEdit) return;
    setErr(null);
    const res = await adminFetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "product",
        data: {
          name: `${p.name} (Copy)`,
          brandSlug: p.brandSlug,
          categoryId: p.categoryId,
          shortDescription: p.shortDescription,
          fullDescription: p.fullDescription,
          specs: p.specs,
          pricingMode: p.pricingMode,
          priceInr: p.priceInr,
          stockStatus: p.stockStatus,
          imageUrl: p.imageUrl,
          altText: p.altText || p.name,
          seoTitle: p.seoTitle,
          seoDescription: p.seoDescription,
          isActive: false,
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.product) {
      setProducts((prev) => [...prev, data.product]);
      setMsg(`Duplicated "${p.name}" as inactive draft.`);
    } else {
      setErr(data.error || "Could not duplicate product.");
    }
  };

  const handleProductImgUpload = async (file: File) => {
    if (!canEdit) return;
    setUploadingImg(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await adminFetch("/api/admin/media/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErr(data.error || "Image upload failed.");
      } else {
        setImageUrl(data.desktopUrl);
        const savedKb = Math.max(1, Math.round((data.fileSizeBytes || 0) / 1024));
        const origKb = data.originalSizeBytes
          ? Math.max(1, Math.round(data.originalSizeBytes / 1024))
          : 0;
        setMsg(
          origKb
            ? `Image auto-compressed (${origKb} KB → ${savedKb} KB WebP) & saved.`
            : `Image compressed to ${savedKb} KB WebP & saved.`
        );
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setErr(null);

    if (!imageUrl.trim()) {
      setErr("Product Image is required. Please upload an image, search HD image, or paste an image URL.");
      return;
    }

    const specs: Record<string, string> = {};
    for (const row of specRows) {
      if (row.key.trim() && row.value.trim()) {
        specs[row.key.trim()] = row.value.trim();
      }
    }

    const linkedPagePaths = effectiveLinkedPagesCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: name.trim(),
      brandSlug,
      categoryId,
      shortDescription: shortDescription.trim(),
      fullDescription: fullDescription.trim() || shortDescription.trim(),
      specs,
      pricingMode,
      priceInr: pricingMode === "call_for_price" ? null : priceInr ? Number(priceInr) : null,
      stockStatus,
      imageUrl,
      altText: altText.trim() || name.trim(),
      seoTitle: effectiveSeoTitle.trim(),
      seoDescription: effectiveSeoDescription.trim(),
      linkedPagePaths,
      isFeatured,
    };

    if (editingId) {
      const res = await adminFetch("/api/admin/catalog", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "product", data: { ...payload, id: editingId } }),
      });
      const data = await res.json();
      if (res.ok && data.products) {
        setProducts(data.products);
        setMsg(`Updated product "${payload.name}".`);
        resetForm();
      } else {
        setErr(data.error || "Could not update product.");
      }
      return;
    }

    const res = await adminFetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "product", data: payload }),
    });
    const data = await res.json();
    if (res.ok && data.product) {
      if (data.movedToRecycleBin) {
        setArchivedProducts((prev) => [data.product, ...prev]);
        setMsg(
          `Duplicate detected! "${data.product.name}" was automatically moved to the Recycle Bin (auto-deletes after 30 days).`
        );
      } else {
        setProducts((prev) => [...prev, data.product]);
        setMsg(`Added product "${data.product.name}".`);
      }
      resetForm();
    } else {
      setErr(data.error || "Could not create product.");
    }
  };

  const handleUpdateProduct = async (p: ProductRecord, patch: Partial<ProductRecord>) => {
    if (!canEdit) return;
    const res = await adminFetch("/api/admin/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "product", data: { ...patch, id: p.id } }),
    });
    const data = await res.json();
    if (res.ok && data.products) {
      setProducts(data.products);
      setMsg(`Updated "${p.name}".`);
    } else {
      setErr(data.error || "Update failed.");
    }
  };

  const handleBulkAction = async (
    action:
      | "change_category"
      | "change_stock"
      | "archive"
      | "activate"
      | "regenerate_seo"
  ) => {
    if (!canEdit || selectedIds.length === 0) return;
    const res = await adminFetch("/api/admin/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "product_bulk",
        data: {
          ids: selectedIds,
          action,
          ...(action === "change_category" ? { categoryId: bulkCategory } : {}),
          ...(action === "change_stock" ? { stockStatus: bulkStock } : {}),
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.products) {
      setProducts(data.products);
      setSelectedIds([]);
      setMsg(`Bulk action (${action.replace("_", " ")}) completed.`);
    }
  };

  const confirmDeleteProduct = async () => {
    if (!deleteTarget || !canEdit) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await adminFetch(`/api/admin/catalog?id=${encodeURIComponent(target.id)}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { ok?: boolean; archivedOnly?: boolean };
    if (res.ok) {
      if (data.archivedOnly) {
        setProducts((prev) =>
          prev.map((p) => (p.id === target.id ? { ...p, isActive: false } : p))
        );
        setMsg(`"${target.name}" is linked to a page, so it was archived instead of deleted.`);
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== target.id));
        setArchivedProducts((prev) => [
          { ...target, deletedAt: new Date().toISOString() },
          ...prev,
        ]);
        setMsg(`Removed "${target.name}" (30-day undo available).`);
      }
    }
  };

  const handleDedupeToRecycleBin = async () => {
    if (!canEdit) return;
    setErr(null);
    const res = await adminFetch("/api/admin/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "product_dedupe" }),
    });
    const data = await res.json();
    if (res.ok && data.products) {
      const movedCount = products.length - data.products.length;
      setProducts(data.products);
      if (Array.isArray(data.archivedProducts)) {
        setArchivedProducts(data.archivedProducts);
      }
      setMsg(
        movedCount > 0
          ? `Moved ${movedCount} exact duplicate product(s) to the Recycle Bin (auto-deletes after 30 days).`
          : "No exact complete-information duplicates found."
      );
    } else {
      setErr(data.error || "Duplicate cleanup failed.");
    }
  };

  const confirmPermanentDeleteProduct = async () => {
    if (!permanentDeleteTarget || !canEdit) return;
    const target = permanentDeleteTarget;
    setPermanentDeleteTarget(null);
    const res = await adminFetch(
      `/api/admin/catalog?id=${encodeURIComponent(target.id)}&permanent=true`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setArchivedProducts((prev) => prev.filter((p) => p.id !== target.id));
      setMsg(`Permanently deleted "${target.name}" from Recycle Bin.`);
    } else {
      setErr("Could not permanently delete product.");
    }
  };

  const handleRestoreProduct = async (id: string) => {
    if (!canEdit) return;
    const res = await adminFetch("/api/admin/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "product", data: { id, restore: true, isActive: true } }),
    });
    const data = await res.json();
    if (res.ok && data.products) {
      setProducts(data.products);
      setArchivedProducts(
        Array.isArray(data.archivedProducts)
          ? data.archivedProducts
          : (prev) => prev.filter((p) => p.id !== id)
      );
      setMsg("Restored product from Recycle Bin.");
    }
  };

  const handleUpdateBrand = async (b: BrandRecord, patch: Partial<BrandRecord>) => {
    if (!canEdit) return;
    setErr(null);
    const res = await adminFetch("/api/admin/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "brand", data: { ...patch, id: b.id } }),
    });
    const data = await res.json();
    if (res.ok && data.brands) {
      setBrands(data.brands);
      setMsg(`Updated brand "${b.name}".`);
    } else {
      setErr(data.error || "Could not update brand.");
    }
  };

  const handleBrandCertUpload = async (b: BrandRecord, file: File) => {
    if (!canEdit) return;
    setErr(null);
    const fd = new FormData();
    fd.append("file", file);
    const upRes = await adminFetch("/api/admin/media/upload?allowDocument=true", {
      method: "POST",
      body: fd,
    });
    const upData = await upRes.json();
    if (!upRes.ok || !upData.ok) {
      setErr(upData.error || "Document upload failed.");
      return;
    }
    await handleUpdateBrand(b, {
      certificateDocumentUrl: upData.desktopUrl,
      ...(isOwner ? { isAuthorizationVerified: true } : {}),
    });
  };

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="Products & 12 Brand Partners"
      subtitle="Create, duplicate, bulk-update, and archive products with specs and SEO metadata. Verify partner brand authorizations."
    >
      {(duplicateNames.length > 0 || missingAltProducts.length > 0) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div>
            <p className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
              <span>Catalog Quality Warnings</span>
            </p>
            <ul className="mt-1 list-disc pl-5">
              {duplicateNames.length > 0 && (
                <li>
                  Duplicate product names detected:{" "}
                  {duplicateNames.map((p) => p.name).join(", ")}
                </li>
              )}
              {missingAltProducts.length > 0 && (
                <li>
                  {missingAltProducts.length} product(s) are missing image alt text.
                </li>
              )}
            </ul>
          </div>
          {canEdit && duplicateNames.length > 0 && (
            <button
              type="button"
              onClick={handleDedupeToRecycleBin}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-800 px-3 font-bold text-white hover:bg-amber-900"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Move Duplicates to Recycle Bin</span>
            </button>
          )}
        </div>
      )}

      {err && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {err}
        </div>
      )}
      {msg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{msg}</span>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`min-h-[42px] rounded-xl px-4 text-xs font-bold ${tab === "products"
              ? "bg-[#0f172a] text-white"
              : "border border-slate-300 bg-white text-slate-700"
              }`}
          >
            Products ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("brands")}
            className={`min-h-[42px] rounded-xl px-4 text-xs font-bold ${tab === "brands"
              ? "bg-[#0f172a] text-white"
              : "border border-slate-300 bg-white text-slate-700"
              }`}
          >
            Brand Partners ({brands.length})
          </button>
        </div>

        {tab === "products" && (
          <div className="flex w-full max-w-md flex-wrap items-center gap-2 sm:flex-nowrap">
            <input
              type="search"
              aria-label="Filter products"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search products..."
              className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs"
            />
            <a
              href="/api/admin/catalog/import?export=true&format=csv"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </a>
          </div>
        )}
      </div>

      {tab === "products" ? (
        <div className="space-y-6">
          {canEdit && (
            <form
              onSubmit={handleSubmitProduct}
              className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                  <Plus className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                  <span>{editingId ? "Edit Product Configuration" : "Add Catalog Configuration"}</span>
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {savedLabel && <span className="font-semibold text-emerald-700">{savedLabel}</span>}
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="rounded-lg border border-slate-300 px-3 py-1 font-semibold"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </div>

              {!editingId && (
                <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-4">
                  <button
                    type="button"
                    onClick={() => setEntryMode("manual")}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${entryMode === "manual"
                      ? "bg-slate-900 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Manual Form</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode("url")}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${entryMode === "url"
                      ? "bg-slate-900 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Import from URL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode("excel")}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${entryMode === "excel"
                      ? "bg-slate-900 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Excel / CSV Upload</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode("paste")}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${entryMode === "paste"
                      ? "bg-slate-900 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Paste Description</span>
                  </button>
                </div>
              )}

              {!editingId && entryMode !== "manual" && (
                <div className="mt-4">
                  <CatalogImportPanel
                    mode={entryMode}
                    brands={brands}
                    categories={initialCategories}
                    onApplyDraft={applyExtractedDraft}
                    onBulkImported={(nextProducts, summaryText, nextArchived) => {
                      setProducts(nextProducts);
                      if (Array.isArray(nextArchived)) {
                        setArchivedProducts(nextArchived);
                      }
                      setMsg(summaryText);
                    }}
                    onMessage={(m) => setMsg(m)}
                    onError={(e) => setErr(e || null)}
                  />
                </div>
              )}

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-name">
                    Product Name
                  </label>
                  <input
                    id="pr-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-brand">
                    Brand
                  </label>
                  <select
                    id="pr-brand"
                    value={brandSlug}
                    onChange={(e) => setBrandSlug(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    {brands.map((b) => (
                      <option key={b.slug} value={b.slug}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-cat">
                    Category
                  </label>
                  <select
                    id="pr-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value as CategoryRecord["id"])}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    {initialCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-stock">
                    Stock Status
                  </label>
                  <select
                    id="pr-stock"
                    value={stockStatus}
                    onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="in_stock">In stock</option>
                    <option value="limited">Limited</option>
                    <option value="on_order">Call to check</option>
                    <option value="out_of_stock">Out of stock</option>
                  </select>
                </div>
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-short">
                    Short Description
                  </label>
                  <input
                    id="pr-short"
                    required
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-full">
                    Full Description
                  </label>
                  <input
                    id="pr-full"
                    value={fullDescription}
                    onChange={(e) => setFullDescription(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-pmode">
                    Pricing Display
                  </label>
                  <select
                    id="pr-pmode"
                    value={pricingMode}
                    onChange={(e) => setPricingMode(e.target.value as PricingMode)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="call_for_price">Call for latest pricing (Default)</option>
                    <option value="fixed">Fixed Price (INR)</option>
                    <option value="range">Indicative Starting Price (INR)</option>
                  </select>
                </div>
                {pricingMode !== "call_for_price" && (
                  <div>
                    <label className="block font-bold text-slate-700" htmlFor="pr-pinr">
                      Price (INR)
                    </label>
                    <input
                      id="pr-pinr"
                      type="number"
                      min={0}
                      value={priceInr}
                      onChange={(e) => setPriceInr(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                    />
                  </div>
                )}
                <div className="sm:col-span-2">
                  <ProductImagePicker
                    imageUrl={imageUrl}
                    altText={altText}
                    productName={name}
                    brandName={brands.find((b) => b.slug === brandSlug)?.name || brandSlug}
                    urlCandidates={urlImageCandidates}
                    uploading={uploadingImg}
                    onUploadFile={handleProductImgUpload}
                    onImageSaved={(url) => setImageUrl(url)}
                    onError={(e) => setErr(e || null)}
                    onMessage={(m) => setMsg(m)}
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-alt">
                    Image Alt Text (Required)
                  </label>
                  <input
                    id="pr-alt"
                    required
                    value={altText}
                    onChange={(e) => setAltText(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              {/* Key-Value Specs Table */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Technical Specifications</span>
                  <button
                    type="button"
                    onClick={() => setSpecRows((prev) => [...prev, { key: "", value: "" }])}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-700"
                  >
                    + Add Spec Row
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {specRows.map((row, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        aria-label={`Spec key ${idx + 1}`}
                        value={row.key}
                        onChange={(e) =>
                          setSpecRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                          )
                        }
                        className="min-h-[36px] w-1/3 rounded-lg border border-slate-300 bg-white px-2.5"
                      />
                      <input
                        aria-label={`Spec value ${idx + 1}`}
                        value={row.value}
                        onChange={(e) =>
                          setSpecRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                          )
                        }
                        className="min-h-[36px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5"
                      />
                      <button
                        type="button"
                        onClick={() => setSpecRows((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove spec row"
                        className="rounded-lg border border-red-200 bg-white px-2 text-red-600"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  Search Engine Optimization (Auto-generated from product details)
                </span>
                <button
                  type="button"
                  onClick={handleRegenerateSeo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#c62828]" aria-hidden="true" />
                  <span>Auto-Generate SEO</span>
                </button>
              </div>

              <div className="mt-2 grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-seot">
                    SEO Title ({effectiveSeoTitle.length}/60)
                  </label>
                  <input
                    id="pr-seot"
                    maxLength={80}
                    value={effectiveSeoTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSeoTitle(val);
                      setSeoTitleEdited(Boolean(val.trim()));
                    }}
                    placeholder="Auto-generated from Product Name & Brand"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-seod">
                    SEO Description ({effectiveSeoDescription.length}/155)
                  </label>
                  <input
                    id="pr-seod"
                    maxLength={180}
                    value={effectiveSeoDescription}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSeoDescription(val);
                      setSeoDescEdited(Boolean(val.trim()));
                    }}
                    placeholder="Auto-generated with Kolhapur store keywords"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700" htmlFor="pr-links">
                    Linked Page Paths (Comma separated)
                  </label>
                  <input
                    id="pr-links"
                    value={effectiveLinkedPagesCsv}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLinkedPagesCsv(val);
                      setLinkedPagesEdited(Boolean(val.trim()));
                    }}
                    placeholder="/computers-laptops-kolhapur, /brands/dell"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 px-3"
                  />
                </div>
              </div>

              {/* Live Google Search Preview & SEO Check */}
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Live Google Search Preview &amp; Recommendation
                  </span>
                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                    <span
                      className={`rounded-full px-2 py-0.5 ${effectiveSeoTitle.length >= 30 && effectiveSeoTitle.length <= 60
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                        }`}
                    >
                      Title: {effectiveSeoTitle.length}/60 chars{" "}
                      {effectiveSeoTitle.length >= 30 && effectiveSeoTitle.length <= 60
                        ? "(Optimal)"
                        : effectiveSeoTitle.length < 30
                          ? "(Too short)"
                          : "(Too long)"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${effectiveSeoDescription.length >= 120 &&
                        effectiveSeoDescription.length <= 155
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                        }`}
                    >
                      Desc: {effectiveSeoDescription.length}/155 chars{" "}
                      {effectiveSeoDescription.length >= 120 &&
                        effectiveSeoDescription.length <= 155
                        ? "(Optimal)"
                        : effectiveSeoDescription.length < 120
                          ? "(Short)"
                          : "(Too long)"}
                    </span>
                  </div>
                </div>
                <div className="mt-2 rounded-lg border border-slate-200 bg-white p-3">
                  <p className="truncate text-[11px] text-emerald-700">
                    https://www.shreeenterpriseskop.com
                    {generatedSeo.linkedPagePaths[0] || "/computers-laptops-kolhapur"}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-blue-700">
                    {effectiveSeoTitle || "Enter a product name to auto-generate SEO title"}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                    {effectiveSeoDescription ||
                      "Enter product details or specs to auto-generate a Kolhapur SEO meta description."}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <label className="inline-flex min-h-[36px] items-center gap-2 font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-6 w-6 rounded border-slate-300"
                  />
                  <span>Show on Website Homepage (Featured)</span>
                </label>

                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#c62828] px-5 text-sm font-bold text-white hover:bg-[#b71c1c]"
                >
                  {editingId ? <Save className="h-4 w-4" aria-hidden="true" /> : <Package className="h-4 w-4" aria-hidden="true" />}
                  <span>{editingId ? "Save Product Changes" : "Add Product"}</span>
                </button>
              </div>
            </form>
          )}

          {/* Bulk Actions Bar */}
          {canEdit && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-900 bg-slate-900 p-3.5 text-xs text-white">
              <span className="font-bold">{selectedIds.length} selected:</span>
              <select
                aria-label="Bulk category"
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value as CategoryRecord["id"])}
                className="min-h-[36px] rounded-lg bg-white px-2.5 text-slate-900"
              >
                {initialCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleBulkAction("change_category")}
                className="min-h-[36px] rounded-lg bg-white px-3 font-bold text-slate-900"
              >
                Apply Category
              </button>

              <select
                aria-label="Bulk stock status"
                value={bulkStock}
                onChange={(e) => setBulkStock(e.target.value as StockStatus)}
                className="min-h-[36px] rounded-lg bg-white px-2.5 text-slate-900"
              >
                <option value="in_stock">In stock</option>
                <option value="limited">Limited</option>
                <option value="on_order">Call to check</option>
                <option value="out_of_stock">Out of stock</option>
              </select>
              <button
                type="button"
                onClick={() => handleBulkAction("change_stock")}
                className="min-h-[36px] rounded-lg bg-white px-3 font-bold text-slate-900"
              >
                Apply Stock
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction("regenerate_seo")}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-amber-400 px-3 font-bold text-slate-950"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Regenerate SEO</span>
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction("activate")}
                className="min-h-[36px] rounded-lg bg-emerald-600 px-3 font-bold text-white"
              >
                Set Active
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction("archive")}
                className="min-h-[36px] rounded-lg bg-[#c62828] px-3 font-bold text-white"
              >
                Archive Selected
              </button>
            </div>
          )}

          {/* Product List */}
          <div className="space-y-3">
            {pagedProducts.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm lg:flex-row lg:items-center"
              >
                <div className="flex items-start gap-3">
                  {canEdit && (
                    <input
                      type="checkbox"
                      aria-label={`Select ${p.name}`}
                      checked={selectedIds.includes(p.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                        )
                      }
                      className="mt-1 h-6 w-6"
                    />
                  )}
                  <img
                    src={p.imageUrl}
                    alt={p.altText || p.name}
                    width={64}
                    height={48}
                    loading="lazy"
                    className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
                  />
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">{p.name}</p>
                    <p className="text-slate-500">
                      {p.brandSlug.toUpperCase()} · {p.categoryId} ·{" "}
                      {p.pricingMode === "call_for_price"
                        ? "Call for latest pricing"
                        : p.priceInr
                          ? `Rs. ${p.priceInr}`
                          : "Call for price"}
                    </p>
                    <p className="mt-0.5 text-slate-600">{p.shortDescription}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewProduct(p)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 px-3 font-semibold hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Preview</span>
                  </button>
                  {canEdit && (
                    <>
                      <select
                        aria-label={`Stock status for ${p.name}`}
                        value={p.stockStatus}
                        onChange={(e) =>
                          handleUpdateProduct(p, {
                            stockStatus: e.target.value as StockStatus,
                          })
                        }
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 font-semibold"
                      >
                        <option value="in_stock">In stock</option>
                        <option value="limited">Limited</option>
                        <option value="on_order">Call to check</option>
                        <option value="out_of_stock">Out of stock</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => loadIntoEditor(p)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 px-3 font-semibold hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(p)}
                        aria-label={`Duplicate ${p.name}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 px-3 font-semibold hover:bg-slate-50"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Duplicate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateProduct(p, { isActive: !p.isActive })}
                        className={`min-h-[38px] rounded-lg px-3 font-bold ${p.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                          }`}
                      >
                        {p.isActive ? "Active" : "Archived"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        aria-label={`Delete ${p.name}`}
                        className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <PaginationBar
            page={safePage}
            totalPages={totalPages}
            totalItems={filteredProducts.length}
            onPageChange={setPage}
          />

          {canEdit && archivedProducts.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-800">
                  Recycle Bin ({archivedProducts.length}) — Auto-deletes permanently after 30 days
                </h2>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  30-day retention
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {archivedProducts.map((ap) => {
                  const daysLeft = daysLeftInRecycleBin(ap.deletedAt);
                  return (
                    <div
                      key={ap.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{ap.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${daysLeft <= 5
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                            }`}
                        >
                          {daysLeft === 0
                            ? "Expiring today"
                            : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRestoreProduct(ap.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPermanentDeleteTarget(ap)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 font-bold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete Forever</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {brands.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-base font-bold text-slate-900">{b.name}</p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${b.isAuthorizationVerified
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                      }`}
                  >
                    {b.isAuthorizationVerified ? "Verified Partner" : "Unverified Partner"}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-slate-700">{b.tagline}</p>
                <p className="mt-1 text-slate-500">{b.description}</p>
                {b.certificateDocumentUrl && (
                  <a
                    href={b.certificateDocumentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-[#c62828] underline"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Private Certificate Document (Admin Only)</span>
                  </a>
                )}
              </div>

              {canEdit && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Upload Certificate</span>
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleBrandCertUpload(b, f);
                      }}
                    />
                  </label>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateBrand(b, {
                          isAuthorizationVerified: !b.isAuthorizationVerified,
                        })
                      }
                      className="min-h-[38px] rounded-xl bg-slate-900 px-3.5 font-bold text-white"
                    >
                      {b.isAuthorizationVerified ? "Unverify Badge" : "Mark Verified"}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {previewProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product storefront preview"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4"
          onClick={() => setPreviewProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <img
              src={previewProduct.imageUrl}
              alt={previewProduct.altText || previewProduct.name}
              width={640}
              height={400}
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="p-6 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase text-[#c62828]">
                  {previewProduct.brandSlug} · {previewProduct.categoryId}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold uppercase text-slate-700">
                  {previewProduct.stockStatus.replace("_", " ")}
                </span>
              </div>
              <h3 className="mt-2 font-display text-lg font-extrabold text-slate-900">
                {previewProduct.name}
              </h3>
              <p className="mt-2 text-slate-600">{previewProduct.fullDescription}</p>
              {Object.keys(previewProduct.specs || {}).length > 0 && (
                <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
                  {Object.entries(previewProduct.specs).map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-bold text-slate-500">{k}</dt>
                      <dd className="font-semibold text-slate-900">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                className="mt-4 w-full min-h-[42px] rounded-xl bg-slate-900 font-bold text-white"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete or Archive Product?"
        description="Products linked to public pages are archived safely instead of removed. Unlinked items move to the 30-day Recycle Bin."
        itemName={deleteTarget?.name}
        confirmLabel="Proceed"
        onConfirm={confirmDeleteProduct}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(permanentDeleteTarget)}
        title="Permanently Delete Product?"
        description="This immediately removes the product from the database. This action cannot be undone."
        itemName={permanentDeleteTarget?.name}
        confirmLabel="Delete Forever"
        onConfirm={confirmPermanentDeleteProduct}
        onCancel={() => setPermanentDeleteTarget(null)}
      />
    </AdminShell>
  );
}
