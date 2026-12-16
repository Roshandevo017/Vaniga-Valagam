"use client";

import { BRAND_FIRST_WORD, BRAND_SECOND_WORD } from "@/lib/brand";

export function BrandWordmark({
  firstWord = BRAND_FIRST_WORD,
  secondWord = BRAND_SECOND_WORD,
  uppercase = false,
  className = "",
}) {
  return (
    <span
      className={`inline-flex items-baseline gap-[0.24em] whitespace-nowrap ${
        uppercase ? "uppercase" : ""
      } ${className}`}
    >
      <span>{firstWord}</span>
      <span className="sr-only"> </span>
      <span>{secondWord}</span>
    </span>
  );
}

export function BrandLogo({
  size = "md",
  showText = true,
  subtitle = "",
  dark = false,
  className = "",
}) {
  const boxSize =
    size === "sm"
      ? "h-8 w-8 rounded-[9px]"
      : size === "lg"
      ? "h-11 w-11 rounded-[13px]"
      : "h-9 w-9 rounded-[10px]";
  const textSize =
    size === "sm" ? "text-[15px]" : size === "lg" ? "text-xl" : "text-[17px]";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        aria-hidden="true"
        className={`relative grid shrink-0 place-items-center bg-[#0C2922] text-[#CBE88B] ring-1 ring-inset ring-white/15 shadow-[0_6px_16px_-4px_rgba(12,41,34,0.35)] ${boxSize}`}
      >
        <svg className="h-[58%] w-[58%]" viewBox="0 0 24 24" fill="none">
          <path
            d="M4.5 7.5L12 3.25L19.5 7.5V16.5L12 20.75L4.5 16.5V7.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            opacity="0.45"
          />
          <path
            d="M7.5 9.25L12 16.5L16.5 9.25"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="7.2" r="1.4" fill="currentColor" />
        </svg>
      </span>
      {showText ? (
        <span className="flex min-w-0 flex-col leading-none">
          <BrandWordmark
            className={`font-display truncate font-bold tracking-[-0.025em] ${textSize} ${
              dark ? "text-[#FAF9F6]" : "text-ink"
            }`}
          />
          {subtitle ? (
            <span
              className={`mt-0.5 truncate text-[11px] font-medium tracking-tight ${
                dark ? "text-[#A7BDAA]" : "text-ink-muted"
              }`}
            >
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
