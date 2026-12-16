"use client";

export function KpiCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = "emerald",
  surface = "default",
  trend,
  className = "",
}) {
  const isForest = surface === "forest";
  const isSage = surface === "sage";

  const toneClasses = {
    emerald: "bg-brand-50 text-brand-700 border-brand-200/70 dark:text-accent",
    blue: "bg-brand-50 text-brand-700 border-brand-200/70 dark:text-accent",
    sage: "bg-brand-50 text-forest-800 border-brand-200/70 dark:text-accent",
    violet: "bg-surface-muted text-olive border-border-strong",
    cyan: "bg-info-50 text-info border-border-strong",
    amber: "bg-warning-50 text-warning-700 border-amber/40",
    terracotta: "bg-danger-50 text-terracotta border-terracotta/30",
    danger: "bg-danger-50 text-danger-700 border-danger-200",
  };

  const containerClass = isForest
    ? "border-[#124C3C] bg-[#0C2922] text-[#FAF9F6] shadow-elevated"
    : isSage
    ? "border-brand-200/80 bg-brand-50/75 text-ink shadow-card"
    : "border-border bg-surface text-ink shadow-card hover:border-border-strong hover:shadow-elevated";

  return (
    <div
      className={`group relative overflow-hidden rounded-card border p-5 transition-all duration-200 ease-[cubic-bezier(0.2,0,0,1)] ${containerClass} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`text-[11px] font-bold uppercase tracking-[0.06em] ${
            isForest ? "text-[#A7BDAA]" : "text-ink-muted"
          }`}
        >
          {label}
        </span>
        {Icon ? (
          <span
            className={`grid size-9 shrink-0 place-items-center rounded-xl border ${
              isForest
                ? "border-white/15 bg-white/10 text-[#CBE88B]"
                : toneClasses[tone] || toneClasses.emerald
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div
          className={`font-display text-2xl font-bold tracking-tight tabular-nums sm:text-[1.75rem] ${
            isForest ? "text-[#FAF9F6]" : "text-ink"
          }`}
        >
          {value}
        </div>
        {trend ? (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isForest
                ? "bg-[#CBE88B]/15 text-[#CBE88B]"
                : "bg-surface-muted text-ink-muted"
            }`}
          >
            {trend}
          </span>
        ) : null}
      </div>

      {subtitle ? (
        <div
          className={`mt-1.5 text-xs leading-relaxed ${
            isForest ? "text-[#A7BDAA]" : "text-ink-muted"
          }`}
        >
          {subtitle}
        </div>
      ) : null}
    </div>
  );
}
