import Link from "next/link";
import { Spinner } from "@/components/ui/LoadingState";

const variantStyles = {
  primary:
    "bg-primary text-on-primary shadow-[0_1px_2px_rgba(12,41,34,0.18),0_4px_12px_rgba(35,107,80,0.2)] hover:bg-primary-hover hover:shadow-[0_6px_18px_rgba(18,76,60,0.24)] active:bg-primary-active active:scale-[0.97]",
  forest:
    "bg-[#0C2922] text-[#FAF9F6] shadow-[0_2px_8px_rgba(12,41,34,0.22)] hover:bg-[#124C3C] active:scale-[0.97]",
  lime:
    "bg-[#CBE88B] text-[#0C2922] font-bold shadow-[0_2px_10px_rgba(203,232,139,0.22)] hover:bg-[#d8f0a2] active:scale-[0.97]",
  secondary:
    "bg-[#0C2922] text-[#FAF9F6] shadow-card hover:bg-[#124C3C] dark:bg-[#1a3129] dark:hover:bg-[#234338] active:scale-[0.97]",
  outline:
    "border border-border-strong bg-surface text-ink shadow-[0_1px_2px_rgba(12,41,34,0.04)] hover:bg-surface-muted hover:border-primary/40 active:scale-[0.97]",
  ghost:
    "text-ink-muted hover:bg-surface-muted hover:text-ink active:scale-[0.97]",
  danger:
    "bg-danger text-white shadow-card hover:bg-danger-600 active:scale-[0.97]",
  subtle:
    "bg-brand-50 text-brand-700 border border-brand-200/70 hover:bg-brand-100 active:scale-[0.97]",
};

const sizeStyles = {
  xs: "min-h-8 px-2.5 py-1 text-xs",
  sm: "min-h-[34px] px-3.5 py-1.5 text-xs sm:text-sm",
  md: "min-h-[42px] px-4 py-2 text-sm",
  lg: "min-h-12 px-6 py-3 text-[15px]",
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
  const classes = `inline-flex max-w-full items-center justify-center gap-2 rounded-control text-center font-semibold leading-[1.3] transition-all duration-200 ease-[cubic-bezier(0.2,0,0,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer disabled:pointer-events-none disabled:opacity-55 ${
    variantStyles[variant] || variantStyles.primary
  } ${sizeStyles[size] || sizeStyles.md} ${className}`;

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
