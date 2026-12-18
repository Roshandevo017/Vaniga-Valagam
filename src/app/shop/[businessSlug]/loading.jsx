export default function Loading(){
  return <main role="status" aria-label="Loading catalogue" className="mx-auto max-w-7xl p-6 motion-safe:animate-pulse">
    <div className="mb-8 h-12 w-2/3 rounded-xl bg-slate-200"/>
    <div className="mb-8 h-80 rounded-3xl bg-slate-200"/>
    <div className="grid grid-cols-2 gap-5 md:grid-cols-4">{[1,2,3,4].map(i=><div key={i} className="h-64 rounded-xl bg-slate-100"/>)}</div>
  </main>
}
