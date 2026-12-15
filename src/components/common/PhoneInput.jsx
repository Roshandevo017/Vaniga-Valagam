"use client";

import { useCallback, useId, useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/components/providers/LanguageProvider";
import {
  COUNTRY_CODES,
  DEFAULT_COUNTRY,
  clampNationalNumber,
  extractDialCode,
  findCountryByCode,
  findCountryByDialCode,
  normalizePhoneToE164,
  validatePhone,
} from "@/lib/phone";

const FIELD_CLASS =
  "w-full min-h-11 rounded-control border bg-surface text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus has-disabled:bg-disabled has-disabled:text-on-disabled";

const COUNTRY_PICKER_CLASS =
  "relative flex shrink-0 focus-within:bg-brand-100 items-center gap-1 self-stretch px-3 text-sm text-ink cursor-pointer select-none";

const FLAG_CLASS = "text-lg leading-none";

const DIAL_CODE_CLASS =
  "font-mono text-sm text-ink disabled:text-ink-muted";

const ARROW_CLASS =
  "ml-1 text-xs text-ink-muted pointer-events-none";

const NATIONAL_INPUT_CLASS =
  "min-w-0 flex-1 border-0 bg-transparent px-2 py-2 text-sm text-ink placeholder:text-ink-subtle disabled:bg-transparent disabled:text-ink-muted focus:ring-0 focus:border-0 outline-none";

const LABEL_CLASS =
  "block text-xs font-medium text-ink";

const INFO_ICON_CLASS =
  "w-3 h-3 text-ink-muted cursor-help inline-block ml-1 align-middle";

export function PhoneInput({
  value = "",
  onChange,
  label,
  required = false,
  disabled = false,
  defaultCountryCode = DEFAULT_COUNTRY,
  error = null,
}) {
  const { t, language } = useTranslation();
  const id = useId();
  const [countryCode, setCountryCode] = useState(defaultCountryCode);

  // Derive the country from the value's dial code whenever the external value changes.
  useEffect(() => {
    if (value && value.startsWith("+")) {
      const dialCode = extractDialCode(value);
      const matched = findCountryByDialCode(dialCode);
      if (matched && matched.code !== countryCode) {
        setCountryCode(matched.code);
      }
    }
  }, [value, countryCode]);

  const country = useMemo(() => findCountryByCode(countryCode), [countryCode]);

  const normalized = useMemo(() => normalizePhoneToE164(value, defaultCountryCode), [value, defaultCountryCode]);

  // Extract the national number (digits after country code) for display in the input.
  const nationalDigits = useMemo(() => {
    if (!normalized) return "";
    const prefix = `+${country.dialCode}`;
    return normalized.startsWith(prefix) ? normalized.slice(prefix.length) : "";
  }, [normalized, country]);

  const handleNationalChange = useCallback(
    (e) => {
      const raw = e.target.value;
      const clamped = clampNationalNumber(raw, country);
      const e164 = `+${country.dialCode}${clamped}`;
      onChange?.(e164);
    },
    [country, onChange]
  );

  const handleCountryChange = useCallback(
    (e) => {
      const nextCountry = e.target.value;
      setCountryCode(nextCountry);
      const c = findCountryByCode(nextCountry);
      const currentDigits = nationalDigits.replace(/\D/g, "").replace(/^0+/, "");
      const clamped = clampNationalNumber(currentDigits, c);
      const e164 = `+${c.dialCode}${clamped}`;
      onChange?.(e164);
    },
    [nationalDigits, onChange]
  );

  const validation = useMemo(() => validatePhone(value || "", defaultCountryCode), [value, defaultCountryCode]);
  const hasError = Boolean(error || validation.error);
  const inputClass = hasError ? "border-danger" : "border-control-border";

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        <label htmlFor={id} className={LABEL_CLASS}>
          {label ?? t("common.contactPhone", "Contact phone")}{required && <span aria-hidden="true" className="text-danger"> *</span>}
        </label>
        <svg
          className={INFO_ICON_CLASS}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M11.25 11.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM12 7.5v4.5m0 4.5v3m-7.5-7.5h7.5m-7.5 3h7.5m-7.5-3h.008v.008H12m0 0h.008v.008h-.008V7.5Z"
          />
        </svg>
      </div>
      <div className="relative mt-1 w-full">
        <div className={`${FIELD_CLASS} ${inputClass} flex min-w-0 items-stretch overflow-hidden p-0`}>
          <div className={COUNTRY_PICKER_CLASS}>
            <span className={FLAG_CLASS}>{country.flag}</span>
            <span className={DIAL_CODE_CLASS}>+{country.dialCode}</span>
            <span className={ARROW_CLASS}>▾</span>
            <select
              disabled={disabled}
              value={countryCode}
              onChange={handleCountryChange}
              className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
              aria-label={t("common.countryCode", "Country code")}
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  +{c.dialCode} {c.label}
                </option>
              ))}
            </select>
          </div>
          <input
            type="tel"
            id={id}
            aria-invalid={hasError}
            aria-describedby={hasError ? id + "-error" : undefined}
            required={required}
            disabled={disabled}
            value={nationalDigits}
            onChange={handleNationalChange}
            placeholder={country.placeholder}
            maxLength={country.maxNationalLength}
            className={NATIONAL_INPUT_CLASS}
          />
        </div>
      </div>
      {error ? (
        <p id={id + "-error"} className="mt-1 text-xs text-danger-600" role="alert">
          {error}
        </p>
      ) : validation.error ? (
        <p id={id + "-error"} className="mt-1 text-xs text-danger-600" role="alert">
          {language === "en" ? validation.error : t("validation.invalidPhone", validation.error)}
        </p>
      ) : null}
    </div>
  );
}

export default PhoneInput;
