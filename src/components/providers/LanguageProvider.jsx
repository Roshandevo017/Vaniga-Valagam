"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_LANGUAGE,
  getLanguageDirection,
  isSupportedLanguage,
  LANGUAGE_MAP,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
} from "@/lib/i18n/config";
import en from "../../../locales/en.json";
import ta from "../../../locales/ta.json";
import hi from "../../../locales/hi.json";
import ml from "../../../locales/ml.json";
import te from "../../../locales/te.json";
import kn from "../../../locales/kn.json";
import mr from "../../../locales/mr.json";
import bn from "../../../locales/bn.json";
import gu from "../../../locales/gu.json";
import ar from "../../../locales/ar.json";

const DICTIONARIES = { en, ta, hi, ml, te, kn, mr, bn, gu, ar };

// Only match known application messages. Never rewrite arbitrary record contents.
const messageKeys = new Map([
  ["common", ["requestTimedOut", "loading", "saving", "processing", "refreshing", "uploading", "submitting", "deleting"]],
  ["validation", ["requiredField", "invalidEmail", "invalidPhone"]],
  ["authentication", ["accessDenied", "unauthenticated"]],
  ["statuses", ["SUCCESS", "WARNING", "INFO"]],
  ["operations", ["actionFailed", "retry", "stockAdjustmentRecorded", "quantityMustBeAPositiveWholeNumber",
    "onlineShopSettingsSaved", "checkoutFailed", "unableToPlaceOrder"]],
].flatMap(([group, names]) => names.map(name => [en[group][name], group + "." + name])));

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  const parts = path.split(".");
  let cur = obj;
  for (const part of parts) {
    if (cur === null || typeof cur !== "object" || !(part in cur)) {
      return undefined;
    }
    cur = cur[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

function interpolate(str, vars) {
  if (!vars || typeof vars !== "object") return str;
  return str.replace(/\{(\w+)\}/g, (_m, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

const LanguageContext = createContext({
  language: DEFAULT_LANGUAGE,
  currentLanguage: LANGUAGE_MAP[DEFAULT_LANGUAGE],
  languages: SUPPORTED_LANGUAGES,
  mounted: false,
  setLanguage: () => {},
  t: (key, varsOrFallback) =>
    typeof varsOrFallback === "string" ? varsOrFallback : key,
  translateMessage: (message) => message,
  translateStatus: (status) => String(status || ""),
  translateRole: (role) => String(role || ""),
  formatDate: (val) => String(val || "-"),
  formatNumber: (val) => String(val ?? 0),
  formatDecimal: (val) => Number(val).toFixed(2),
  formatCurrency: (val, currency = "INR") => `${currency} ${Number(val || 0).toFixed(2)}`,
});

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(DEFAULT_LANGUAGE);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(saved)) {
        setLanguageState(saved);
        document.documentElement.lang = saved;
        document.documentElement.dir = getLanguageDirection(saved);
      } else {
        document.documentElement.lang = DEFAULT_LANGUAGE;
        document.documentElement.dir = getLanguageDirection(DEFAULT_LANGUAGE);
      }
    } catch {
      document.documentElement.lang = DEFAULT_LANGUAGE;
      document.documentElement.dir = getLanguageDirection(DEFAULT_LANGUAGE);
    } finally {
      setMounted(true);
    }

    const onStorage = (e) => {
      if (e.key === LANGUAGE_STORAGE_KEY && isSupportedLanguage(e.newValue)) {
        setLanguageState(e.newValue);
        document.documentElement.lang = e.newValue;
        document.documentElement.dir = getLanguageDirection(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLanguage = useCallback((nextLang) => {
    const resolved = isSupportedLanguage(nextLang) ? nextLang : DEFAULT_LANGUAGE;
    setLanguageState(resolved);
    if (typeof document !== "undefined") {
      document.documentElement.lang = resolved;
      document.documentElement.dir = getLanguageDirection(resolved);
    }
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, resolved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const currentLanguage = LANGUAGE_MAP[language] || LANGUAGE_MAP[DEFAULT_LANGUAGE];

  const t = useCallback(
    (key, varsOrFallback) => {
      const dict = DICTIONARIES[language] || DICTIONARIES.en;
      let resolved = getByPath(dict, key);
      if (resolved === undefined) {
        resolved = getByPath(DICTIONARIES.en, key);
      }
      if (resolved === undefined) {
        if (typeof varsOrFallback === "string") return varsOrFallback;
        const lastPart = String(key || "").split(".").pop() || "";
        return lastPart.replace(/([A-Z])/g, " $1").trim() || String(key || "");
      }
      if (varsOrFallback && typeof varsOrFallback === "object") {
        return interpolate(resolved, varsOrFallback);
      }
      return resolved;
    },
    [language]
  );

  const translateMessage = useCallback((message) => {
    if (typeof message !== "string") return message;
    const key = messageKeys.get(message);
    return key ? t(key, message) : message;
  }, [t]);

  const translateStatus = useCallback(
    (status) => {
      const code = String(status || "").trim().toUpperCase();
      if (!code) return "-";
      const translated = getByPath(DICTIONARIES[language], `statuses.${code}`) ?? getByPath(DICTIONARIES.en, `statuses.${code}`);
      return translated || code.replace(/_/g, " ");
    },
    [language]
  );

  const translateRole = useCallback(
    (role) => {
      const code = String(role || "").trim().toUpperCase();
      if (!code) return "-";
      const translated = getByPath(DICTIONARIES[language], `roles.${code}`) ?? getByPath(DICTIONARIES.en, `roles.${code}`);
      return translated || code.replace(/_/g, " ");
    },
    [language]
  );

  const formatDate = useCallback(
    (val, options) => {
      if (!val) return "-";
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return "-";
      return d.toLocaleString(
        currentLanguage.locale,
        options || {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }
      );
    },
    [currentLanguage.locale]
  );

  const formatNumber = useCallback(
    (val, options) => {
      const num = Number(val ?? 0);
      if (Number.isNaN(num)) return "0";
      return num.toLocaleString(currentLanguage.locale, options);
    },
    [currentLanguage.locale]
  );

  const formatDecimal = useMemo(() => new Intl.NumberFormat(currentLanguage.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format, [currentLanguage.locale]);

  const formatCurrency = useCallback(
    (val, currency = "INR") => {
      const num = Number(val ?? 0);
      try {
        return new Intl.NumberFormat(currentLanguage.locale, {
          style: "currency",
          currency: currency || "INR",
          maximumFractionDigits: 2,
        }).format(num);
      } catch {
        return `${currency} ${num.toFixed(2)}`;
      }
    },
    [currentLanguage.locale]
  );

  const value = useMemo(
    () => ({
      language,
      currentLanguage,
      languages: SUPPORTED_LANGUAGES,
      mounted,
      setLanguage,
      t,
      translateMessage,
      translateStatus,
      translateRole,
      formatDate,
      formatNumber,
      formatDecimal,
      formatCurrency,
    }),
    [
      language,
      currentLanguage,
      mounted,
      setLanguage,
      t,
      translateMessage,
      translateStatus,
      translateRole,
      formatDate,
      formatNumber,
      formatDecimal,
      formatCurrency,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useTranslation() {
  return useContext(LanguageContext);
}
