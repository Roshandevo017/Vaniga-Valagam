"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  History,
  MessageSquarePlus,
  Minus,
  ShieldCheck,
  X,
} from "lucide-react";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { ChatMessageList } from "./ChatMessageList";
import { ChatInputBar } from "./ChatInputBar";
import { ChatHistoryPanel } from "./ChatHistoryPanel";

const HIDDEN_PATH_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/customer/login",
  "/customer/register",
  "/customer/forgot-password",
  "/dataconnect-check",
];

function resolveUiRouteContext(pathname) {
  const path = String(pathname || "/");
  if (HIDDEN_PATH_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return null;
  }
  if (path === "/admin" || path.startsWith("/admin/")) {
    return { context: "SUPER_ADMIN", storefrontSlug: null, scopeKey: "SUPER_ADMIN" };
  }
  if (path === "/dashboard" || path.startsWith("/dashboard/")) {
    return { context: "BUSINESS", storefrontSlug: null, scopeKey: "BUSINESS" };
  }
  const shopMatch = path.match(/^\/shop\/([^/]+)/);
  if (shopMatch) {
    const slug = decodeURIComponent(shopMatch[1]);
    return { context: "CUSTOMER", storefrontSlug: slug, scopeKey: `CUSTOMER:${slug}` };
  }
  if (path === "/storefront-host") {
    return { context: "CUSTOMER", storefrontSlug: null, scopeKey: "CUSTOMER:HOST" };
  }
  return null;
}

function getAssistantCopy(context, isTamil) {
  if (context === "SUPER_ADMIN") {
    return {
      title: isTamil ? "சூப்பர் அட்மின் AI" : "Super Admin AI",
      greeting: isTamil ? "வணக்கம்! பிளாட்ஃபார்ம் உதவியாளர்" : "Platform Operations Assistant",
      subtitle: isTamil
        ? "வணிகங்கள், சந்தா வருவாய், AI பயன்பாடு மற்றும் கணினி நிலை பற்றி கேளுங்கள்."
        : "Ask about active businesses, subscription revenue, AI usage, messaging status, and platform health.",
      suggestions: isTamil
        ? [
            "பிளாட்ஃபார்ம் சுருக்கத்தைக் காட்டு",
            "எத்தனை வணிகங்கள் செயல்பாட்டில் உள்ளன?",
            "AI பயன்பாட்டைக் காட்டு",
            "சந்தா வருவாய் நிலை என்ன?",
          ]
        : [
            "Show platform overview.",
            "How many businesses are active?",
            "Show AI usage.",
            "Show subscription performance.",
          ],
    };
  }
  if (context === "BUSINESS") {
    return {
      title: isTamil ? "வணிக AI உதவியாளர்" : "Business AI Assistant",
      greeting: isTamil ? "வணக்கம்! உங்கள் வணிக உதவியாளர்" : "Your Business Copilot",
      subtitle: isTamil
        ? "விற்பனை, இருப்பு, கடன் கணக்கு (Khata), பிக்அப், கணக்கியல் மற்றும் B2B பற்றி கேளுங்கள்."
        : "Ask about today's sales, low-stock items, pending pickups, Khata, loyalty, accounting, or B2B summaries.",
      suggestions: isTamil
        ? [
            "இன்றைய விற்பனை எவ்வளவு?",
            "குறைந்த இருப்பு உள்ள பொருட்கள் எவை?",
            "நிலுவையில் உள்ள பிக்அப்கள்?",
            "இந்த மாத செயல்திறனைச் சுருக்குக",
          ]
        : [
            "What are today's sales?",
            "Which products are low in stock?",
            "Show pending pickups.",
            "Summarize this month's performance.",
          ],
    };
  }
  return {
    title: isTamil ? "கடை AI உதவியாளர்" : "Store Assistant",
    greeting: isTamil ? "வணக்கம்! எவ்வாறு உதவலாம்?" : "How can I help you shop?",
    subtitle: isTamil
      ? "பொருட்கள், விலை, கிளை இருப்பு மற்றும் நேரில் பிக்அப் விவரங்களைக் கேளுங்கள். (ஹோம் டெலிவரி இல்லை)"
      : "Ask about products, prices, branch stock, store hours, and in-store pickup. (No home delivery)",
    suggestions: isTamil
      ? [
          "கடையின் முகவரி மற்றும் நேரம் என்ன?",
          "பிக்அப் கொள்கை என்ன?",
          "கிடைக்கும் பொருட்களைக் காட்டு",
          "உதவி & தொடர்பு விவரங்கள்",
        ]
      : [
          "Show store location and hours.",
          "What is the pickup policy?",
          "Browse available products.",
          "Help & Support",
        ],
  };
}

function formatHttpError(status, fallback, isTamil) {
  if (status === 401) {
    return isTamil
      ? "தொடர தயவுசெய்து உள்நுழையவும்."
      : "Please sign in to access this assistant.";
  }
  if (status === 403) {
    return isTamil
      ? "இந்தத் தகவலைப் பார்க்க உங்களுக்கு அனுமதி இல்லை."
      : "You do not have permission to access this data.";
  }
  if (status === 429) {
    return isTamil
      ? "சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்."
      : "Assistant is busy right now. Please wait a moment and try again.";
  }
  if (status >= 500) {
    return isTamil
      ? "தற்போது பதில் அளிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
      : "Unable to respond right now. Please try again.";
  }
  return fallback || (isTamil ? "பதில் பெற முடியவில்லை." : "Unable to get a response.");
}

/**
 * Centralized floating AI chatbot mounted exactly once in the root layout.
 * Reuses /api/v1/ai/chat (GET, POST, DELETE). Never stores API keys or spoofs roles.
 */
export function FloatingAiChatbot() {
  const pathname = usePathname();
  const { language } = useTranslation();
  const isTamil = language === "ta";

  const routeCtx = useMemo(() => resolveUiRouteContext(pathname), [pathname]);
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [lastFailedPrompt, setLastFailedPrompt] = useState("");

  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Reset conversation state only when switching between fundamentally different role/store scopes
  useEffect(() => {
    setMessages([]);
    setConversationId(null);
    setError("");
    setLastFailedPrompt("");
    setShowHistory(false);
    setHistoryList([]);
  }, [routeCtx?.scopeKey]);

  // Close drawer with Escape key
  useEffect(() => {
    if (!open || minimized) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, minimized]);

  const loadHistory = useCallback(async () => {
    if (!routeCtx) return;
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({ context: routeCtx.context, limit: "20" });
      if (routeCtx.storefrontSlug) {
        params.set("storefrontSlug", routeCtx.storefrontSlug);
      }
      const res = await fetch(`/api/v1/ai/chat?${params.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setHistoryList(json.data?.conversations || []);
      } else if (res.status === 401) {
        setHistoryList([]);
      }
    } catch {
      setHistoryList([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [routeCtx]);

  const handleToggleHistory = () => {
    const next = !showHistory;
    setShowHistory(next);
    if (next) {
      loadHistory();
    }
  };

  const handleLoadConversation = async (id) => {
    if (!routeCtx || !id) return;
    setError("");
    setShowHistory(false);
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({
        conversationId: id,
        context: routeCtx.context,
      });
      if (routeCtx.storefrontSlug) {
        params.set("storefrontSlug", routeCtx.storefrontSlug);
      }
      const res = await fetch(`/api/v1/ai/chat?${params.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(formatHttpError(res.status, json?.error?.message, isTamil));
        return;
      }
      setConversationId(json.data.conversation.id);
      setMessages(json.data.messages || []);
    } catch {
      setError(isTamil ? "இணையப் பிழை. மீண்டும் முயற்சிக்கவும்." : "Network error. Please try again.");
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDeleteConversation = async (id) => {
    if (!routeCtx || !id) return;
    try {
      const params = new URLSearchParams({
        conversationId: id,
        context: routeCtx.context,
      });
      if (routeCtx.storefrontSlug) {
        params.set("storefrontSlug", routeCtx.storefrontSlug);
      }
      const res = await fetch(`/api/v1/ai/chat?${params.toString()}`, { method: "DELETE" });
      if (res.ok) {
        setHistoryList((prev) => prev.filter((c) => c.id !== id));
        if (conversationId === id) {
          setConversationId(null);
          setMessages([]);
        }
      }
    } catch {
      // ignore transient errors
    }
  };

  const handleNewChat = () => {
    setConversationId(null);
    setMessages([]);
    setError("");
    setLastFailedPrompt("");
    setShowHistory(false);
  };

  const sendMessage = useCallback(
    async (rawText) => {
      if (!routeCtx) return;
      const text = String(rawText ?? input).trim();
      if (!text || sending) return;

      setError("");
      setLastFailedPrompt("");
      setInput("");
      setShowHistory(false);

      const tempUserMsg = {
        id: `temp-user-${Date.now()}`,
        role: "user",
        content: text,
      };
      setMessages((prev) => [...prev, tempUserMsg]);
      setSending(true);

      const tempAiId = `ai-${Date.now()}`;
      try {
        const payload = {
          message: text,
          context: routeCtx.context,
          stream: true,
          ...(routeCtx.storefrontSlug ? { storefrontSlug: routeCtx.storefrontSlug } : {}),
          ...(conversationId ? { conversationId } : {}),
        };
        const res = await fetch("/api/v1/ai/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify(payload),
        });

        const contentType = res.headers.get("content-type") || "";
        if (!res.ok) {
          const json = await res.json().catch(() => null);
          setLastFailedPrompt(text);
          setError(formatHttpError(res.status, json?.error?.message, isTamil));
          return;
        }

        if (contentType.includes("text/event-stream") && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let accumulated = "";
          let msgInserted = false;
          let metaExtras = {};

          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const events = buffer.split("\n\n");
              buffer = events.pop() || "";

              for (const rawEvent of events) {
                const line = rawEvent
                  .split("\n")
                  .find((l) => l.startsWith("data: "));
                if (!line) continue;
                let ev;
                try {
                  ev = JSON.parse(line.slice(6));
                } catch {
                  continue;
                }

                if (ev.type === "session" && ev.conversationId) {
                  setConversationId(ev.conversationId);
                } else if (ev.type === "meta") {
                  metaExtras = {
                    ...(ev.securityWarning ? { securityWarning: ev.securityWarning } : {}),
                    ...(ev.supportContacts ? { supportContacts: ev.supportContacts } : {}),
                  };
                } else if (ev.type === "chunk" && ev.text) {
                  accumulated += ev.text;
                  if (!msgInserted) {
                    msgInserted = true;
                    setMessages((prev) => [
                      ...prev,
                      { id: tempAiId, role: "model", content: accumulated, ...metaExtras },
                    ]);
                  } else {
                    setMessages((prev) =>
                      prev.map((m) => (m.id === tempAiId ? { ...m, content: accumulated } : m))
                    );
                  }
                } else if (ev.type === "done" && ev.conversationId) {
                  setConversationId(ev.conversationId);
                } else if (ev.type === "error") {
                  setLastFailedPrompt(text);
                  setError(formatHttpError(ev.httpStatus || 502, ev.error, isTamil));
                }
              }
            }
          } finally {
            reader.releaseLock();
          }
          return;
        }

        // Backwards-compatible JSON fallback
        const json = await res.json().catch(() => null);
        if (!json?.success) {
          setLastFailedPrompt(text);
          setError(formatHttpError(res.status, json?.error?.message, isTamil));
          return;
        }
        if (json.data?.conversationId) {
          setConversationId(json.data.conversationId);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: tempAiId,
            role: "model",
            content: String(json.data?.reply || ""),
            ...(json.data?.securityWarning ? { securityWarning: json.data.securityWarning } : {}),
            ...(json.data?.supportContacts ? { supportContacts: json.data.supportContacts } : {}),
          },
        ]);
      } catch {
        setLastFailedPrompt(text);
        setError(
          isTamil
            ? "இணையப் பிழை. மீண்டும் முயற்சிக்கவும்."
            : "Network error. Please check your connection and try again."
        );
      } finally {
        setSending(false);
      }
    },
    [routeCtx, input, sending, conversationId, isTamil]
  );

  const handleRetry = () => {
    if (lastFailedPrompt) {
      sendMessage(lastFailedPrompt);
    }
  };

  if (!routeCtx) return null;

  const copy = getAssistantCopy(routeCtx.context, isTamil);
  const canShowHistory = routeCtx.context !== "CUSTOMER" || Boolean(routeCtx.storefrontSlug);

  return (
    <div className="print:hidden">
      {/* Floating launcher positioned cleanly above BackToTop (bottom-5 right-5 z-40) */}
      {(!open || minimized) && (
        <motion.button
          type="button"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            setOpen(true);
            setMinimized(false);
          }}
          aria-label={isTamil ? "AI உதவியாளரைத் திற" : `Open ${copy.title}`}
          title={copy.title}
          className="fixed right-3 bottom-3 z-40 flex h-10 items-center gap-1.5 rounded-full bg-primary px-3 text-on-primary shadow-md transition-colors hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <Bot className="size-5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline text-xs font-semibold">
            {isTamil ? "AI உதவி" : "AI Help"}
          </span>
        </motion.button>
      )}

      <AnimatePresence>
        {open && !minimized && (
          <motion.section
            role="dialog"
            aria-label={copy.title}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-surface shadow-2xl sm:inset-auto sm:right-5 sm:bottom-[4.5rem] sm:h-[600px] sm:max-h-[calc(100vh-6.5rem)] sm:w-[400px] sm:rounded-2xl sm:border sm:border-border"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-2 border-b border-border bg-primary px-4 py-3 text-on-primary">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15">
                  <Bot className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold leading-tight">
                    {copy.title}
                  </div>
                  <div className="text-[10px] opacity-85">
                    {isTamil ? "வாணிக வளாகம் • பாதுகாப்பான AI" : "Vaniga Valagam • Read-only AI"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowPrivacy((v) => !v)}
                  aria-label={isTamil ? "பாதுகாப்பு மற்றும் தனியுரிமை" : "Security & Privacy"}
                  title={isTamil ? "பாதுகாப்பு & தனியுரிமை" : "Security & Privacy"}
                  className={`grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/15 ${
                    showPrivacy ? "bg-white/20" : ""
                  }`}
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </button>
                {canShowHistory && (
                  <button
                    type="button"
                    onClick={handleToggleHistory}
                    aria-label={isTamil ? "உரையாடல் வரலாறு" : "Conversation history"}
                    title={isTamil ? "வரலாறு" : "History"}
                    className={`grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/15 ${
                      showHistory ? "bg-white/20" : ""
                    }`}
                  >
                    <History className="size-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNewChat}
                  aria-label={isTamil ? "புதிய உரையாடல்" : "New conversation"}
                  title={isTamil ? "புதிய உரையாடல்" : "New chat"}
                  className="grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/15"
                >
                  <MessageSquarePlus className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  aria-label={isTamil ? "சிறிதாக்கு" : "Minimize"}
                  title={isTamil ? "சிறிதாக்கு" : "Minimize"}
                  className="hidden sm:grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/15"
                >
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setMinimized(false);
                  }}
                  aria-label={isTamil ? "மூடு" : "Close"}
                  title={isTamil ? "மூடு" : "Close"}
                  className="grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/15"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Security & Privacy Notice */}
            {showPrivacy && (
              <div className="border-b border-border bg-primary/5 px-4 py-2.5 text-[11px] leading-relaxed text-ink">
                <div className="flex items-start justify-between gap-2">
                  <span>
                    {isTamil
                      ? "இந்த உதவியாளர் உங்கள் அனுமதிக்கப்பட்ட தகவல்களுக்கு மட்டுமே பதிலளிக்கும். கடவுச்சொல், OTP அல்லது தனிப்பட்ட கட்டண விவரங்களை ஒருபோதும் பகிர வேண்டாம்."
                      : "This assistant only answers using authorized information. Never share passwords, OTPs, API keys, or private payment details in chat."}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPrivacy(false)}
                    aria-label="Dismiss privacy notice"
                    className="shrink-0 text-ink-muted hover:text-ink"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Body */}
            {showHistory ? (
              <ChatHistoryPanel
                conversations={historyList}
                activeConversationId={conversationId}
                loading={historyLoading}
                onSelect={handleLoadConversation}
                onNewChat={handleNewChat}
                onDelete={handleDeleteConversation}
                onClose={() => setShowHistory(false)}
                isTamil={isTamil}
              />
            ) : (
              <>
                <ChatMessageList
                  messages={messages}
                  greeting={copy.greeting}
                  subtitle={copy.subtitle}
                  suggestions={copy.suggestions}
                  onSelectSuggestion={(q) => sendMessage(q)}
                  sending={sending}
                  error={error}
                  onRetry={lastFailedPrompt ? handleRetry : undefined}
                  isTamil={isTamil}
                />
                <ChatInputBar
                  value={input}
                  onChange={setInput}
                  onSend={() => sendMessage(input)}
                  sending={sending}
                  isTamil={isTamil}
                />
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
