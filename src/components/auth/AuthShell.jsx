"use client";

import { PublicFrame } from "@/components/storefront/PublicFrame";
import { ErrorIndicatorLine } from "@/components/ui/ErrorIndicatorLine";
import { useTranslation } from "@/components/providers/LanguageProvider";
import s from "@/components/storefront/public.module.css";

export function AuthShell({ title, subtitle, children, wide = false, error }) {
  return (
    <PublicFrame>
      <ErrorIndicatorLine className="fixed top-0 bottom-auto z-50" />
      <div className={wide ? s.wide : s.account}>
        <div>
          <h1>{title}</h1>
          {subtitle && <p className={s.subtitle}>{subtitle}</p>}
        </div>
        <div className={s.panel}>
          {error && <p className="mb-4 rounded-control bg-danger-50 p-3 text-sm text-danger" role="alert">{error}</p>}
          {children}
        </div>
      </div>
    </PublicFrame>
  );
}

export function PasswordToggle({ visible, onToggle }) {
  const { t } = useTranslation();
  const label = t(visible ? "landing.access.hide" : "landing.access.show");
  return (
    <button type="button" onClick={onToggle} aria-label={label} title={label}
      className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-control text-ink-muted hover:text-accent">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
        <circle cx="12" cy="12" r="3" />
        {visible && <path d="M3 3L21 21" />}
      </svg>
    </button>
  );
}
