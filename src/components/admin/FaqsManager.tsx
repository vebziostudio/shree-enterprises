"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GripVertical,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { adminFetch } from "@/lib/admin-fetch";
import type { FaqItem, UserRole } from "@/lib/types";

function countWords(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
}

const PAGE_SCOPES = [
  { id: "home", label: "Homepage FAQ Section" },
  { id: "computers", label: "Computers & Laptops" },
  { id: "hardware", label: "Hardware & Peripherals" },
  { id: "networking", label: "Networking & Wi-Fi" },
  { id: "software", label: "Software & Antivirus" },
  { id: "bulk-quotes", label: "Bulk Quotes" },
];

export function FaqsManager({
  basePath,
  role,
  userEmail,
  initialFaqs,
  initialArchived = [],
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialFaqs: FaqItem[];
  initialArchived?: FaqItem[];
}) {
  const canEdit = role === "owner" || role === "editor";
  const [faqs, setFaqs] = useState<FaqItem[]>(
    [...initialFaqs].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [publishedSnapshot, setPublishedSnapshot] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialFaqs.map((f) => [f.id, f.answer.trim()]))
  );
  const [archivedFaqs, setArchivedFaqs] = useState<FaqItem[]>(initialArchived);

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [pageScope, setPageScope] = useState("home");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FaqItem | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const newAnswerWords = countWords(answer);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setErr(null);
    const res = await adminFetch("/api/admin/faqs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: question.trim(),
        answer: answer.trim(),
        pageScope,
        isSpeakable: true,
      }),
    });
    const data = await res.json();
    if (res.ok && data.faq) {
      setFaqs((prev) => [...prev, data.faq]);
      setPublishedSnapshot((prev) => ({
        ...prev,
        [data.faq.id]: data.faq.answer.trim(),
      }));
      setQuestion("");
      setAnswer("");
      setMsg("Added FAQ and published matching FAQPage JSON-LD schema.");
    } else {
      setErr(data.error || "Could not add FAQ.");
    }
  };

  const handleSave = async (f: FaqItem) => {
    if (!canEdit) return;
    setErr(null);
    const res = await adminFetch("/api/admin/faqs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        faq: {
          id: f.id,
          question: f.question,
          answer: f.answer,
          pageScope: f.pageScope,
          isSpeakable: f.isSpeakable,
          isActive: f.isActive,
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.faqs) {
      setFaqs(data.faqs);
      setPublishedSnapshot(
        Object.fromEntries((data.faqs as FaqItem[]).map((x) => [x.id, x.answer.trim()]))
      );
      setMsg("Saved FAQ & synchronized visible answer with FAQPage schema.");
    } else {
      setErr(data.error || "Could not save FAQ.");
    }
  };

  const applyReorder = async (nextList: FaqItem[]) => {
    setFaqs(nextList);
    await adminFetch("/api/admin/faqs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reorderIds: nextList.map((f) => f.id) }),
    });
  };

  const handleReorder = async (idx: number, dir: -1 | 1) => {
    if (!canEdit) return;
    const target = idx + dir;
    if (target < 0 || target >= faqs.length) return;
    const copy = [...faqs];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await applyReorder(copy);
  };

  const handleDropReorder = async (targetIdx: number) => {
    if (!canEdit || dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null);
      return;
    }
    const copy = [...faqs];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(targetIdx, 0, moved);
    setDragIndex(null);
    await applyReorder(copy);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canEdit) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await adminFetch(`/api/admin/faqs?id=${encodeURIComponent(target.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setFaqs((prev) => prev.filter((f) => f.id !== target.id));
      setArchivedFaqs((prev) => [{ ...target, deletedAt: new Date().toISOString() }, ...prev]);
      setMsg("Archived FAQ (30-day undo available).");
    }
  };

  const handleRestore = async (id: string) => {
    if (!canEdit) return;
    const res = await adminFetch("/api/admin/faqs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreId: id }),
    });
    const data = await res.json();
    if (res.ok && data.faqs) {
      setFaqs(data.faqs);
      setArchivedFaqs((prev) => prev.filter((f) => f.id !== id));
      setMsg("Restored FAQ item.");
    }
  };

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="FAQs & AEO Schema"
      subtitle="Keep answers concise (40–60 words) for Google FAQPage Rich Results. Visible answers stay synchronized with JSON-LD schema on publish."
    >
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

      {canEdit && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-sm"
        >
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Plus className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>Add Question &amp; Direct Answer</span>
          </h2>
          <div className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700" htmlFor="faq-new-q">
                  Question
                </label>
                <input
                  id="faq-new-q"
                  required
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700" htmlFor="faq-new-scope">
                  Linked Page Section
                </label>
                <select
                  id="faq-new-scope"
                  value={pageScope}
                  onChange={(e) => setPageScope(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  {PAGE_SCOPES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block font-bold text-slate-700" htmlFor="faq-new-a">
                  Answer (Recommended 40–60 words)
                </label>
                <span
                  className={`font-bold ${
                    newAnswerWords >= 40 && newAnswerWords <= 60
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  {newAnswerWords} words{" "}
                  {answer.trim() && (newAnswerWords < 40 || newAnswerWords > 60)
                    ? "(Outside 40–60 word target)"
                    : ""}
                </span>
              </div>
              <textarea
                id="faq-new-a"
                required
                rows={3}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#c62828] px-5 text-sm font-bold text-white hover:bg-[#b71c1c]"
            >
              Add FAQ
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 space-y-4">
        {faqs.map((f, idx) => {
          const wc = countWords(f.answer);
          const wcGood = wc >= 40 && wc <= 60;
          const schemaOutOfSync =
            publishedSnapshot[f.id] !== undefined &&
            publishedSnapshot[f.id] !== f.answer.trim();

          return (
            <div
              key={f.id}
              draggable={canEdit}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropReorder(idx)}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-sm"
            >
              <div className="flex items-center gap-2">
                {canEdit && (
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400" aria-hidden="true" />
                )}
                <input
                  aria-label="FAQ question"
                  disabled={!canEdit}
                  value={f.question}
                  onChange={(e) =>
                    setFaqs((prev) =>
                      prev.map((x) => (x.id === f.id ? { ...x, question: e.target.value } : x))
                    )
                  }
                  className="w-full border-b border-slate-200 pb-2 font-display text-sm font-bold text-slate-900 focus:border-[#c62828] focus:outline-none disabled:bg-transparent"
                />
              </div>

              <textarea
                aria-label="FAQ answer"
                disabled={!canEdit}
                rows={3}
                value={f.answer}
                onChange={(e) =>
                  setFaqs((prev) =>
                    prev.map((x) => (x.id === f.id ? { ...x, answer: e.target.value } : x))
                  )
                }
                className="mt-3 w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-700 disabled:bg-slate-50"
              />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      wcGood ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {wc} words {!wcGood && "(Target: 40–60 words)"}
                  </span>

                  {schemaOutOfSync ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 font-bold text-red-700">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      <span>Unsaved — differs from published FAQ schema</span>
                    </span>
                  ) : (
                    <span className="text-slate-500">Schema synced with visible answer</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Linked section"
                    disabled={!canEdit}
                    value={f.pageScope}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((x) =>
                          x.id === f.id ? { ...x, pageScope: e.target.value } : x
                        )
                      )
                    }
                    className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2"
                  >
                    {PAGE_SCOPES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={f.isActive}
                      onChange={(e) => handleSave({ ...f, isActive: e.target.checked })}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>

              {canEdit && (
                <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleReorder(idx, -1)}
                    aria-label="Move FAQ up"
                    className="rounded-lg border border-slate-200 p-2"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReorder(idx, 1)}
                    aria-label="Move FAQ down"
                    className="rounded-lg border border-slate-200 p-2"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave(f)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 font-bold text-white"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save &amp; Publish Schema</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(f)}
                    aria-label={`Delete FAQ ${f.question}`}
                    className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {canEdit && archivedFaqs.length > 0 && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs">
          <h2 className="font-display text-sm font-bold text-slate-800">
            Archived FAQs (30-Day Undo)
          </h2>
          <div className="mt-3 space-y-2">
            {archivedFaqs.map((af) => (
              <div
                key={af.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5"
              >
                <span>{af.question}</span>
                <button
                  type="button"
                  onClick={() => handleRestore(af.id)}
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
        title="Archive FAQ?"
        description="This FAQ will be removed from the site and FAQ schema. You can restore it within 30 days."
        itemName={deleteTarget?.question}
        confirmLabel="Archive FAQ"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
