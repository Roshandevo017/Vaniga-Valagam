const toneStyles = {
  brand: "bg-brand-50 text-brand-700 border-brand-200",
  aqua: "bg-aqua-50 text-aqua-600 border-aqua-100",
  coral: "bg-coral-50 text-coral-600 border-coral-100",
  success: "bg-success-50 text-success-600 border-emerald-200 dark:border-emerald-800",
  warning: "bg-warning-50 text-warning-600 border-amber-200 dark:border-amber-800",
  danger: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
  neutral: "bg-surface-subtle text-ink-muted border-border",
};

export function Badge({ children, tone = "brand", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide leading-snug ${toneStyles[tone] || toneStyles.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
