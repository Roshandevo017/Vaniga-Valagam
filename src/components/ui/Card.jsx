export function Card({ children, className = "", interactive = false }) {
  return (
    <div
      className={`min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-6 ${
        interactive
          ? "transition-shadow duration-(--control-duration) motion-reduce:transition-none hover:shadow-elevated"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
