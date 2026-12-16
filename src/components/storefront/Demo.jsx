"use client";

import { useId, useRef, useState } from "react";
import { COUNTRY_CODES, DEFAULT_COUNTRY, findCountryByCode } from "@/lib/phone";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { Button } from "@/components/ui/Button";
import { Play, X, Sparkles } from "lucide-react";

const fields = [
  ["name", "operations.fullName", "text", "name"],
  ["business", "landing.access.business", "text", "organization"],
  ["email", "landing.public.email", "email", "email"],
  ["phone", "operations.phoneNumber", "tel", "tel-national"],
];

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
    if (
      email &&
      (!form.elements.email.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    ) {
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
    setDraft(
      [
        "Demo request for " + data.get("business").trim(),
        data.get("name").trim(),
        email,
        "+" + country.dialCode + phone,
        data.get("message").trim(),
      ]
        .filter(Boolean)
        .join("\n")
    );
  }

  return (
    <details className="mt-6 rounded-xl border border-border bg-porcelain p-4">
      <summary className="cursor-pointer text-sm font-semibold text-ink">
        Prepare a request locally
      </summary>
      <p className="mt-2 text-xs text-ink-muted">
        Booking is unavailable. You can preview your details here. Nothing is sent or saved.
      </p>
      <form
        method="dialog"
        noValidate
        onSubmit={preview}
        onChange={() => setDraft("")}
        className="mt-4 grid gap-3"
      >
        {fields.map(([key, label, type, autoComplete]) => (
          <div key={key}>
            <label htmlFor={prefix + key} className="mb-1 block text-xs font-semibold text-ink">
              {ui(label)}
            </label>
            <div className="flex gap-2">
              {key === "phone" && (
                <select
                  name="country"
                  aria-label={ui("common.countryCode")}
                  defaultValue={DEFAULT_COUNTRY}
                  className="px-2.5 py-2 text-xs"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} +{c.dialCode}
                    </option>
                  ))}
                </select>
              )}
              <input
                id={prefix + key}
                name={key}
                type={type}
                autoComplete={autoComplete}
                required
                maxLength={type === "email" ? 254 : 120}
                aria-invalid={!!errors[key]}
                aria-describedby={errors[key] ? prefix + "error-" + key : undefined}
                className="flex-1 px-3 py-2 text-sm"
              />
            </div>
            {errors[key] && (
              <em id={prefix + "error-" + key} role="alert" className="mt-1 block text-xs not-italic text-danger">
                {errors[key]}
              </em>
            )}
          </div>
        ))}
        <label className="grid gap-1 text-xs font-semibold text-ink">
          What would you like to see? (optional)
          <textarea name="message" maxLength={500} rows={3} className="px-3 py-2 text-sm font-normal" />
        </label>
        <Button type="submit" variant="forest" size="sm">
          Preview request
        </Button>
        {draft && (
          <output className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-3 font-mono text-xs text-ink">
            Unsent draft{"\n"}
            {draft}
          </output>
        )}
      </form>
    </details>
  );
}

export function Demo({ variant = "outline", size = "lg", onPlayWalkthrough }) {
  const { t } = useTranslation();
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <Play className="size-4" aria-hidden="true" />
        {t("landing.public.demo")}
      </Button>

      <dialog
        ref={dialog}
        aria-label="Sales demo"
        onClose={() => setOpen(false)}
        className="m-auto w-[min(92vw,520px)] max-h-[90dvh] overflow-y-auto rounded-[20px] border border-border bg-surface p-6 text-left text-ink shadow-prompt backdrop:bg-[#0C2922]/55 backdrop:backdrop-blur-xs sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
            <Sparkles className="size-3" aria-hidden="true" />
            Vaniga Valagam · Interactive Walkthrough
          </span>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => dialog.current?.close()}
            className="grid size-8 place-items-center rounded-lg text-ink-muted transition hover:bg-surface-muted hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <h3 className="font-display mt-4 text-2xl font-bold tracking-tight text-ink">Follow a live sale</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Watch a branch stock check flow into POS billing, CRM loyalty matching, and 1:1 GST invoice generation.
        </p>

        <div className="mt-5">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => {
              dialog.current?.close();
              if (onPlayWalkthrough) {
                onPlayWalkthrough();
              } else {
                document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
              }
            }}
          >
            Play walkthrough →
          </Button>
        </div>

        {open && <RequestDraft />}
      </dialog>
    </>
  );
}
