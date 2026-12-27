"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Download,
  Eye,
  Filter,
  MessageCircle,
  Save,
  Trash2,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { PaginationBar } from "@/components/admin/ui/PaginationBar";
import { adminFetch } from "@/lib/admin-fetch";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";
import type { LeadStatus, UserRole } from "@/lib/types";

export interface MaskedLeadView {
  id: string;
  source: string;
  name: string;
  phoneMasked: string;
  emailMasked: string;
  useCase: string | null;
  budgetTier: string | null;
  category: string | null;
  preferredBrand: string | null;
  quantity: string | null;
  message: string;
  status: LeadStatus;
  assignedToUserId?: string | null;
  internalNotes: string;
  pagePath: string;
  consentAccepted: boolean;
  createdAt: string;
  updatedAt: string;
}

export function LeadsManager({
  basePath,
  role,
  userEmail,
  initialLeads,
  initialTotal = initialLeads.length,
  staffOptions = [],
  defaultWhatsappTemplate = "Hello {name}, thank you for contacting Shree Enterprises Kolhapur regarding {topic}.",
}: {
  basePath: string;
  role: UserRole;
  userEmail: string;
  initialLeads: MaskedLeadView[];
  initialTotal?: number;
  staffOptions?: Array<{ id: string; name: string; role: string }>;
  defaultWhatsappTemplate?: string;
}) {
  const canUpdateStatus = role === "owner" || role === "lead_handler";
  const canReveal = role === "owner" || role === "lead_handler";
  const canExportOrDelete = role === "owner";

  const [leads, setLeads] = useState<MaskedLeadView[]>(initialLeads);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(initialTotal / DEFAULT_PAGE_SIZE))
  );

  // Filters
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [assignedFilter, setAssignedFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [queryFilter, setQueryFilter] = useState("");

  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [replyTemplate, setReplyTemplate] = useState(defaultWhatsappTemplate);
  const [revealed, setRevealed] = useState<
    Record<string, { phone: string; email: string; waReplyUrl: string }>
  >({});

  const [exportConfirmOpen, setExportConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MaskedLeadView | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const fetchLeads = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", String(DEFAULT_PAGE_SIZE));
        if (statusFilter) params.set("status", statusFilter);
        if (sourceFilter) params.set("source", sourceFilter);
        if (assignedFilter) params.set("assignedTo", assignedFilter);
        if (fromDate) params.set("from", fromDate);
        if (toDate) params.set("to", toDate);
        if (queryFilter.trim()) params.set("q", queryFilter.trim());

        const res = await adminFetch(`/api/admin/leads?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as {
            leads: MaskedLeadView[];
            total: number;
            page: number;
            totalPages: number;
          };
          setLeads(data.leads);
          setTotal(data.total);
          setPage(data.page);
          setTotalPages(data.totalPages);
        }
      } finally {
        setLoading(false);
      }
    },
    [page, statusFilter, sourceFilter, assignedFilter, fromDate, toDate, queryFilter]
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchLeads(1);
    }, 200);
    return () => window.clearTimeout(t);
  }, [statusFilter, sourceFilter, assignedFilter, fromDate, toDate, queryFilter, fetchLeads]);

  const handleReveal = async (id: string) => {
    if (!canReveal) return null;
    setErr(null);
    const res = await adminFetch("/api/admin/leads/reveal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setErr(data.error || "Could not decrypt customer contact.");
      return null;
    }
    const next = { phone: data.phone, email: data.email, waReplyUrl: data.waReplyUrl };
    setRevealed((prev) => ({
      ...prev,
      [id]: next,
    }));
    setMsg("Full contact revealed and recorded in append-only Security Audit Log.");
    return next;
  };

  const handleOneClickWhatsappReply = async (lead: MaskedLeadView) => {
    const existing = revealed[lead.id];
    const contact = existing || (await handleReveal(lead.id));
    if (!contact?.phone) return;
    const url = buildCustomWaUrl(lead, contact.phone);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handlePatch = async (
    lead: MaskedLeadView,
    patch: {
      status?: LeadStatus;
      assignedToUserId?: string | null;
      internalNotes?: string;
      blockSender?: boolean;
    }
  ) => {
    if (!canUpdateStatus) return;
    setErr(null);
    const res = await adminFetch("/api/admin/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: lead.id, ...patch }),
    });
    const data = await res.json();
    if (res.ok && data.lead) {
      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id
            ? {
                ...l,
                status: data.lead.status,
                assignedToUserId: data.lead.assignedToUserId,
                internalNotes: data.lead.internalNotes,
              }
            : l
        )
      );
      setMsg(
        patch.blockSender
          ? "Marked as Spam and added phone/email hash to repeat-spam blocklist."
          : `Updated inquiry for "${lead.name}".`
      );
    } else {
      setErr(data.error || "Update failed.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canExportOrDelete) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await adminFetch(`/api/admin/leads?id=${encodeURIComponent(target.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setLeads((prev) => prev.filter((l) => l.id !== target.id));
      setTotal((t) => Math.max(0, t - 1));
      setMsg(`Archived inquiry from "${target.name}" (30-day undo).`);
    }
  };

  const handleConfirmCsvExport = () => {
    setExportConfirmOpen(false);
    const link = document.createElement("a");
    link.href = "/api/admin/leads/export";
    link.download = "shree-enterprises-leads.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const buildCustomWaUrl = (lead: MaskedLeadView, rawPhone: string) => {
    const topic = lead.category || lead.useCase || "your inquiry";
    const text = replyTemplate
      .replace(/\{name\}/g, lead.name)
      .replace(/\{topic\}/g, topic);
    const digits = rawPhone.replace(/[^\d]/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  };

  return (
    <AdminShell
      basePath={basePath}
      role={role}
      userEmail={userEmail}
      title="Customer Inquiries & Leads"
      subtitle="All customer PII is AES-256-GCM encrypted at rest and phone numbers stay masked until an explicit audited reveal."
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

      {/* Filter Bar */}
      <section
        aria-label="Filter inquiries"
        className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <Filter className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
            <span>Filter Inquiries ({total})</span>
          </div>
          {canExportOrDelete && (
            <button
              type="button"
              onClick={() => setExportConfirmOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV (Audited)</span>
            </button>
          )}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="search"
            aria-label="Search inquiry keyword"
            value={queryFilter}
            onChange={(e) => setQueryFilter(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-300 px-3"
          />
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3"
          >
            <option value="">All Statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="quoted">Quoted</option>
            <option value="closed">Closed</option>
            <option value="spam">Spam</option>
          </select>
          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3"
          >
            <option value="">All Sources</option>
            <option value="contact_form">Contact Form</option>
            <option value="quick_quote_finder">Quick Quote Finder</option>
            <option value="bulk_quote">Bulk Quote</option>
            <option value="brand_inquiry">Brand Inquiry</option>
            <option value="whatsapp_click">WhatsApp Tracking</option>
          </select>
          <select
            aria-label="Filter by assigned staff"
            value={assignedFilter}
            onChange={(e) => setAssignedFilter(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3"
          >
            <option value="">All Assignees</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-300 px-2.5"
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-300 px-2.5"
          />
        </div>

        {/* Editable WhatsApp Reply Template */}
        <div className="mt-3 border-t border-slate-100 pt-3">
          <label className="block font-bold text-slate-700" htmlFor="wa-reply-tpl">
            WhatsApp Reply Template (use {"{name}"} and {"{topic}"})
          </label>
          <input
            id="wa-reply-tpl"
            value={replyTemplate}
            onChange={(e) => setReplyTemplate(e.target.value)}
            className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-300 px-3"
          />
        </div>
      </section>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading inquiries...
        </div>
      ) : leads.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No customer inquiries match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {leads.map((lead) => {
            const clearData = revealed[lead.id];
            const currentNotes = notesDraft[lead.id] ?? lead.internalNotes;

            return (
              <div
                key={lead.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-base font-bold text-slate-900">
                        {lead.name}
                      </p>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                        {lead.source.replace(/_/g, " ")}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          lead.status === "new"
                            ? "bg-red-100 text-[#c62828]"
                            : lead.status === "quoted"
                              ? "bg-blue-100 text-blue-800"
                              : lead.status === "contacted"
                                ? "bg-amber-100 text-amber-800"
                                : lead.status === "spam"
                                  ? "bg-slate-200 text-slate-700"
                                  : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {lead.status}
                      </span>
                      <span className="text-[11px] text-slate-600">
                        {lead.createdAt.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-slate-700">
                      <span>
                        Phone:{" "}
                        <strong className="font-mono">
                          {clearData ? clearData.phone : lead.phoneMasked}
                        </strong>
                      </span>
                      {(lead.emailMasked || clearData?.email) && (
                        <span>
                          Email:{" "}
                          <strong className="font-mono">
                            {clearData?.email || lead.emailMasked}
                          </strong>
                        </span>
                      )}
                      {canReveal && !clearData && (
                        <button
                          type="button"
                          onClick={() => handleReveal(lead.id)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 font-bold text-slate-800 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reveal Contact</span>
                        </button>
                      )}
                    </div>

                    <p className="mt-2 text-slate-600">
                      <strong>Category:</strong> {lead.category || "General"}
                      {lead.preferredBrand ? ` · Brand: ${lead.preferredBrand}` : ""}
                      {lead.useCase ? ` · Use Case: ${lead.useCase}` : ""}
                      {lead.budgetTier ? ` (${lead.budgetTier})` : ""}
                    </p>
                    <p className="mt-2 rounded-xl bg-slate-50 p-3 text-slate-800">
                      {lead.message}
                    </p>

                    {canUpdateStatus && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <input
                          aria-label={`Internal encrypted note for ${lead.name}`}
                          value={currentNotes}
                          onChange={(e) =>
                            setNotesDraft((prev) => ({
                              ...prev,
                              [lead.id]: e.target.value,
                            }))
                          }
                          className="min-h-[36px] flex-1 rounded-lg border border-slate-300 px-3"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handlePatch(lead, { internalNotes: currentNotes })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 font-bold text-slate-800 hover:bg-slate-50"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Save Encrypted Note</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(clearData || canReveal) && (
                      <button
                        type="button"
                        onClick={() => handleOneClickWhatsappReply(lead)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#15803d] px-3 font-bold text-white hover:bg-[#166534]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reply on WhatsApp</span>
                      </button>
                    )}

                    {canUpdateStatus && (
                      <>
                        <select
                          aria-label={`Assign lead ${lead.name}`}
                          value={lead.assignedToUserId || ""}
                          onChange={(e) =>
                            handlePatch(lead, {
                              assignedToUserId: e.target.value || null,
                            })
                          }
                          className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 font-semibold"
                        >
                          <option value="">Unassigned</option>
                          {staffOptions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Status for ${lead.name}`}
                          value={lead.status}
                          onChange={(e) =>
                            handlePatch(lead, { status: e.target.value as LeadStatus })
                          }
                          className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 font-bold"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="quoted">Quoted</option>
                          <option value="closed">Closed</option>
                          <option value="spam">Spam</option>
                        </select>

                        {lead.status !== "spam" && (
                          <button
                            type="button"
                            onClick={() =>
                              handlePatch(lead, { status: "spam", blockSender: true })
                            }
                            aria-label={`Mark ${lead.name} as spam and block`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 font-bold text-amber-900 hover:bg-amber-100"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Block Spam</span>
                          </button>
                        )}
                      </>
                    )}

                    {canExportOrDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(lead)}
                        aria-label={`Delete lead ${lead.name}`}
                        className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-red-200 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar
        page={page}
        totalPages={totalPages}
        totalItems={total}
        onPageChange={(nextP) => void fetchLeads(nextP)}
      />

      <ConfirmDialog
        open={exportConfirmOpen}
        title="Confirm Customer Inquiry CSV Export"
        description="Exporting downloads unencrypted customer names, mobile numbers, and messages. This export is logged to the Security Audit Trail and alerts the Owner."
        confirmLabel="Download CSV"
        tone="primary"
        onConfirm={handleConfirmCsvExport}
        onCancel={() => setExportConfirmOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Customer Inquiry?"
        description="This inquiry will be moved to the 30-day archive and recorded in the audit log."
        itemName={deleteTarget?.name}
        confirmLabel="Archive Inquiry"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
