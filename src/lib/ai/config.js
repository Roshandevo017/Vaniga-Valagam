import { validateBooleans } from "@/lib/admin/inputValidation";
import {
  getPlatformConfigRecord,
  upsertPlatformConfigRecord,
} from "@/lib/admin/platformConfigStore";
import { recordPlatformAudit } from "@/lib/admin/service";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/messaging/crypto";
import {
  DEFAULT_GEMINI_MODEL,
  generateGeminiText,
  isGeminiEnvKeyConfigured,
  resolveGeminiModel,
} from "./geminiClient.js";

const GLOBAL_AI_KEY = "AI_GLOBAL_CONFIG";
export const AI_PROVIDERS = ["NONE", "GEMINI", "OPENAI_COMPATIBLE"];

function defaultAiConfig() {
  const hasGeminiEnv = isGeminiEnvKeyConfigured();
  const envProvider = process.env.AI_PROVIDER
    ? String(process.env.AI_PROVIDER).toUpperCase()
    : hasGeminiEnv
    ? "GEMINI"
    : "NONE";

  return {
    enabled: hasGeminiEnv || Boolean(process.env.AI_API_KEY),
    provider: AI_PROVIDERS.includes(envProvider) ? envProvider : "NONE",
    model: resolveGeminiModel(process.env.AI_MODEL, DEFAULT_GEMINI_MODEL),
    apiUrl: process.env.AI_API_URL || "https://api.openai.com/v1/chat/completions",
    apiKey: process.env.AI_API_KEY || "",
    rateLimitPerHour: 60,
  };
}

function resolveEffectiveKey(merged) {
  const decryptedDbKey = decryptSecret(merged.apiKey || "");
  if (decryptedDbKey) {
    return { effectiveKey: decryptedDbKey, keySource: "PLATFORM_CONFIG" };
  }
  if (merged.provider === "GEMINI" && isGeminiEnvKeyConfigured()) {
    return { effectiveKey: String(process.env.GEMINI_API_KEY || "").trim(), keySource: "ENV_GEMINI_API_KEY" };
  }
  return { effectiveKey: "", keySource: "NONE" };
}

export async function getGlobalAiConfig({ includeSecret = false } = {}) {
  const defaults = defaultAiConfig();
  const rec = await getPlatformConfigRecord(GLOBAL_AI_KEY, defaults);
  const merged = { ...defaults, ...(rec.value || {}) };
  const { effectiveKey, keySource } = resolveEffectiveKey(merged);
  const isConfigured =
    merged.enabled !== false &&
    merged.provider !== "NONE" &&
    Boolean(effectiveKey);

  return {
    config: includeSecret
      ? { ...merged, apiKey: effectiveKey, keySource }
      : {
          ...merged,
          apiKey: "",
          hasApiKey: Boolean(effectiveKey),
          apiKeyMasked: maskSecret(effectiveKey),
          keySource,
        },
    status: {
      configured: isConfigured,
      provider: merged.provider,
      model: merged.provider === "GEMINI" ? resolveGeminiModel(merged.model) : merged.model,
      keySource,
    },
    updatedAt: rec.updatedAt || null,
  };
}

export async function updateGlobalAiConfig(session, body) {
  const invalid = validateBooleans(body, ["enabled", "clearApiKey"]);
  if (invalid) return invalid;
  const current = await getGlobalAiConfig({ includeSecret: true });
  const prev = current.config;
  const provider = String(body?.provider ?? prev.provider ?? "NONE").toUpperCase();
  if (!AI_PROVIDERS.includes(provider)) {
    return { ok: false, status: 422, message: "Unsupported AI provider." };
  }
  const hasExplicitDbKey = prev.keySource === "PLATFORM_CONFIG";
  const nextKey = body?.clearApiKey
    ? ""
    : typeof body?.apiKey === "string" && body.apiKey.trim()
    ? body.apiKey.trim()
    : hasExplicitDbKey
    ? prev.apiKey
    : "";

  const next = {
    enabled: body?.enabled !== undefined ? Boolean(body.enabled) : prev.enabled,
    provider,
    model: String(body?.model ?? prev.model ?? DEFAULT_GEMINI_MODEL).trim().slice(0, 80),
    apiUrl: String(body?.apiUrl ?? prev.apiUrl ?? "").trim().slice(0, 300),
    apiKey: nextKey ? encryptSecret(nextKey) : "",
    rateLimitPerHour: Math.max(5, Math.min(1000, Number(body?.rateLimitPerHour ?? prev.rateLimitPerHour ?? 60))),
  };

  await upsertPlatformConfigRecord({
    configKey: GLOBAL_AI_KEY,
    category: "AI_CONFIG",
    value: next,
    updatedByUserId: session.user.id,
  });
  await recordPlatformAudit({
    actorUserId: session.user.id,
    action: "GLOBAL_AI_CONFIG_UPDATED",
    targetType: "PLATFORM_CONFIG",
    summary: `Updated AI provider configuration (${provider} / ${next.model})`,
  });

  return { ok: true, ...(await getGlobalAiConfig({ includeSecret: false })) };
}

/**
 * Calls the configured real AI provider (Gemini via shared @google/genai client, or OpenAI-compatible).
 * Never fakes responses — returns CONFIG_REQUIRED when no key is set.
 */
export async function callConfiguredAiProvider({
  systemPrompt,
  userPrompt,
  temperature = 0.2,
  maxOutputTokens = 512,
  model = null,
}) {
  const { config, status } = await getGlobalAiConfig({ includeSecret: true });
  if (!status.configured) {
    return {
      ok: false,
      status: "CONFIG_REQUIRED",
      provider: config.provider,
      model: config.model,
      error: "No live AI provider API key is configured. Serving exact data-engine insights.",
    };
  }

  if (config.provider === "GEMINI") {
    return generateGeminiText({
      apiKey: config.apiKey || null,
      model: model || config.model,
      systemPrompt,
      prompt: userPrompt,
      temperature,
      maxOutputTokens,
    });
  }

  const startedAt = Date.now();
  try {
    // OPENAI_COMPATIBLE
    const res = await fetch(config.apiUrl || "https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: model || config.model || "gpt-4o-mini",
        temperature,
        max_tokens: maxOutputTokens,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    const latencyMs = Date.now() - startedAt;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: "FAILED",
        provider: "OPENAI_COMPATIBLE",
        model: model || config.model,
        latencyMs,
        error: data?.error?.message || `AI API returned HTTP ${res.status}`,
      };
    }
    const text = data?.choices?.[0]?.message?.content || "";
    const totalTokens = Number(data?.usage?.total_tokens || 0);
    return { ok: true, provider: "OPENAI_COMPATIBLE", model: model || config.model, text, totalTokens, latencyMs };
  } catch (err) {
    return {
      ok: false,
      status: "FAILED",
      provider: config.provider,
      model: model || config.model,
      latencyMs: Date.now() - startedAt,
      error: String(err?.message || "Network error calling AI provider."),
    };
  }
}
