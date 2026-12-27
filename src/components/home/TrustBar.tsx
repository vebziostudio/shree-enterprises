import React from "react";
import type { TrustCounter } from "@/lib/types";

export function TrustBar({ counters }: { counters: TrustCounter[] }) {
  const verifiedCounters = counters.filter((c) => c.isVerified && c.value !== null);

  if (verifiedCounters.length === 0) return null;

  const gridColsClass =
    verifiedCounters.length === 1
      ? "max-w-md grid-cols-1"
      : verifiedCounters.length === 2
        ? "max-w-3xl grid-cols-2"
        : verifiedCounters.length === 3
          ? "max-w-5xl grid-cols-1 sm:grid-cols-3"
          : "max-w-7xl grid-cols-2 lg:grid-cols-4";

  return (
    <section aria-label="Verified store trust metrics" className="border-b border-slate-200 bg-white py-8">
      <div className={`mx-auto grid gap-6 px-4 sm:px-6 lg:px-8 ${gridColsClass}`}>
        {verifiedCounters.map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-[var(--bg-primary)] px-6 py-4 text-center"
          >
            <p className="font-display text-3xl font-extrabold tracking-tight text-[#0f172a] sm:text-4xl">
              <span>{item.value}</span>
              <span className="text-[#c62828]">{item.suffix}</span>
            </p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-600">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
