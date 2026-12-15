"use client";

import Link from "next/link";
import { HeaderPreferences } from "@/components/ui/HeaderPreferences";
import { useTranslation } from "@/components/providers/LanguageProvider";
import s from "./public.module.css";

const links = [
  ["/privacy-policy", "landing.public.privacy"],
  ["/terms", "landing.public.terms"],
  ["/contact", "landing.public.contact"],
  ["/login", "landing.nav.login"],
  ["/register", "landing.public.register"],
];

export function PublicLinks({ legalOnly = false }) {
  const { t } = useTranslation();
  const entries = legalOnly ? links.slice(0, 3) : links;
  return entries.map(([href, key]) => <Link href={href} key={href}>{t(key)}</Link>);
}

export function PublicFrame({ children }) {
  const { t } = useTranslation();
  return (
    <div className={s.frame}>
      <header className={s.header}>
        <Link href="/" className={s.brand} aria-label={t("common.appName")}>
          <i aria-hidden="true" />Vaniga Valagam
        </Link>
        <HeaderPreferences compact />
      </header>
      <main className={s.main}>{children}</main>
      <footer className={s.footer}>
        <Link href="/">{t("landing.nav.home")}</Link>
        <PublicLinks />
      </footer>
    </div>
  );
}

export function LegalPage({ documentKey }) {
  const { t } = useTranslation();
  return (
    <PublicFrame>
      <article className={s.document}>
        <h1>{t(documentKey)}</h1>
        <section className={s.panel}>
          <h2>{t("landing.public.pending")}</h2>
          <p>{t("landing.public.approval")}</p>
          <Link href="/contact">{t("landing.public.contact")} ↗</Link>
        </section>
      </article>
    </PublicFrame>
  );
}
