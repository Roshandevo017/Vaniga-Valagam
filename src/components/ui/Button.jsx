import Link from "next/link";
import { Spinner } from "@/components/ui/LoadingState";

const variantStyles = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "bg-ink text-surface hover:bg-primary hover:text-on-primary",
  outline: "border border-control-border bg-surface text-ink hover:bg-surface-subtle",
  ghost: "text-ink-muted hover:bg-surface-subtle hover:text-ink",
};

const sizeStyles = {
  sm: "min-h-11 sm:min-h-9 px-3.5 py-1.5 text-sm",
  md: "min-h-11 px-4 py-2 text-sm",
  lg: "px-6 py-3.5 text-base",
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
  const classes = `inline-flex max-w-full items-center justify-center gap-2 rounded-control text-center font-medium leading-[1.3] transition-colors duration-(--control-duration) focus-visible:outline-focus cursor-pointer disabled:pointer-events-none disabled:bg-disabled disabled:text-on-disabled ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${className}`;

  if (href && !isDisabled) {
    return (
      <Link href={href} onClick={onClick} tabIndex={tabIndex} className={classes} {...rest}>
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
