"use client";

export function BusinessSearch({ value, onChange, inputRef }) {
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
        placeholder="Search businesses..."
        aria-label="Search businesses"
        className="w-full rounded-lg border border-border bg-surface-muted py-1.5 pr-7 pl-8 text-xs text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:bg-surface focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute top-1/2 right-2 -translate-y-1/2 text-xs text-ink-subtle hover:text-ink"
        >
          &times;
        </button>
      ) : null}
    </div>
  );
}
