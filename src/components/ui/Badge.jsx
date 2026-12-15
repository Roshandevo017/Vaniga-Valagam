const toneStyles = {
  brand: "bg-brand-50 text-accent border-brand-200",
  aqua: "bg-brand-50 text-accent border-brand-200",
  coral: "bg-danger-50 text-danger border-danger-200",
  success: "bg-success-50 text-success border-success/25",
  warning: "bg-warning text-surface border-warning",
  danger: "bg-danger-50 text-danger border-danger-200",
  neutral: "bg-surface text-ink border-border-strong",
};

export function Badge({ children, tone = "brand", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 max-w-full rounded-chip border-2 px-3 py-1 font-mono text-[13px] leading-[1.3] uppercase tracking-[.015em] break-words ${toneStyles[tone] || toneStyles.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
