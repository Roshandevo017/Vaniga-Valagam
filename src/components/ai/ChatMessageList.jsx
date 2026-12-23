"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, Bot, Globe, Mail, MessageCircle, Phone, RotateCcw, ShieldAlert, Sparkles, User } from "lucide-react";

function buildWhatsappHref(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? `https://wa.me/${digits}` : null;
}

function SupportContactCard({ info, label, isTamil }) {
  if (!info) return null;
  const waHref = info.whatsapp ? buildWhatsappHref(info.whatsapp) : null;
  const hasAny = Boolean(info.phone || info.email || waHref || info.website);

  return (
    <div className="rounded-xl border border-border bg-surface p-3 text-xs space-y-2 shadow-sm">
      <div className="font-semibold text-ink">{label}</div>
      {info.name && <div className="text-[11px] font-medium text-ink-muted">{info.name}</div>}
      {info.address && <div className="text-[11px] text-ink-muted">{info.address}</div>}
      {info.hours && <div className="text-[11px] text-ink-muted">{info.hours}</div>}
      {hasAny ? (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {info.phone && (
            <a
              href={`tel:${info.phone.replace(/[^\d+]/g, "")}`}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-porcelain px-2.5 py-1 text-[11px] font-medium text-ink hover:border-primary hover:text-primary"
            >
              <Phone className="size-3" aria-hidden="true" />
              {info.phone}
            </a>
          )}
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-porcelain px-2.5 py-1 text-[11px] font-medium text-ink hover:border-primary hover:text-primary"
            >
              <MessageCircle className="size-3" aria-hidden="true" />
              WhatsApp
            </a>
          )}
          {info.email && (
            <a
              href={`mailto:${info.email}`}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-porcelain px-2.5 py-1 text-[11px] font-medium text-ink hover:border-primary hover:text-primary"
            >
              <Mail className="size-3" aria-hidden="true" />
              {info.email}
            </a>
          )}
          {info.website && (
            <a
              href={info.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-porcelain px-2.5 py-1 text-[11px] font-medium text-ink hover:border-primary hover:text-primary"
            >
              <Globe className="size-3" aria-hidden="true" />
              {isTamil ? "இணையதளம்" : "Website"}
            </a>
          )}
        </div>
      ) : (
        <div className="text-[11px] text-ink-muted">
          {info.type === "PLATFORM"
            ? "Vaniga Valagam platform support contact information is currently unavailable."
            : isTamil
            ? "பொதுத் தொடர்பு விவரங்கள் இன்னும் அமைக்கப்படவில்லை."
            : "Public support contacts have not been configured yet."}
        </div>
      )}
    </div>
  );
}

/**
 * Renders chat messages strictly as safe plain text (no arbitrary HTML / XSS).
 * Includes role-specific welcome state, quick prompts, typing indicator, and retryable error banner.
 */
export function ChatMessageList({
  messages = [],
  greeting = "",
  subtitle = "",
  suggestions = [],
  onSelectSuggestion,
  sending = false,
  error = "",
  onRetry,
  isTamil = false,
}) {
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending, error]);

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-porcelain/60 dark:bg-background/60"
      role="log"
      aria-live="polite"
    >
      {messages.length === 0 && !sending && (
        <div className="space-y-4 pt-2">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span className="grid size-7 place-items-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              {greeting}
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">{subtitle}</p>
          </div>

          {suggestions.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted px-1">
                {isTamil ? "பரிந்துரைக்கப்பட்ட கேள்விகள்" : "Suggested questions"}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSelectSuggestion?.(prompt)}
                    className="rounded-full border border-border bg-surface px-3 py-1.5 text-left text-xs text-ink transition-colors hover:border-primary hover:text-primary"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {messages.map((msg, idx) => {
        const isUser = msg.role === "user";
        const isWarning = Boolean(msg.securityWarning);
        return (
          <div key={msg.id || `${msg.role}-${idx}`} className="space-y-2">
            <div
              className={`flex items-start gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}
            >
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full ${
                  isUser
                    ? "bg-primary text-on-primary"
                    : isWarning
                    ? "border border-amber-400/60 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                    : "border border-border bg-surface text-primary"
                }`}
                aria-hidden="true"
              >
                {isUser ? (
                  <User className="size-3.5" />
                ) : isWarning ? (
                  <ShieldAlert className="size-3.5" />
                ) : (
                  <Bot className="size-3.5" />
                )}
              </span>
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words shadow-sm ${
                  isUser
                    ? "bg-primary text-on-primary rounded-tr-sm"
                    : isWarning
                    ? "border border-amber-400/60 bg-amber-50/90 text-amber-950 rounded-tl-sm dark:bg-amber-950/40 dark:text-amber-100"
                    : "border border-border bg-surface text-ink rounded-tl-sm"
                }`}
              >
                {String(msg.content ?? "")}
              </div>
            </div>

            {!isUser && msg.supportContacts && (
              <div className="pl-9 space-y-2 max-w-[92%]">
                {msg.supportContacts.business && (
                  <SupportContactCard
                    info={msg.supportContacts.business}
                    label={isTamil ? "கடை உதவி தொடர்பு" : "Business Support"}
                    isTamil={isTamil}
                  />
                )}
                {msg.supportContacts.platform && (
                  <SupportContactCard
                    info={msg.supportContacts.platform}
                    label={isTamil ? "வாணிக வளாகம் பிளாட்ஃபார்ம் உதவி" : "Vaniga Valagam Platform Support"}
                    isTamil={isTamil}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}

      {sending && (
        <div className="flex items-start gap-2" aria-label={isTamil ? "பதில் தயாராகிறது" : "Assistant is typing"}>
          <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-surface text-primary">
            <Bot className="size-3.5" aria-hidden="true" />
          </span>
          <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border bg-surface px-3.5 py-3 shadow-sm">
            <span className="size-1.5 animate-bounce rounded-full bg-primary/70 [animation-delay:-0.2s]" />
            <span className="size-1.5 animate-bounce rounded-full bg-primary/70 [animation-delay:-0.1s]" />
            <span className="size-1.5 animate-bounce rounded-full bg-primary/70" />
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2.5 text-xs text-danger space-y-2"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-lg border border-danger/40 bg-surface px-2.5 py-1 font-semibold text-danger hover:bg-danger/10"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              {isTamil ? "மீண்டும் முயற்சி" : "Retry"}
            </button>
          )}
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}
