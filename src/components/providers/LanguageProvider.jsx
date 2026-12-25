"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_LANGUAGE,
  getLanguageDirection,
  isSupportedLanguage,
  LANGUAGE_MAP,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
} from "@/lib/i18n/config";
import en from "../../../locales/en.json";

const LOCALE_LOADERS = {
  ta: () => import("../../../locales/ta.json"),
  hi: () => import("../../../locales/hi.json"),
  ml: () => import("../../../locales/ml.json"),
  te: () => import("../../../locales/te.json"),
  kn: () => import("../../../locales/kn.json"),
  mr: () => import("../../../locales/mr.json"),
  bn: () => import("../../../locales/bn.json"),
  gu: () => import("../../../locales/gu.json"),
  ar: () => import("../../../locales/ar.json"),
};

const loadedLocaleCache = { en };
const pendingLocaleLoads = new Map();

function loadLocaleDictionary(lang) {
  if (!lang || lang === "en" || loadedLocaleCache[lang]) {
    return Promise.resolve(loadedLocaleCache[lang] || en);
  }
  const loader = LOCALE_LOADERS[lang];
  if (!loader) {
    return Promise.resolve(en);
  }
  if (pendingLocaleLoads.has(lang)) {
    return pendingLocaleLoads.get(lang);
  }
  const promise = loader()
    .then((mod) => {
      const dict = mod?.default || mod;
      loadedLocaleCache[lang] = dict;
      return dict;
    })
    .catch(() => en)
    .finally(() => {
      pendingLocaleLoads.delete(lang);
    });
  pendingLocaleLoads.set(lang, promise);
  return promise;
}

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
  const [dictionaries, setDictionaries] = useState(() => ({ ...loadedLocaleCache }));
  const [mounted, setMounted] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const ensureLocaleLoaded = useCallback((lang) => {
    if (!lang || lang === "en" || loadedLocaleCache[lang]) {
      if (lang && loadedLocaleCache[lang]) {
        setDictionaries((prev) =>
          prev[lang] ? prev : { ...prev, [lang]: loadedLocaleCache[lang] }
        );
      }
      return;
    }
    loadLocaleDictionary(lang).then((dict) => {
      if (!isMountedRef.current) return;
      setDictionaries((prev) => (prev[lang] === dict ? prev : { ...prev, [lang]: dict }));
    });
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(saved)) {
        setLanguageState(saved);
        document.documentElement.lang = saved;
        document.documentElement.dir = getLanguageDirection(saved);
        ensureLocaleLoaded(saved);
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
        ensureLocaleLoaded(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [ensureLocaleLoaded]);

  const setLanguage = useCallback(
    (nextLang) => {
      const resolved = isSupportedLanguage(nextLang) ? nextLang : DEFAULT_LANGUAGE;
      setLanguageState(resolved);
      if (typeof document !== "undefined") {
        document.documentElement.lang = resolved;
        document.documentElement.dir = getLanguageDirection(resolved);
      }
      ensureLocaleLoaded(resolved);
      try {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, resolved);
      } catch {
        // ignore storage errors
      }
    },
    [ensureLocaleLoaded]
  );

  const currentLanguage = LANGUAGE_MAP[language] || LANGUAGE_MAP[DEFAULT_LANGUAGE];
  const activeDict = dictionaries[language] || dictionaries.en || en;

  const t = useCallback(
    (key, varsOrFallback) => {
      let resolved = getByPath(activeDict, key);
      if (resolved === undefined) {
        resolved = getByPath(en, key);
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
    [activeDict]
  );

  const translateMessage = useCallback(
    (message) => {
      if (typeof message !== "string") return message;
      const key = messageKeys.get(message);
      return key ? t(key, message) : message;
    },
    [t]
  );

  const translateStatus = useCallback(
    (status) => {
      const code = String(status || "").trim().toUpperCase();
      if (!code) return "-";
      const translated = getByPath(activeDict, `statuses.${code}`) ?? getByPath(en, `statuses.${code}`);
      return translated || code.replace(/_/g, " ");
    },
    [activeDict]
  );

  const translateRole = useCallback(
    (role) => {
      const code = String(role || "").trim().toUpperCase();
      if (!code) return "-";
      const translated = getByPath(activeDict, `roles.${code}`) ?? getByPath(en, `roles.${code}`);
      return translated || code.replace(/_/g, " ");
    },
    [activeDict]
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
