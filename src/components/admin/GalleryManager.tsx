"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { PaginationBar } from "@/components/admin/ui/PaginationBar";
import { adminFetch } from "@/lib/admin-fetch";
import {
  DEFAULT_PAGE_SIZE,
  GALLERY_LARGE_IMAGE_WARNING_BYTES,
} from "@/lib/constants";
import type { GalleryCategory, GalleryItem, UserRole } from "@/lib/types";

const CATEGORIES: GalleryCategory[] = [
  "computers",
  "laptops",
  "hardware",
  "networking",
  "software",
];

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "Size N/A";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function GalleryManager({
  basePath,
  role,
  userEmail,
  initialItems,
  initialArchived = [],
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialItems: GalleryItem[];
  initialArchived?: GalleryItem[];
}) {
  const canEdit = role === "owner" || role === "editor";
  const [items, setItems] = useState<GalleryItem[]>(
    [...initialItems].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [archivedItems, setArchivedItems] = useState<GalleryItem[]>(initialArchived);
  const [page, setPage] = useState(1);

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [altText, setAltText] = useState("");
  const [category, setCategory] = useState<GalleryCategory>("computers");
  const [isFeatured, setIsFeatured] = useState(false);
  const [files, setFiles] = useState<File[]>([]);

  const [busy, setBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<string | null>(null);
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GalleryItem | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(items.length / DEFAULT_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = items.slice(
    (safePage - 1) * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE
  );

  const handleUploadAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || files.length === 0) {
      setErr("Please select one or more store photos to upload.");
      return;
    }
    setErr(null);
    setMsg(null);
    setBulkErrors([]);
    setBusy(true);

    let successCount = 0;
    const errorsList: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const currentFile = files[i];
        setBulkProgress(`Processing ${i + 1} of ${files.length}: ${currentFile.name}`);
        try {
          const fd = new FormData();
          fd.append("file", currentFile);
          const upRes = await adminFetch("/api/admin/media/upload", {
            method: "POST",
            body: fd,
          });
          const upData = await upRes.json();
          if (!upRes.ok || !upData.ok) {
            errorsList.push(`${currentFile.name}: ${upData.error || "Upload failed"}`);
            continue;
          }

          const baseName = currentFile.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
          const itemTitle =
            files.length === 1 && title.trim() ? title.trim() : title.trim() ? `${title.trim()} (${i + 1})` : baseName;
          const itemCaption = caption.trim() || itemTitle;

          const saveRes = await adminFetch("/api/admin/gallery", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: itemTitle,
              caption: itemCaption,
              altText: altText.trim() || itemCaption,
              category,
              imageUrl: upData.desktopUrl,
              thumbnailUrl: upData.thumbnailUrl || upData.mobileUrl || upData.desktopUrl,
              isFeatured,
              fileSizeBytes: currentFile.size,
              width: upData.width || 1200,
              height: upData.height || 800,
            }),
          });
          const saveData = await saveRes.json();
          if (!saveRes.ok || !saveData.ok) {
            errorsList.push(`${currentFile.name}: ${saveData.error || "Save failed"}`);
          } else {
            setItems((prev) => [...prev, saveData.item]);
            successCount++;
          }
        } catch {
          errorsList.push(`${currentFile.name}: Network error`);
        }
      }

      setBulkProgress(null);
      setBulkErrors(errorsList);
      if (successCount > 0) {
        setTitle("");
        setCaption("");
        setAltText("");
        setFiles([]);
        setIsFeatured(false);
        setMsg(`Uploaded ${successCount} sanitized store photo(s) cleanly.`);
      }
    } finally {
      setBusy(false);
    }
  };

  const applyReorder = async (nextList: GalleryItem[]) => {
    setItems(nextList);
    await adminFetch("/api/admin/gallery", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reorderIds: nextList.map((i) => i.id) }),
    });
  };

  const handleReorder = async (idx: number, dir: -1 | 1) => {
    if (!canEdit) return;
    const next = idx + dir;
    if (next < 0 || next >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(next, 0, moved);
    await applyReorder(copy);
  };

  const handleDropReorder = async (targetIdx: number) => {
    if (!canEdit || dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null);
      return;
    }
    const copy = [...items];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(targetIdx, 0, moved);
    setDragIndex(null);
    await applyReorder(copy);
  };

  const handlePatch = async (
    item: GalleryItem,
    patch: Partial<GalleryItem>
  ) => {
    if (!canEdit) return;
    const res = await adminFetch("/api/admin/gallery", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item: { id: item.id, ...patch } }),
    });
    const data = await res.json();
    if (res.ok && data.items) setItems(data.items);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canEdit) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await adminFetch(`/api/admin/gallery?id=${encodeURIComponent(target.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== target.id));
      setArchivedItems((prev) => [{ ...target, deletedAt: new Date().toISOString() }, ...prev]);
      setMsg(`Moved "${target.title}" to 30-day undo archive.`);
    }
  };

  const handleRestore = async (id: string) => {
    if (!canEdit) return;
    const res = await adminFetch("/api/admin/gallery", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreId: id }),
    });
    const data = await res.json();
    if (res.ok && data.items) {
      setItems(data.items);
      setArchivedItems((prev) => prev.filter((i) => i.id !== id));
      setMsg("Restored gallery item.");
    }
  };

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="Visual Gallery Manager"
      subtitle="Single or bulk upload showroom photos. Images are re-encoded via Sharp with EXIF/GPS metadata stripped and thumbnails generated automatically."
    >
      {err && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {err}
        </div>
      )}
      {bulkErrors.length > 0 && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <strong>Some files failed:</strong>
          <ul className="mt-1 list-disc pl-5">
            {bulkErrors.map((be) => (
              <li key={be}>{be}</li>
            ))}
          </ul>
        </div>
      )}
      {msg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{msg}</span>
        </div>
      )}

      {canEdit && (
        <form
          onSubmit={handleUploadAndAdd}
          className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-sm"
        >
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Plus className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>Upload Store Photos (Single or Bulk)</span>
          </h2>
          <p className="mt-1 text-slate-500">
            Recommended size: 1600x1066px (max 5 MB per photo; warning shown above 2 MB).
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block font-bold text-slate-700" htmlFor="gal-title">
                Title (or Batch Prefix)
              </label>
              <input
                id="gal-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="gal-cat">
                Category
              </label>
              <select
                id="gal-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as GalleryCategory)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm capitalize"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="gal-caption">
                Caption
              </label>
              <input
                id="gal-caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700" htmlFor="gal-file">
                Select Images (JPG/PNG/WebP/AVIF)
              </label>
              <input
                id="gal-file"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
                className="mt-1 block w-full rounded-xl border border-slate-300 p-2 text-xs"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              aria-label="Accessible alt text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              className="min-h-[42px] flex-1 rounded-xl border border-slate-300 px-3 text-sm"
            />
            <label className="flex items-center gap-2 font-bold text-slate-700">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              <span>Mark Featured on Homepage</span>
            </label>
            <button
              type="submit"
              disabled={busy || files.length === 0}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#c62828] px-5 text-sm font-bold text-white hover:bg-[#b71c1c] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {busy
                  ? bulkProgress || "Uploading..."
                  : files.length > 1
                    ? `Upload ${files.length} Photos`
                    : "Upload & Publish Photo"}
              </span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pagedItems.map((item, idx) => {
          const globalIdx = (safePage - 1) * DEFAULT_PAGE_SIZE + idx;
          const isOversize =
            typeof item.fileSizeBytes === "number" &&
            item.fileSizeBytes > GALLERY_LARGE_IMAGE_WARNING_BYTES;

          return (
            <div
              key={item.id}
              draggable={canEdit}
              onDragStart={() => setDragIndex(globalIdx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropReorder(globalIdx)}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div>
                <div className="relative aspect-[3/2] bg-slate-100">
                  <img
                    src={item.thumbnailUrl || item.imageUrl}
                    alt={item.altText}
                    className="h-full w-full object-cover"
                  />
                  {item.isFeatured && (
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-950">
                      <Star className="h-3 w-3" aria-hidden="true" />
                      Featured
                    </span>
                  )}
                  {item.isDemo && (
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-950/85 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                      Starter Photo — Replace
                    </span>
                  )}
                </div>

                <div className="p-4 text-xs">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase text-[#c62828]">{item.category}</span>
                    <span className="text-slate-500">
                      {item.width}x{item.height}px · {formatFileSize(item.fileSizeBytes)}
                    </span>
                  </div>
                  {isOversize && (
                    <p className="mt-1 flex items-center gap-1 font-semibold text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Original exceeded 2 MB threshold</span>
                    </p>
                  )}
                  <p className="mt-1 font-display text-sm font-bold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-1 text-slate-600">{item.caption}</p>
                </div>
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePatch(item, { isActive: !item.isActive })}
                      className={`rounded-lg px-2.5 py-1.5 font-bold ${
                        item.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {item.isActive ? "Visible" : "Hidden"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePatch(item, { isFeatured: !item.isFeatured })}
                      className={`rounded-lg px-2.5 py-1.5 font-bold ${
                        item.isFeatured
                          ? "bg-amber-100 text-amber-900"
                          : "border border-slate-200 text-slate-600"
                      }`}
                    >
                      {item.isFeatured ? "Featured" : "Feature"}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleReorder(globalIdx, -1)}
                      aria-label={`Move ${item.title} earlier`}
                      className="rounded-lg border border-slate-200 p-1.5"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorder(globalIdx, 1)}
                      aria-label={`Move ${item.title} later`}
                      className="rounded-lg border border-slate-200 p-1.5"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.title}`}
                      className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <PaginationBar
        page={safePage}
        totalPages={totalPages}
        totalItems={items.length}
        onPageChange={setPage}
      />

      {canEdit && archivedItems.length > 0 && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs">
          <h2 className="font-display text-sm font-bold text-slate-800">
            Recently Deleted Gallery Photos (30-Day Undo)
          </h2>
          <div className="mt-3 space-y-2">
            {archivedItems.map((ag) => (
              <div
                key={ag.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5"
              >
                <span>{ag.title}</span>
                <button
                  type="button"
                  onClick={() => handleRestore(ag.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Gallery Photo?"
        description="This photo will be removed from the public gallery and stored in the 30-day undo archive."
        itemName={deleteTarget?.title}
        confirmLabel="Move to Trash"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
