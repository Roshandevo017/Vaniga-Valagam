const toneStyles = {
  brand: "bg-brand-50 text-brand-700 border-brand-200/80 dark:text-accent",
  emerald: "bg-brand-50 text-brand-700 border-brand-200/80 dark:text-accent",
  sage: "bg-brand-50 text-forest-800 border-brand-200/70 dark:text-accent",
  forest: "bg-[#0C2922] text-[#CBE88B] border-[#124C3C]",
  amber: "bg-warning-50 text-warning-700 border-amber/40",
  terracotta: "bg-danger-50 text-terracotta border-terracotta/30",
  olive: "bg-surface-muted text-olive border-border-strong",
  aqua: "bg-info-50 text-info border-border-strong",
  violet: "bg-brand-50 text-forest-800 border-brand-200/70 dark:text-accent",
  coral: "bg-danger-50 text-danger-700 border-danger-200",
  success: "bg-success-50 text-success-700 border-success-300/60 dark:border-success/30",
  warning: "bg-warning-50 text-warning-700 border-amber/45",
  danger: "bg-danger-50 text-danger-700 border-danger-200",
  neutral: "bg-surface-muted text-ink-muted border-border",
};

export function Badge({ children, tone = "brand", className = "" }) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-chip border px-2.5 py-0.5 text-xs font-semibold leading-5 tracking-tight break-words ${
        toneStyles[tone] || toneStyles.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
