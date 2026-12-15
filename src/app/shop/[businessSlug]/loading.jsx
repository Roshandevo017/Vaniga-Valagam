export default function ShopLoading() {
  return (
    <div
      role="status"
      aria-label="Loading shop"
      className="min-h-screen bg-slate-50"
    >
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-6 p-5 motion-safe:animate-pulse">
          <div className="size-11 rounded-xl bg-slate-200" />
          <div className="h-6 w-32 rounded bg-slate-100" />
          <div className="h-11 flex-1 rounded-xl bg-slate-100" />
        </div>
      </div>
      <div className="mx-auto max-w-7xl space-y-5 p-5 motion-safe:animate-pulse">
        <div className="h-7 w-48 rounded bg-slate-200" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="aspect-square rounded-lg bg-slate-100" />
              <div className="h-4 w-4/5 rounded bg-slate-100" />
              <div className="h-5 w-1/2 rounded bg-slate-200" />
              <div className="h-11 rounded-lg bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
