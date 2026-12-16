const surfaceStyles = {
  default: "border border-border bg-surface shadow-card",
  elevated: "border border-border bg-elevated shadow-elevated",
  porcelain: "border border-border bg-porcelain shadow-card",
  sage: "border border-brand-200/70 bg-brand-50/65 shadow-card",
  forest: "border border-white/12 bg-[#0C2922] text-[#FAF9F6] shadow-elevated",
  glass: "vv-glass-light",
};

export function Card({
  children,
  className = "",
  interactive = false,
  glass = false,
  surface = "default",
}) {
  const resolvedSurface = glass
    ? surfaceStyles.glass
    : surfaceStyles[surface] || surfaceStyles.default;

  return (
    <div
      className={`min-w-0 rounded-card p-4 sm:p-6 ${resolvedSurface} ${
        interactive
          ? "transition-all duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none hover:-translate-y-0.5 hover:border-border-strong hover:shadow-elevated"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
