"use client";

import { useTheme } from "@/components/providers/ThemeProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Globe, Moon, Sun } from "lucide-react";

export function HeaderPreferences({ compact = false }) {
  const { isDark, mounted: themeMounted, toggleTheme } = useTheme();
  const { language, currentLanguage, languages, setLanguage, t } = useTranslation();
  const languageLabel = t("common.selectLanguage", "Select language");
  const themeLabel =
    themeMounted && isDark
      ? t("common.switchToLight", "Switch to Light Mode")
      : t("common.switchToDark", "Switch to Dark Mode");

  const control =
    "inline-flex min-h-10 items-center justify-center rounded-control border border-border bg-surface text-ink shadow-[0_1px_2px_rgba(12,41,34,0.03)] transition-all duration-200 hover:border-border-strong hover:bg-surface-muted";

  return (
    <div className="flex shrink-0 items-center gap-2">
      <label
        className={`relative cursor-pointer gap-2 px-2.5 text-xs font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary sm:px-3 ${control}`}
        title={languageLabel}
      >
        <Globe className="size-4 text-primary" aria-hidden="true" />
        <span aria-hidden="true" className={compact ? "hidden sm:inline" : undefined}>
          {currentLanguage.nativeName}
        </span>
        <select
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label={languageLabel}
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
        >
          {languages.map((lang) => (
            <option key={lang.code} value={lang.code} lang={lang.code}>
              {lang.nativeName}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={themeLabel}
        title={themeLabel}
        className={`w-10 ${control}`}
      >
        {themeMounted && isDark ? (
          <Sun className="size-4 text-[#E5A64B]" aria-hidden="true" />
        ) : (
          <Moon className="size-4 text-ink-muted" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
