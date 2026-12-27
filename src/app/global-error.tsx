"use client";

export default function RootGlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-IN">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#0b1220] px-4 text-center text-white">
        <h1 className="text-2xl font-bold">Unable to render page</h1>
        <p className="mt-2 text-sm text-slate-300">
          Please refresh or contact Shree Enterprises on +91 8446081010.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-xl bg-[#c62828] px-5 py-2.5 text-sm font-bold text-white"
        >
          Reload
        </button>
      </body>
    </html>
  );
}

