"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { PublicFrame } from "./PublicFrame";
import { EASE } from "@/lib/motion/tokens";
import { Copy, Check, Mail, MessageSquareText, ShieldCheck } from "lucide-react";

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
  const label = (key) => t("landing.public." + key);
  const text = draft
    ? fields.map(([key]) => label(key) + " — " + draft[key]).join("\n\n")
    : "";

  function preview(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const invalid = {};
    for (const [key] of fields) {
      if (!data[key].trim()) invalid[key] = "requiredField";
      else if (key === "email" && !form.elements.namedItem(key).validity.valid)
        invalid[key] = "invalidEmail";
      else if (
        key === "phone" &&
        !/^\+?\d{7,15}$/.test(data.phone.replace(/[\s().-]/g, ""))
      )
        invalid[key] = "invalidPhone";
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
      <div className="grid w-full items-start gap-10 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE.entrance }}
          className="space-y-5 lg:col-span-5"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            <Mail className="size-3.5" aria-hidden="true" />
            Enterprise Support & Sales
          </span>
          <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
            {label("contact")}
          </h1>
          <p className="text-base leading-relaxed text-ink-muted" id="delivery-note">
            {label("notice")}
          </p>

          <div className="space-y-3 rounded-[20px] border border-[#124C3C] bg-[#0C2922] p-6 text-[#FAF9F6] shadow-elevated">
            <div className="flex items-start gap-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#236B50] text-[#CBE88B]">
                <MessageSquareText className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-[#FAF9F6]">
                  Draft & Share Locally
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#A7BDAA]">
                  Validate your message details and generate a structured inquiry ready to copy.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-white/10 pt-3 text-xs text-[#CBE88B]">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              <span>Zero external tracking or form data transmission</span>
            </div>
          </div>
        </motion.div>

        <motion.form
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: EASE.entrance }}
          className="rounded-[24px] border border-border bg-surface p-6 shadow-elevated sm:p-8 lg:col-span-7"
          method="dialog"
          noValidate
          onSubmit={preview}
          aria-describedby="delivery-note"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(([key, type, autoComplete, maxLength]) => {
              const Field = type === "textarea" ? "textarea" : "input";
              const isFull = key === "subject" || key === "message";
              return (
                <div key={key} className={isFull ? "sm:col-span-2" : ""}>
                  <label htmlFor={key} className="mb-1.5 block text-xs font-semibold text-ink">
                    {label(key)}
                  </label>
                  <Field
                    id={key}
                    name={key}
                    type={Field === "input" ? type : undefined}
                    rows={Field === "textarea" ? 5 : undefined}
                    required
                    maxLength={maxLength}
                    autoComplete={autoComplete}
                    aria-invalid={!!errors[key]}
                    aria-describedby={errors[key] ? key + "-error" : undefined}
                    className="min-h-11 w-full px-3.5 py-2.5 text-sm"
                    onChange={() => {
                      setDraft(null);
                      setStatus("");
                      if (errors[key]) setErrors((prev) => ({ ...prev, [key]: null }));
                    }}
                  />
                  {errors[key] && (
                    <p id={key + "-error"} role="alert" className="mt-1.5 text-xs font-medium text-danger">
                      {t("validation." + errors[key])}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!mounted} size="lg">
              {label("draft")}
            </Button>
          </div>

          {draft && (
            <div className="mt-6 space-y-3 border-t border-border pt-6">
              <textarea
                ref={output}
                rows={7}
                readOnly
                aria-label={label("draft")}
                value={text}
                className="w-full bg-porcelain px-3.5 py-2.5 font-mono text-xs"
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="outline" onClick={copy}>
                  {status === "copied" ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
                  {label("copy")}
                </Button>
                <p role="status" className="text-xs font-semibold text-success">
                  {status && label(status)}
                </p>
              </div>
            </div>
          )}
        </motion.form>
      </div>
    </PublicFrame>
  );
}
