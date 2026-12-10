export function Card({ children, className = "", interactive = false }) {
  return (
    <div
      className={`rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-[var(--shadow-card)] ${
        interactive
          ? "transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-elevated)]"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
