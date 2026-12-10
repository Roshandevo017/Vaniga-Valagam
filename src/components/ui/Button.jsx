import Link from "next/link";
import { Spinner } from "@/components/ui/LoadingState";

const variantStyles = {
  primary:
    "bg-canva-gradient text-white shadow-[0_6px_20px_-4px_rgb(125_42_232/0.45)] hover:brightness-110 focus-visible:outline-brand-600",
  secondary:
    "bg-ink text-surface shadow-sm hover:opacity-90 focus-visible:outline-ink",
  outline:
    "border border-border-strong bg-surface text-ink hover:border-brand-500 hover:bg-brand-50/50 focus-visible:outline-brand-600",
  ghost:
    "text-ink-muted hover:bg-surface-subtle hover:text-ink focus-visible:outline-brand-600",
};

const sizeStyles = {
  sm: "min-h-9 px-4 py-1.5 text-sm rounded-full",
  md: "min-h-11 px-6 py-2 text-sm rounded-full",
  lg: "min-h-12 px-7 py-2.5 text-base rounded-full",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  href,
  type = "button",
  onClick,
  tabIndex,
  loading = false,
  loadingText,
  disabled = false,
  ...rest
}) {
  const isDisabled = Boolean(disabled || loading);
  const classes = `inline-flex items-center justify-center gap-2 text-center font-semibold leading-snug transition-all duration-200 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer disabled:pointer-events-none disabled:opacity-50 ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${className}`;

  if (href) {
    return (
      <Link href={href} tabIndex={tabIndex} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      tabIndex={tabIndex}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={classes}
      {...rest}
    >
      {loading ? <Spinner size="sm" /> : null}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}
