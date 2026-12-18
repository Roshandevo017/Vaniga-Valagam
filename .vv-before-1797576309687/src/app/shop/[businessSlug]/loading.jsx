export default function ShopLoading() {
  return (
    <div
      role="status"
      aria-label="Loading shop"
      className="min-h-screen bg-background"
    >
      <div className="border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-5 py-4">
          <div className="vv-skeleton size-11 rounded-xl" />
          <div className="vv-skeleton h-6 w-36 rounded-lg" />
          <div className="vv-skeleton h-11 flex-1 rounded-xl" />
          <div className="vv-skeleton hidden h-10 w-28 rounded-xl sm:block" />
        </div>
      </div>
      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8">
        <div className="vv-skeleton h-56 w-full rounded-2xl sm:h-72" />
        <div className="vv-skeleton h-7 w-48 rounded-lg" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className="space-y-3 rounded-2xl border border-border bg-surface p-3.5 shadow-card"
            >
              <div className="vv-skeleton aspect-square rounded-xl" />
              <div className="vv-skeleton h-4 w-4/5 rounded" />
              <div className="vv-skeleton h-5 w-1/2 rounded" />
              <div className="vv-skeleton h-10 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
