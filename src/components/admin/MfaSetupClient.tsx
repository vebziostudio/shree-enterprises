"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  ShieldAlert,
  CheckCircle2,
  Copy,
  LogOut,
  Download,
} from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";

export function MfaSetupClient({
  basePath,
  email,
  role,
}: {
  basePath: string;
  email: string;
  role: string;
}) {
  const router = useRouter();
  const cleanBase = basePath.replace(/\/$/, "");

  const [secret, setSecret] = useState("");
  const [qrSvg, setQrSvg] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await fetch("/api/admin/auth/me");
        const res = await adminFetch("/api/admin/auth/totp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "setup" }),
        });
        const data = (await res.json()) as {
          secret?: string;
          qrSvg?: string;
          error?: string;
        };
        if (active) {
          if (res.ok && data.secret && data.qrSvg) {
            setSecret(data.secret);
            setQrSvg(data.qrSvg);
          } else {
            setError(data.error || "Could not initialize 2FA QR code.");
          }
          setLoading(false);
        }
      } catch {
        if (active) {
          setError("Failed to contact authentication service.");
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await adminFetch("/api/admin/auth/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enable", code: code.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        recoveryCodes?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Verification code did not match.");
        setSaving(false);
        return;
      }

      if (data.recoveryCodes && data.recoveryCodes.length > 0) {
        setRecoveryCodes(data.recoveryCodes);
        setSaving(false);
        return;
      }

      router.push(role === "lead_handler" ? `${cleanBase}/leads` : cleanBase);
      router.refresh();
    } catch {
      setError("Network error verifying authenticator code.");
      setSaving(false);
    }
  };

  const handleContinueAfterCodes = () => {
    router.push(role === "lead_handler" ? `${cleanBase}/leads` : cleanBase);
    router.refresh();
  };

  const handleDownloadRecovery = () => {
    if (!recoveryCodes) return;
    const blob = new Blob(
      [
        `Shree Enterprises Admin CMS — Single-Use MFA Recovery Codes (${email})\nKeep these codes offline in a safe place. Each code works once.\n\n${recoveryCodes.join("\n")}\n`,
      ],
      { type: "text/plain;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shree-cms-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = async () => {
    await adminFetch("/api/admin/auth/logout", { method: "POST" });
    router.push(`${cleanBase}/login`);
    router.refresh();
  };

  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-[#0b1220] px-4 py-12"
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-[#c62828]">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-lg font-extrabold text-slate-900">
                {recoveryCodes
                  ? "Save Your One-Time Recovery Codes"
                  : "Mandatory 2FA Setup Required"}
              </h1>
              <p className="text-xs text-slate-500">Signed in as {email}</p>
            </div>
          </div>
          {!recoveryCodes && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        {recoveryCodes ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
              <strong>Shown once only:</strong> Save these 8 single-use recovery codes in a safe
              place. Each code lets you sign in once if you lose your authenticator app.
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs font-bold text-slate-900">
              {recoveryCodes.map((c) => (
                <div
                  key={c}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center"
                >
                  {c}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(recoveryCodes.join("\n"));
                  setCopiedCodes(true);
                }}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>{copiedCodes ? "Copied All Codes" : "Copy Codes"}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadRecovery}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download .txt</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleContinueAfterCodes}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f172a] px-4 text-sm font-bold text-white hover:bg-slate-800"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>I Have Saved My Recovery Codes — Enter Dashboard</span>
            </button>
          </div>
        ) : (
          <>
            <p className="mt-4 text-sm text-slate-600">
              Security policy requires TOTP Two-Factor Authentication for all CMS accounts before
              managing store content or viewing leads. Scan the QR code with Google Authenticator,
              Authy, or Microsoft Authenticator.
            </p>

            {loading ? (
              <div className="my-8 rounded-2xl bg-slate-50 p-8 text-center text-sm text-slate-700">
                Generating cryptographic TOTP key...
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                {qrSvg && (
                  <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5">
                    <div
                      className="rounded-xl bg-white p-3 shadow-sm"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                    <div className="mt-3 flex items-center gap-2">
                      <code className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                        {secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(secret);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{copied ? "Copied" : "Copy Key"}</span>
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleEnable} className="space-y-4">
                  <div>
                    <label
                      htmlFor="mfa-verify-code"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
                    >
                      <KeyRound className="h-4 w-4 text-[#c62828]" aria-hidden="true" />
                      <span>Enter 6-Digit Code from Authenticator App</span>
                    </label>
                    <input
                      id="mfa-verify-code"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                      className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-center font-mono text-xl font-bold tracking-[0.35em] text-slate-900 focus:border-[#c62828] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={saving || code.length !== 6}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f172a] px-4 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{saving ? "Activating MFA..." : "Confirm & Activate 2FA"}</span>
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
