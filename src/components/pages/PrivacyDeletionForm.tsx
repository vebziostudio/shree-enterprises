"use client";

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { trackEvent } from "@/lib/analytics";
import { deletionRequestSchema, extractZodFieldErrors } from "@/lib/validators";

export function PrivacyDeletionForm() {
  const [contact, setContact] = useState("");
  const [reason, setReason] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    setFieldErrors({});

    const payload = {
      contact,
      reason: reason.trim() || "DPDP Act 2023 deletion request",
      honeypot,
      turnstileToken,
    };

    const parsed = deletionRequestSchema.safeParse(payload);
    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors(parsed.error));
      setErrorMsg(parsed.error.issues[0]?.message || "Please enter a valid mobile number or email.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/privacy/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || "Unable to submit deletion request.");
        return;
      }
      trackEvent("dpdp_deletion_submit", { location: "privacy_page" });
      setStatusMsg(json.message || "Request processed.");
      setContact("");
      setReason("");
    } catch {
      setErrorMsg("Network error. Please email shreeenterprise1010@gmail.com.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      id="dpdp-deletion-form"
      noValidate
      onSubmit={handleSubmit}
      className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5"
    >
      <div className="hidden" aria-hidden="true">
        <label htmlFor="dpdp-hp">Website</label>
        <input
          id="dpdp-hp"
          name="dpdpHp"
          type="text"
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="dpdp-contact" className="block text-xs font-bold text-slate-800">
          Mobile Number or Email Used in Inquiry *
        </label>
        <input
          id="dpdp-contact"
          name="contact"
          type="text"
          autoComplete="tel"
          required
          aria-invalid={Boolean(fieldErrors.contact)}
          aria-describedby={fieldErrors.contact ? "dpdp-contact-err" : undefined}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="+91 98XXXXXXXX or email"
          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 aria-[invalid=true]:border-red-600"
        />
        {fieldErrors.contact && (
          <p id="dpdp-contact-err" className="mt-1 text-xs font-medium text-red-700">
            {fieldErrors.contact}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="dpdp-reason" className="block text-xs font-bold text-slate-800">
          Notes (Optional)
        </label>
        <input
          id="dpdp-reason"
          name="reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Erase my past quote inquiry records"
          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
        />
      </div>

      <TurnstileWidget onToken={setTurnstileToken} />

      {errorMsg && (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {errorMsg}
        </p>
      )}
      {statusMsg && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          {statusMsg}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0f172a] px-5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        <span>{submitting ? "Submitting..." : "Request Data Deletion (DPDP Act 2023)"}</span>
      </button>
    </form>
  );
}
