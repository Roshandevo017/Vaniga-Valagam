import { apiError, apiSuccess, getCustomerServerSession, getServerSession } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, isTrustedProxyEnabled, rateLimitExceededResponse } from "@/lib/auth/rateLimit";
import { isValidUuid } from "@/lib/branch/service";
import {
  ASSISTANT_TYPES,
  resolveAuthorizedAssistantContext,
  runAssistantChat,
  streamAssistantChat,
} from "@/lib/ai/assistant";
import {
  appendMessage,
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
} from "@/lib/ai/conversations";
import { sanitizeUserMessage } from "@/lib/ai/redact";

/**
 * Lightweight same-origin check to prevent cross-site state-changing requests.
 */
function isSameOriginRequest(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser / same-origin fetch without Origin header
  try {
    const originHost = new URL(origin).host;
    const reqHost = isTrustedProxyEnabled()
      ? request.headers.get("x-forwarded-host") || request.headers.get("host")
      : request.headers.get("host");
    return Boolean(reqHost) && originHost === reqHost;
  } catch {
    return false;
  }
}

/**
 * Derives trusted storefront slug strictly from server-resolved headers or explicit route hint.
 * Never trusts role, ownerId, businessId, or customerId from request body.
 */
function resolveStorefrontSlug(request, searchParams = null) {
  const headerSlug = request.headers.get("x-store-business-slug");
  if (headerSlug && headerSlug.trim()) return headerSlug.trim();
  if (searchParams) {
    const qsSlug = searchParams.get("storefrontSlug");
    if (qsSlug && qsSlug.trim()) return qsSlug.trim();
  }
  return null;
}

function resolveRequestedContext(request, searchParams = null, bodyContext = null) {
  const raw =
    (searchParams && searchParams.get("context")) ||
    bodyContext ||
    null;
  if (!raw) return null;
  const upper = String(raw).toUpperCase();
  return Object.values(ASSISTANT_TYPES).includes(upper) ? upper : null;
}

async function resolveSessionBundle(request, searchParams = null, bodyContext = null, bodySlug = null) {
  const requestedContext = resolveRequestedContext(request, searchParams, bodyContext);
  const storefrontSlug = resolveStorefrontSlug(request, searchParams) || (typeof bodySlug === "string" ? bodySlug.trim() : null);

  // Load both independent HTTP-only cookies without mixing them
  const [staffSession, customerSession] = await Promise.all([
    getServerSession().catch(() => ({ authenticated: false })),
    getCustomerServerSession().catch(() => ({ authenticated: false })),
  ]);

  const ctx = resolveAuthorizedAssistantContext({
    requestedContext,
    staffSession,
    customerSession,
    storefrontSlug,
  });

  return { ctx, staffSession, customerSession, storefrontSlug };
}

/**
 * GET /api/v1/ai/chat
 * Lists ONLY the authenticated user's own conversations, or retrieves one conversation if ?conversationId= is set.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId") || null;
  const limit = searchParams.get("limit") || 20;
  const offset = searchParams.get("offset") || 0;

  const { ctx } = await resolveSessionBundle(request, searchParams);
  if (!ctx.ok) {
    return apiError(ctx.code, ctx.message, ctx.status);
  }
  if (!ctx.actorId || !isValidUuid(ctx.actorId)) {
    return apiError("UNAUTHORIZED", "Sign in to view saved conversations.", 401);
  }

  try {
    if (conversationId) {
      const res = await getConversation({
        conversationId,
        ownerUserId: ctx.actorId,
        assistantType: ctx.assistantType,
        businessId: ctx.businessId,
        storefrontSlug: ctx.storefrontSlug || null,
      });
      if (!res.ok) return apiError(res.code, res.message, res.status);
      return apiSuccess(res);
    }

    const res = await listConversations({
      ownerUserId: ctx.actorId,
      assistantType: ctx.assistantType,
      businessId: ctx.businessId,
      storefrontSlug: ctx.storefrontSlug || null,
      limit,
      offset,
    });
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("GET /api/v1/ai/chat failed:", err?.message || "unknown error");
    return apiError("INTERNAL_ERROR", "Unable to load conversations.", 500);
  }
}

/**
 * POST /api/v1/ai/chat
 * Verifies session, determines assistant role server-side, loads bounded history,
 * calls runAssistantChat(), and persists user + assistant messages for authenticated users.
 * Never trusts client-provided role, ownerId, businessId, or customerId.
 */
export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return apiError("FORBIDDEN", "Cross-origin requests are not permitted.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const message = sanitizeUserMessage(body?.message);
  if (!message) {
    return apiError("EMPTY_MESSAGE", "Please enter a message.", 422);
  }

  const { searchParams } = new URL(request.url);
  const { ctx, staffSession, customerSession, storefrontSlug } = await resolveSessionBundle(
    request,
    searchParams,
    body?.context,
    body?.storefrontSlug
  );
  if (!ctx.ok) {
    return apiError(ctx.code, ctx.message, ctx.status);
  }

  // Additional per-business burst guard (per-user/IP rate limit also enforced in assistant.js)
  const ip = getClientIp(request);
  if (ctx.businessId) {
    const bizRl = checkRateLimit(`ai_chat_biz:${ctx.businessId}`, {
      maxRequests: 120,
      windowMs: 60_000,
    });
    if (!bizRl.allowed) {
      return rateLimitExceededResponse(
        bizRl.retryAfterSeconds,
        "Business AI chat rate limit exceeded. Please try again shortly."
      );
    }
  }

  const isAuthenticatedOwner = Boolean(ctx.actorId && isValidUuid(ctx.actorId));
  let conversationId = null;
  let conversationTitle = null;
  let boundedHistory = [];

  try {
    if (isAuthenticatedOwner) {
      if (body?.conversationId) {
        const existing = await getConversation({
          conversationId: body.conversationId,
          ownerUserId: ctx.actorId,
          assistantType: ctx.assistantType,
          businessId: ctx.businessId,
          storefrontSlug: ctx.storefrontSlug || null,
          messageLimit: 8,
        });
        if (!existing.ok) {
          return apiError(existing.code, existing.message, existing.status);
        }
        conversationId = existing.conversation.id;
        conversationTitle = existing.conversation.title;
        boundedHistory = existing.messages.map((m) => ({ role: m.role, text: m.content }));
      } else {
        const created = await createConversation({
          ownerUserId: ctx.actorId,
          assistantType: ctx.assistantType,
          businessId: ctx.businessId,
          storefrontSlug: ctx.storefrontSlug || null,
          title: message.slice(0, 80),
        });
        if (!created.ok) {
          return apiError(created.code, created.message, created.status);
        }
        conversationId = created.conversation.id;
        conversationTitle = created.conversation.title;
      }
    }

    const wantsStream =
      body?.stream === true ||
      String(request.headers.get("accept") || "").includes("text/event-stream");

    if (wantsStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const send = (payload) => {
            try {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
            } catch {
              // client closed stream
            }
          };

          let fullReply = "";
          let lastModel = null;
          let streamErrored = false;

          send({
            type: "session",
            conversationId,
            persisted: Boolean(isAuthenticatedOwner && conversationId),
            title: conversationTitle,
          });

          try {
            for await (const ev of streamAssistantChat({
              requestedContext: ctx.assistantType,
              staffSession,
              customerSession,
              storefrontSlug: ctx.storefrontSlug || storefrontSlug,
              message,
              history: boundedHistory,
              clientKey: ip,
            })) {
              if (ev.type === "meta") {
                lastModel = ev.model || lastModel;
                send(ev);
              } else if (ev.type === "chunk") {
                if (ev.text) fullReply += ev.text;
                if (ev.model) lastModel = ev.model;
                send(ev);
              } else if (ev.type === "done") {
                if (ev.model) lastModel = ev.model;
                send({ ...ev, conversationId });
              } else if (ev.type === "error") {
                streamErrored = true;
                send(ev);
              }
            }
          } catch (streamErr) {
            streamErrored = true;
            send({
              type: "error",
              code: "STREAM_ERROR",
              error: "Unable to complete response right now.",
            });
            console.error("POST /api/v1/ai/chat stream failed:", streamErr?.message || "unknown error");
          } finally {
            try {
              controller.close();
            } catch {
              // already closed
            }
          }

          // Persist completed user + assistant turns after stream finishes (non-blocking for TTFT)
          if (!streamErrored && isAuthenticatedOwner && conversationId && fullReply.trim()) {
            await Promise.all([
              appendMessage({
                conversationId,
                ownerUserId: ctx.actorId,
                assistantType: ctx.assistantType,
                businessId: ctx.businessId,
                storefrontSlug: ctx.storefrontSlug || null,
                role: "user",
                content: message,
              }),
              appendMessage({
                conversationId,
                ownerUserId: ctx.actorId,
                assistantType: ctx.assistantType,
                businessId: ctx.businessId,
                storefrontSlug: ctx.storefrontSlug || null,
                role: "model",
                content: fullReply,
                model: lastModel,
              }),
            ]).catch(() => null);
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const aiRes = await runAssistantChat({
      requestedContext: ctx.assistantType,
      staffSession,
      customerSession,
      storefrontSlug: ctx.storefrontSlug || storefrontSlug,
      message,
      history: boundedHistory,
      clientKey: ip,
    });

    if (!aiRes.ok) {
      if (aiRes.status === 429) {
        return rateLimitExceededResponse(aiRes.retryAfterSeconds || 30, aiRes.message);
      }
      return apiError(aiRes.code || "AI_ERROR", aiRes.message || "Unable to respond right now.", aiRes.status || 502);
    }

    // Persist user and assistant turns only for authenticated owners
    if (isAuthenticatedOwner && conversationId) {
      await appendMessage({
        conversationId,
        ownerUserId: ctx.actorId,
        assistantType: ctx.assistantType,
        businessId: ctx.businessId,
        storefrontSlug: ctx.storefrontSlug || null,
        role: "user",
        content: message,
      });
      await appendMessage({
        conversationId,
        ownerUserId: ctx.actorId,
        assistantType: ctx.assistantType,
        businessId: ctx.businessId,
        storefrontSlug: ctx.storefrontSlug || null,
        role: "model",
        content: aiRes.reply,
        model: aiRes.model,
      });
    }

    return apiSuccess({
      conversationId,
      persisted: Boolean(isAuthenticatedOwner && conversationId),
      title: conversationTitle,
      assistantType: aiRes.assistantType,
      reply: aiRes.reply,
      model: aiRes.model,
      toolsUsed: aiRes.toolsUsed,
      usageMetadata: aiRes.usageMetadata,
      latencyMs: aiRes.latencyMs,
      ...(aiRes.securityWarning ? { securityWarning: aiRes.securityWarning } : {}),
      ...(aiRes.supportContacts ? { supportContacts: aiRes.supportContacts } : {}),
    });
  } catch (err) {
    console.error("POST /api/v1/ai/chat failed:", err?.message || "unknown error");
    return apiError("INTERNAL_ERROR", "Unable to process chat message.", 500);
  }
}

/**
 * DELETE /api/v1/ai/chat?conversationId=<uuid>
 * Soft-deletes a conversation strictly after ownership verification.
 */
export async function DELETE(request) {
  if (!isSameOriginRequest(request)) {
    return apiError("FORBIDDEN", "Cross-origin requests are not permitted.", 403);
  }

  const { searchParams } = new URL(request.url);
  let conversationId = searchParams.get("conversationId") || null;
  if (!conversationId) {
    try {
      const body = await request.json();
      conversationId = body?.conversationId || null;
    } catch {
      // ignore empty body
    }
  }

  const { ctx } = await resolveSessionBundle(request, searchParams);
  if (!ctx.ok) {
    return apiError(ctx.code, ctx.message, ctx.status);
  }
  if (!ctx.actorId || !isValidUuid(ctx.actorId)) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  try {
    const res = await deleteConversation({
      conversationId,
      ownerUserId: ctx.actorId,
      assistantType: ctx.assistantType,
      businessId: ctx.businessId,
      storefrontSlug: ctx.storefrontSlug || null,
    });
    if (!res.ok) return apiError(res.code, res.message, res.status);
    return apiSuccess(res);
  } catch (err) {
    console.error("DELETE /api/v1/ai/chat failed:", err?.message || "unknown error");
    return apiError("INTERNAL_ERROR", "Unable to delete conversation.", 500);
  }
}
