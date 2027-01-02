"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { adminFetch } from "@/lib/admin-fetch";
import type { RecycledItemSummary, RecycleEntityType } from "@/lib/product-dedupe";

export function SettingsRecycleBin({
  initialItems,
  onMessage,
  onError,
}: {
  initialItems: RecycledItemSummary[];
  onMessage: (msg: string) => void;
  onError: (err: string) => void;
}) {
  const [items, setItems] = useState<RecycledItemSummary[]>(initialItems);
  const [filterType, setFilterType] = useState<"all" | RecycleEntityType>("all");
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RecycledItemSummary | null>(null);
  const [emptyConfirmOpen, setEmptyConfirmOpen] = useState(false);

  const filtered = useMemo(() => {
    if (filterType === "all") return items;
    return items.filter((i) => i.entityType === filterType);
  }, [items, filterType]);

  const handleDedupeAll = async () => {
    setBusy(true);
    onError("");
    try {
      const res = await adminFetch("/api/admin/recycle-bin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dedupe_all" }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Duplicate cleanup failed.");
        return;
      }
      setItems(data.items || []);
      onMessage(data.message || "Duplicate scan completed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (item: RecycledItemSummary) => {
    setBusy(true);
    onError("");
    try {
      const res = await adminFetch("/api/admin/recycle-bin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restore",
          entityType: item.entityType,
          id: item.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Could not restore item.");
        return;
      }
      setItems(data.items || []);
      onMessage(`Restored "${item.title}" (${item.label}).`);
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteOne = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    onError("");
    try {
      const res = await adminFetch(
        `/api/admin/recycle-bin?entityType=${encodeURIComponent(target.entityType)}&id=${encodeURIComponent(target.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Could not delete item.");
        return;
      }
      setItems(data.items || []);
      onMessage(`Permanently deleted "${target.title}".`);
    } finally {
      setBusy(false);
    }
  };

  const confirmEmptyAll = async () => {
    setEmptyConfirmOpen(false);
    setBusy(true);
    onError("");
    try {
      const res = await adminFetch("/api/admin/recycle-bin?emptyAll=true", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.error || "Could not empty Recycle Bin.");
        return;
      }
      setItems(data.items || []);
      onMessage(data.message || "Recycle Bin emptied.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Trash2 className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>Recycle Bin ({items.length}) — Auto-Deletes After 30 Days</span>
          </h2>
          <p className="mt-0.5 text-slate-500">
            All deleted products, gallery photos, FAQs, trust badges, hero media, brands, and inquiries are stored here for 30 days before automatic permanent deletion.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleDedupeAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Scan &amp; Clean Duplicates</span>
          </button>
          {items.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setEmptyConfirmOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-200 px-3.5 font-bold text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Empty Recycle Bin</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
        {(
          [
            { id: "all", label: `All (${items.length})` },
            { id: "product", label: "Products" },
            { id: "gallery", label: "Gallery" },
            { id: "faq", label: "FAQs" },
            { id: "hero_media", label: "Hero Media" },
            { id: "trust_badge", label: "Trust Badges" },
            { id: "brand", label: "Brands" },
            { id: "lead", label: "Inquiries" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilterType(t.id)}
            className={`rounded-lg px-2.5 py-1.5 font-bold ${
              filterType === t.id
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-slate-500">
          Recycle Bin is empty for this category.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => (
            <div
              key={`${item.entityType}-${item.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {item.label}
                  </span>
                  <span className="truncate font-bold text-slate-900">{item.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      item.daysLeft <= 5
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {item.daysLeft === 0
                      ? "Expiring today"
                      : `${item.daysLeft} day${item.daysLeft === 1 ? "" : "s"} left`}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                  {item.subtitle} · Deleted {item.deletedAt.slice(0, 10)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRestore(item)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-slate-900 px-3 font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteTarget(item)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 bg-white px-3 font-bold text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete Forever</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Permanently Delete Item?"
        description="This immediately removes the item from the database. This action cannot be undone."
        itemName={deleteTarget?.title}
        confirmLabel="Delete Forever"
        onConfirm={confirmDeleteOne}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={emptyConfirmOpen}
        title="Empty Entire Recycle Bin?"
        description={`This will permanently delete all ${items.length} item(s) across Products, Gallery, FAQs, Hero Media, Trust Badges, Brands, and Inquiries.`}
        confirmLabel="Empty Recycle Bin"
        onConfirm={confirmEmptyAll}
        onCancel={() => setEmptyConfirmOpen(false)}
      />
    </section>
  );
}

