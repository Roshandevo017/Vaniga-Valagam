"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { PublicFrame } from "./PublicFrame";
import s from "./public.module.css";

const fields = [
  ["name", "text", "name", 120],
  ["email", "email", "email", 254],
  ["phone", "tel", "tel", 30],
  ["subject", "text", "off", 160],
  ["message", "textarea", "off", 3000],
];

export function ContactForm() {
  const { t, mounted } = useTranslation();
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("");
  const output = useRef(null);
  const label = key => t("landing.public." + key);
  const text = draft ? fields.map(([key]) => label(key) + " — " + draft[key]).join("\n\n") : "";

  function preview(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const invalid = {};
    for (const [key] of fields) {
      if (!data[key].trim()) invalid[key] = "requiredField";
      else if (key === "email" && !form.elements.namedItem(key).validity.valid) invalid[key] = "invalidEmail";
      else if (key === "phone" && !/^\+?\d{7,15}$/.test(data.phone.replace(/[\s().-]/g, ""))) invalid[key] = "invalidPhone";
    }
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      form.elements.namedItem(first).focus();
      return;
    }
    setDraft(data);
    setStatus("");
    requestAnimationFrame(() => output.current?.focus());
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      output.current?.select();
      setStatus("manual");
    }
  }

  return (
    <PublicFrame>
      <div className={s.wide}>
        <div>
          <h1>{label("contact")}</h1>
          <p className={s.subtitle} id="delivery-note">{label("notice")}</p>
        </div>
        <form className={s.panel} method="dialog" noValidate onSubmit={preview} aria-describedby="delivery-note">
          <div className={s.fields}>
            {fields.map(([key, type, autoComplete, maxLength]) => {
              const Field = type === "textarea" ? "textarea" : "input";
              return (
                <div key={key}>
                  <label htmlFor={key}>{label(key)}</label>
                  <Field id={key} name={key} type={Field === "input" ? type : undefined}
                    rows={Field === "textarea" ? 5 : undefined} required maxLength={maxLength}
                    autoComplete={autoComplete} aria-invalid={!!errors[key]}
                    aria-describedby={errors[key] ? key + "-error" : undefined}
                    onChange={() => {
                      setDraft(null);
                      setStatus("");
                      if (errors[key]) setErrors(prev => ({ ...prev, [key]: null }));
                    }} />
                  {errors[key] && <p id={key + "-error"} role="alert" className="text-sm text-danger">{t("validation." + errors[key])}</p>}
                </div>
              );
            })}
          </div>
          <Button type="submit" disabled={!mounted} size="lg">{label("draft")}</Button>
          {draft && <div className="mt-5 space-y-3">
            <textarea ref={output} rows={8} readOnly aria-label={label("draft")} value={text} />
            <Button variant="outline" onClick={copy}>{label("copy")}</Button>
            <p role="status">{status && label(status)}</p>
          </div>}
        </form>
      </div>
    </PublicFrame>
  );
}
