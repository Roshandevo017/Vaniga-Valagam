"use client";

import { useId, useRef, useState } from "react";
import { COUNTRY_CODES, DEFAULT_COUNTRY, findCountryByCode } from "@/lib/phone";
import { useMotion } from "./Motion";
import { useTranslation } from "@/components/providers/LanguageProvider";
import s from "./landing.module.css";

const fields = [
  ["name", "operations.fullName", "text", "name"],
  ["business", "landing.access.business", "text", "organization"],
  ["email", "landing.public.email", "email", "email"],
  ["phone", "operations.phoneNumber", "tel", "tel-national"],
];

// No public booking operation exists. Keep drafts local to the open dialog.
function RequestDraft() {
  const { t: ui } = useTranslation();
  const prefix = useId();
  const [errors, setErrors] = useState({});
  const [draft, setDraft] = useState("");
  function preview(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const invalid = {};
    for (const [key] of fields) {
      if (!data.get(key).trim()) invalid[key] = ui("validation.requiredField");
    }
    const email = data.get("email").trim();
    if (email && (!form.elements.email.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) {
      invalid.email = ui("validation.invalidEmail");
    }
    const country = findCountryByCode(data.get("country"));
    const phone = data.get("phone").replace(/[\s()-]/g, "");
    if (!/^\d+$/.test(phone) || phone.length !== country.maxNationalLength) {
      invalid.phone = "Enter " + country.maxNationalLength + " digits without the country code.";
    }
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      form.elements.namedItem(Object.keys(invalid)[0]).focus();
      return;
    }
    setDraft(["Demo request for " + data.get("business").trim(), data.get("name").trim(), email,
      "+" + country.dialCode + phone, data.get("message").trim()].filter(Boolean).join("\n"));
  }

  return (
    <details className={s.draft}>
      <summary>Prepare a request locally</summary>
      <p>Booking is unavailable. You can preview your details here. Nothing is sent or saved.</p>
      <form method="dialog" noValidate onSubmit={preview} onChange={() => setDraft("")}>
        {fields.map(([key, label, type, autoComplete]) => (
          <div key={key}>
            <label htmlFor={prefix + key}>{ui(label)}</label>
            <span>
              {key === "phone" && <select name="country" aria-label={ui("common.countryCode")} defaultValue={DEFAULT_COUNTRY}>
                {COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.code} +{c.dialCode}</option>)}
              </select>}
              <input id={prefix + key} name={key} type={type} autoComplete={autoComplete} required maxLength={type === "email" ? 254 : 120}
                aria-invalid={!!errors[key]} aria-describedby={errors[key] ? prefix + "error-" + key : undefined} />
            </span>
            {errors[key] && <em id={prefix + "error-" + key} role="alert">{errors[key]}</em>}
          </div>
        ))}
        <label>What would you like to see? (optional)<textarea name="message" maxLength={500} /></label>
        <button className={s.primary}>Preview request</button>
        {draft && <output>Unsent draft{"\n"}{draft}</output>}
      </form>
    </details>
  );
}

export function Demo() {
  const { t } = useTranslation();
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const { restart } = useMotion();
  return (
    <>
      <button className={s.primary} onClick={() => {
        setOpen(true);
        dialog.current.showModal();
      }}>{t("landing.public.demo")}</button>
      <dialog ref={dialog} aria-label="Sales demo" onClose={() => setOpen(false)}>
        <button className={s.close} aria-label={t("common.close")} onClick={() => dialog.current.close()}>×</button>
        <small>Vaniga Valagam / Demo</small>
        <h3>Follow a sale</h3>
        <p>Watch a stock check turn into a GST invoice. Select any stage to explore it.</p>
        <button className={s.primary} onClick={() => {
          dialog.current.close();
          restart();
        }}>Play walkthrough →</button>
        {open && <RequestDraft />}
      </dialog>
    </>
  );
}
