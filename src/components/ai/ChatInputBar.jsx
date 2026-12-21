"use client";

import { Loader2, Send } from "lucide-react";

const MAX_MESSAGE_LENGTH = 800;

/**
 * Keyboard-friendly chat input bar.
 * - Enter sends message.
 * - Shift + Enter inserts a newline.
 * - Send button disabled when empty or sending.
 */
export function ChatInputBar({
  value,
  onChange,
  onSend,
  disabled = false,
  sending = false,
  isTamil = false,
}) {
  const trimmed = String(value || "").trim();
  const canSend = trimmed.length > 0 && !disabled && !sending;
  const remaining = MAX_MESSAGE_LENGTH - String(value || "").length;

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend?.();
      }
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSend?.();
      }}
      className="border-t border-border bg-surface px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-end gap-2">
        <textarea
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || sending}
          placeholder={
            isTamil
              ? "தமிழ் அல்லது ஆங்கிலத்தில் கேளுங்கள்..."
              : "Ask in English or Tamil..."
          }
          aria-label={isTamil ? "செய்தி தட்டச்சு செய்க" : "Type your message"}
          className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-border bg-porcelain px-3 py-2 text-[13px] leading-snug text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label={isTamil ? "அனுப்பு" : "Send message"}
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {sending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
      <div className="mt-1 flex items-center justify-between px-0.5 text-[10px] text-ink-muted">
        <span>
          {isTamil ? "Enter: அனுப்பு • Shift+Enter: புதிய வரி" : "Enter to send • Shift+Enter for new line"}
        </span>
        {remaining < 150 && (
          <span className={remaining < 40 ? "text-danger font-medium" : ""}>
            {remaining}
          </span>
        )}
      </div>
    </form>
  );
}
