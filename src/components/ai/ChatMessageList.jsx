"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, Bot, RotateCcw, Sparkles, User } from "lucide-react";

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
        return (
          <div
            key={msg.id || `${msg.role}-${idx}`}
            className={`flex items-start gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}
          >
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full ${
                isUser
                  ? "bg-primary text-on-primary"
                  : "border border-border bg-surface text-primary"
              }`}
              aria-hidden="true"
            >
              {isUser ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
            </span>
            <div
              className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words shadow-sm ${
                isUser
                  ? "bg-primary text-on-primary rounded-tr-sm"
                  : "border border-border bg-surface text-ink rounded-tl-sm"
              }`}
            >
              {String(msg.content ?? "")}
            </div>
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
