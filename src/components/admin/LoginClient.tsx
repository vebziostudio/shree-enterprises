"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  KeyRound,
  Lock,
  ShieldCheck,
  ArrowLeft,
  MailQuestion,
  CheckCircle2,
} from "lucide-react";

type LoginMode = "signin" | "forgot" | "reset";

export function LoginClient({ basePath }: { basePath: string }) {
  const searchParams = useSearchParams();
  const initialResetToken = searchParams.get("resetToken") || "";

  const [mode, setMode] = useState<LoginMode>(initialResetToken ? "reset" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [requiresTotp, setRequiresTotp] = useState(false);

  // Forgot & Reset Password states
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [resetNewPassword, setResetNewPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cleanBase = basePath.replace(/\/$/, "");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          totpCode: requiresTotp && !useRecovery ? totpCode.trim() : undefined,
          recoveryCode: requiresTotp && useRecovery ? recoveryCode.trim() : undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        requiresTotp?: boolean;
        requiresMfaSetup?: boolean;
        user?: { role: string };
        error?: string;
      };

      if (data.requiresTotp && !data.ok) {
        setRequiresTotp(true);
        setError(data.error || "Enter your 6-digit authenticator code.");
        setSubmitting(false);
        return;
      }

      if (!res.ok || !data.ok) {
        setError(data.error || "Authentication failed.");
        setSubmitting(false);
        return;
      }

      const targetPath = data.requiresMfaSetup
        ? `${cleanBase}/mfa-setup`
        : data.user?.role === "lead_handler"
          ? `${cleanBase}/leads`
          : cleanBase;
      window.location.assign(targetPath);
    } catch {
      setError("Network error while signing in.");
      setSubmitting(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to send reset request.");
      } else {
        setInfoMsg(
          data.message ||
            "If an active verified admin account matches that email, reset instructions have been sent."
        );
        setMode("reset");
      }
    } catch {
      setError("Network error requesting password reset.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: resetToken.trim(),
          newPassword: resetNewPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not reset password.");
      } else {
        setInfoMsg(data.message || "Password reset complete. Sign in with your new password.");
        setResetToken("");
        setResetNewPassword("");
        setPassword("");
        setRequiresTotp(false);
        setMode("signin");
      }
    } catch {
      setError("Network error resetting password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-[#0b1220] px-4 py-12"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <img
            src="/assets/icons/logo-mark.svg"
            alt="Shree Enterprises logo"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl border border-slate-200 bg-white p-1"
          />
          <div>
            <h1 className="font-display text-lg font-extrabold text-slate-900">
              Shree Enterprises CMS
            </h1>
            <p className="text-xs text-slate-500">
              Argon2id + Mandatory 2FA Admin Access
            </p>
          </div>
        </div>

        {infoMsg && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{infoMsg}</span>
          </div>
        )}

        {mode === "signin" && (
          <form onSubmit={handleSignIn} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-bold text-slate-700">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={requiresTotp}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#c62828] focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="admin-password" className="block text-xs font-bold text-slate-700">
                  Password
                </label>
                {!requiresTotp && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setInfoMsg(null);
                      setForgotEmail(email);
                      setMode("forgot");
                    }}
                    className="text-xs font-semibold text-[#c62828] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={requiresTotp}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#c62828] focus:outline-none disabled:bg-slate-100"
              />
            </div>

            {requiresTotp && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-totp"
                    className="flex items-center gap-1.5 text-xs font-bold text-amber-900"
                  >
                    <KeyRound className="h-4 w-4 text-amber-700" aria-hidden="true" />
                    <span>
                      {useRecovery
                        ? "Single-Use Recovery Code"
                        : "6-Digit Authenticator Code (Required)"}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setUseRecovery((v) => !v);
                      setError(null);
                    }}
                    className="text-[11px] font-bold text-[#c62828] underline"
                  >
                    {useRecovery ? "Use 6-digit code" : "Use recovery code"}
                  </button>
                </div>

                {useRecovery ? (
                  <input
                    id="admin-totp"
                    type="text"
                    required
                    autoFocus
                    maxLength={20}
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                    aria-label="Recovery code"
                    className="mt-2 min-h-[46px] w-full rounded-xl border border-amber-300 bg-white px-3.5 text-center font-mono text-base font-bold tracking-wider text-slate-900 focus:border-[#c62828] focus:outline-none"
                  />
                ) : (
                  <input
                    id="admin-totp"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    autoFocus
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                    className="mt-2 min-h-[46px] w-full rounded-xl border border-amber-300 bg-white px-3.5 text-center font-mono text-lg font-bold tracking-[0.3em] text-slate-900 focus:border-[#c62828] focus:outline-none"
                  />
                )}
              </div>
            )}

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
              disabled={submitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#c62828] px-4 text-sm font-bold text-white transition hover:bg-[#b71c1c] disabled:opacity-60"
            >
              {requiresTotp ? (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? "Verifying MFA..." : "Verify 2FA & Enter"}</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? "Signing in..." : "Sign In"}</span>
                </>
              )}
            </button>
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={handleForgotRequest} className="mt-6 space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Enter your verified admin email. We will issue a single-use, 15-minute reset token
              to your verified inbox (maximum 3 attempts per 15 minutes).
            </p>
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-bold text-slate-700">
                Admin Email
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#c62828] focus:outline-none"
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
              disabled={submitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f172a] px-4 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <MailQuestion className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? "Sending Reset Token..." : "Request Reset Token"}</span>
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode("signin");
                }}
                className="font-semibold text-slate-600 hover:text-slate-900"
              >
                Back to Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode("reset");
                }}
                className="font-semibold text-[#c62828] hover:underline"
              >
                Already have a token?
              </button>
            </div>
          </form>
        )}

        {mode === "reset" && (
          <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Enter your single-use reset token and choose a new password (minimum 12 characters
              with uppercase, lowercase, digit, and special symbol).
            </p>
            <div>
              <label htmlFor="reset-token" className="block text-xs font-bold text-slate-700">
                Single-Use Reset Token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 font-mono text-xs text-slate-900 focus:border-[#c62828] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reset-new-pw" className="block text-xs font-bold text-slate-700">
                New Strong Password (12+ chars)
              </label>
              <input
                id="reset-new-pw"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#c62828] focus:outline-none"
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
              disabled={submitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#c62828] px-4 text-sm font-bold text-white transition hover:bg-[#b71c1c] disabled:opacity-60"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? "Updating Password..." : "Reset Password & Sign In"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode("signin");
              }}
              className="block w-full text-center text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Return to Sign In
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Link href="/" className="inline-flex items-center gap-1 font-semibold hover:text-slate-800">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Public Website</span>
          </Link>
          <span>Lockout after 3 attempts · TOTP MFA</span>
        </div>
      </div>
    </main>
  );
}
