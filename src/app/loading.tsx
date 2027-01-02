export default function RootLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading page">
      <div className="space-y-6">
        <div className="h-10 w-2/3 max-w-md animate-pulse rounded-xl bg-slate-200" />
        <div className="h-5 w-full max-w-xl animate-pulse rounded-lg bg-slate-100" />
        <div className="grid gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
          ))}
        </div>
      </div>
    </div>
  );
}

