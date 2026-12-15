"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { PublicLinks } from "./PublicFrame";
import { Demo } from "./Demo";
import s from "./landing.module.css";

export function Navigation() {
  const [announcement, showAnnouncement] = useState(true);
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const trigger = useRef(null);
  const products = useRef(null);
  const { isDark, toggleTheme } = useTheme();
  const { language, languages, setLanguage, t } = useTranslation();

  useEffect(() => {
    function dismiss(event) {
      if (event.type === "keydown" && event.key !== "Escape") return;
      const escape = event.key === "Escape";
      if (escape && products.current.open) {
        products.current.open = false;
        products.current.querySelector("summary")?.focus();
        return;
      }
      if (escape && trigger.current.getAttribute("aria-expanded") === "true") trigger.current.focus();
      const link = event.target.closest("a");
      if (escape || link || !products.current.contains(event.target)) products.current.open = false;
      if (escape || link || !menu.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("click", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("click", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, []);

  return (
    <header data-open={open}>
      {announcement && <aside>
        <a href="#shop">{t("landing.public.shop")} →</a>
        <button aria-label={t("common.dismiss")} onClick={() => showAnnouncement(false)}>×</button>
      </aside>}
      <nav ref={menu} aria-label={t("navigation.workspace.menu")}>
        <a href="#home" className={s.logo}><i aria-hidden="true" />Vaniga Valagam</a>
        <button ref={trigger} className={s.menu} aria-expanded={open} aria-controls="retail-links" onClick={() => setOpen(!open)}>
          {open ? t("common.close") : t("landing.public.menu")}
        </button>
        <div className={s.links} id="retail-links">
          <a href="#features">{t("landing.nav.features", "Features")}</a>
          <a href="#how-it-works">{t("landing.nav.howItWorks", "How it works")}</a>
          <a href="#pricing">{t("landing.nav.pricing", "Pricing")}</a>
          <details ref={products}>
            <summary>{t("landing.public.explore")}</summary>
            <div>
              <a href="#solutions">{t("landing.public.workflows")}</a>
              <a href="#business-solutions">{t("landing.public.types")}</a>
              <a href="#faq">{t("landing.nav.faq")}</a>
              <PublicLinks legalOnly />
              <label>{t("common.selectLanguage")}
                <select value={language} onChange={e => setLanguage(e.target.value)}>
                  {languages.map(lang => <option value={lang.code} key={lang.code}>{lang.nativeName}</option>)}
                </select>
              </label>
              <button onClick={toggleTheme}>{t(isDark ? "common.switchToLight" : "common.switchToDark")}</button>
            </div>
          </details>
          <Link href="/login">{t("landing.nav.login", "Login")}</Link>
        </div>
        <Link href="/register" className={s.primary}>{t("landing.nav.getStarted", "Get Started")}</Link>
      </nav>
    </header>
  );
}

export function Introduction() {
  const { t } = useTranslation();
  return (
    <div className={s.intro}>
      <h1>{t("landing.intro.first")}<br />{t("landing.intro.second")}</h1>
      <p>{t("landing.intro.body")}</p>
      <div className={s.actions}><Demo /><a href="#how-it-works">{t("landing.public.more")} ↘</a></div>
    </div>
  );
}

export function PricingAndFaq({ publicPlans }) {
  const { t, formatNumber } = useTranslation();
  return (
    <>
      <section className={s.wrap + " " + s.block} id="pricing" aria-labelledby="pricing-heading">
        <h2 id="pricing-heading">{t("operations.pricingPlans")}</h2>
        <div className={s.plans}>
          {publicPlans.map(plan => (
            <article key={plan.id} data-featured={plan.featured}>
              <h3>{plan.name}</h3>
              <p>{plan.tagline}</p>
              <div><strong>₹{formatNumber(plan.monthlyPrice)}</strong> / {t("operations.month")}</div>
              <b>{plan.limits}</b>
              <ul>
                {plan.features.map(feature => <li key={feature}>{feature}</li>)}
              </ul>
              <Link className={s.primary} href={`/register?plan=${plan.id}`}>{t("landing.planGuide." + plan.id, plan.ctaLabel)}</Link>
            </article>
          ))}
        </div>
      </section>
      <section className={s.wrap + " " + s.faq} id="faq">
        <h2>{t("operations.commonQuestions")}</h2>
        {["branch", "purchase", "payment", "start"].map(topic => (
          <details key={topic} name="faq">
            <summary>{t("landing.planGuide." + topic + "Question")}</summary>
            <p>{t("landing.planGuide." + topic + "Answer")}</p>
          </details>
        ))}
      </section>
    </>
  );
}

export function LandingFooter({ year }) {
  const { t } = useTranslation();
  return (
    <footer className={s.wrap} id="legal">
      <a href="#home">{t("landing.public.top")} ↑</a>
      <a href="#features">{t("landing.nav.features")}</a>
      <a href="#pricing">{t("landing.nav.pricing")}</a>
      <a href="#faq">{t("landing.nav.faq")}</a>
      <PublicLinks />
      <span>© {year} Vaniga Valagam. {t("landing.footer.rights")}</span>
      <div aria-hidden="true">Vaniga Valagam</div>
    </footer>
  );
}
