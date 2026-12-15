"use client";

import { useTheme } from "@/components/providers/ThemeProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";

export function HeaderPreferences({ compact = false }) {
  const { isDark, mounted: themeMounted, toggleTheme } = useTheme();
  const { language, currentLanguage, languages, setLanguage, t } = useTranslation();
  const languageLabel = t("common.selectLanguage", "Select language");
  const themeLabel = themeMounted && isDark
    ? t("common.switchToLight", "Switch to Light Mode")
    : t("common.switchToDark", "Switch to Dark Mode");
  const control = "inline-flex min-h-11 items-center justify-center rounded-control border border-border-strong bg-surface text-ink transition-colors duration-(--control-duration) hover:bg-surface-subtle";

  return (
    <div className="flex shrink-0 items-center gap-2">
      <label className={`relative gap-2 px-3 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${control}`} title={languageLabel}>
        <svg className="size-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20" />
        </svg>
        <span aria-hidden="true" className={compact ? "hidden sm:inline" : undefined}>
          {currentLanguage.nativeName}
        </span>
        <select
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label={languageLabel}
          value={language}
          onChange={event => setLanguage(event.target.value)}
        >
          {languages.map(lang => (
            <option key={lang.code} value={lang.code} lang={lang.code}>{lang.nativeName}</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel} className={`w-11 ${control}`}>
        {themeMounted && isDark ? (
          <svg
            className="h-4.5 w-4.5 text-accent"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.9}
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
            />
          </svg>
        ) : (
          <svg
            className="h-4.5 w-4.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.9}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
