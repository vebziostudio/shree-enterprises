"use client";

import Link from "next/link";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0b1220] px-4 text-center text-white">
      <p className="text-xs font-bold uppercase tracking-widest text-[#f07832]">
        Temporary Issue
      </p>
      <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
        Something went wrong
      </h1>
      <p className="mt-3 max-w-md text-sm text-slate-300">
        Please retry or contact Shree Enterprises directly on +91 8446081010 or WhatsApp +91 7875359705.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="min-h-[44px] rounded-xl bg-[#c62828] px-5 text-sm font-bold text-white"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-700 px-5 text-sm font-bold text-white"
        >
          Return Home
        </Link>
      </div>
    </main>
  );
}

