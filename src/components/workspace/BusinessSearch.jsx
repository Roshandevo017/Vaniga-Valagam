"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";

export function BusinessSearch({ value, onChange, inputRef }) {
  const { t } = useTranslation();
  return (
    <div className="relative">
      <svg
        className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("navigation.workspace.searchBusinesses")}
        aria-label={t("navigation.workspace.searchBusinesses")}
        className="min-h-11 w-full rounded-control border border-control-border bg-surface py-2 pr-12 pl-9 text-base text-ink"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          aria-label={t("navigation.workspace.clearSearch")}
          className="absolute top-1/2 right-0 size-11 -translate-y-1/2 text-xl text-ink-subtle hover:text-ink"
        >
          &times;
        </button>
      ) : null}
    </div>
  );
}
