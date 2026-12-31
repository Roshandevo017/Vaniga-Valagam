import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Resolves the Gemini model name without hardcoding duplicates across modules.
 * Priority: explicit argument -> GEMINI_MODEL env -> AI_MODEL env -> verified default.
 */
export function resolveGeminiModel(requestedModel = null, fallbackModel = null) {
  const candidate =
    String(requestedModel || "").trim() ||
    String(fallbackModel || "").trim() ||
    String(process.env.GEMINI_MODEL || "").trim() ||
    String(process.env.AI_MODEL || "").trim() ||
    DEFAULT_GEMINI_MODEL;
  return candidate.slice(0, 80);
}

/**
 * Resolves the Gemini API key on the server only.
 * Priority: explicit override (e.g. decrypted platform config) -> process.env.GEMINI_API_KEY.
 * Never returns a value to client components or logs.
 */
export function resolveGeminiApiKey(overrideKey = null) {
  const explicit = typeof overrideKey === "string" ? overrideKey.trim() : "";
  if (explicit) {
    return { apiKey: explicit, source: "OVERRIDE" };
  }
  const envKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (envKey) {
    return { apiKey: envKey, source: "ENV_GEMINI_API_KEY" };
  }
  return { apiKey: "", source: "NONE" };
}

export function isGeminiEnvKeyConfigured() {
  return String(process.env.GEMINI_API_KEY || "").trim().length > 0;
}

/**
 * Classifies Gemini SDK errors into safe, non-sensitive API error descriptors.
 * Never leaks API keys or raw provider credentials.
 */
export function classifyGeminiError(err) {
  const status = Number(err?.status || err?.statusCode || 0);
  const rawMessage = String(err?.message || "");
  const lower = rawMessage.toLowerCase();

  if (
    status === 401 ||
    lower.includes("api_key_invalid") ||
    lower.includes("invalid api key") ||
    lower.includes("api key not valid")
  ) {
    return {
      code: "GEMINI_INVALID_KEY",
      status: 401,
      message: "Unable to complete your request right now. Please try again later.",
    };
  }
  if (status === 403 || lower.includes("permission_denied")) {
    return {
      code: "GEMINI_PERMISSION_DENIED",
      status: 403,
      message: "Unable to complete your request right now. Please try again later.",
    };
  }
  if (
    status === 429 ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted")
  ) {
    return {
      code: "GEMINI_RATE_LIMIT",
      status: 429,
      message: "Assistant is currently busy. Please wait a moment and try again.",
    };
  }
  if (status === 404 || lower.includes("not found")) {
    return {
      code: "GEMINI_MODEL_NOT_FOUND",
      status: 404,
      message: "Assistant is temporarily unavailable. Please try again in a moment.",
    };
  }
  return {
    code: "GEMINI_CONNECTION_FAILED",
    status: 502,
    message: "Unable to complete your request right now. Please try again.",
  };
}

/**
 * Creates a server-side @google/genai client instance.
 * Never call this from client components.
 */
export function createGeminiClient(overrideApiKey = null) {
  const { apiKey, source } = resolveGeminiApiKey(overrideApiKey);
  if (!apiKey) {
    return { ok: false, code: "GEMINI_KEY_MISSING", status: 503, source };
  }
  return {
    ok: true,
    client: new GoogleGenAI({ apiKey }),
    source,
  };
}

function normalizeUsageMetadata(raw) {
  if (!raw) return null;
  return {
    promptTokenCount: Number(raw.promptTokenCount || 0),
    candidatesTokenCount: Number(raw.candidatesTokenCount || 0),
    totalTokenCount: Number(raw.totalTokenCount || 0),
  };
}

function buildRequestConfig({ systemPrompt, temperature, maxOutputTokens, abortSignal }) {
  const config = {};
  if (systemPrompt && String(systemPrompt).trim()) {
    config.systemInstruction = String(systemPrompt).trim();
  }
  if (typeof temperature === "number" && Number.isFinite(temperature)) {
    config.temperature = temperature;
  }
  if (typeof maxOutputTokens === "number" && Number.isFinite(maxOutputTokens) && maxOutputTokens > 0) {
    config.maxOutputTokens = Math.floor(maxOutputTokens);
  }
  if (abortSignal) {
    config.abortSignal = abortSignal;
  }
  return Object.keys(config).length > 0 ? config : undefined;
}

const DEFAULT_GEMINI_TIMEOUT_MS = 20_000;

/**
 * Generates a text response using the official @google/genai SDK.
 * Never fakes responses or logs secrets.
 */
export async function generateGeminiText({
  apiKey = null,
  model = null,
  systemPrompt = "",
  prompt = "",
  contents = null,
  temperature = undefined,
  maxOutputTokens = undefined,
} = {}) {
  const resolvedModel = resolveGeminiModel(model);
  const clientRes = createGeminiClient(apiKey);
  if (!clientRes.ok) {
    return {
      ok: false,
      status: "CONFIG_REQUIRED",
      code: "GEMINI_KEY_MISSING",
      httpStatus: 503,
      provider: "GEMINI",
      model: resolvedModel,
      keySource: clientRes.source,
      latencyMs: 0,
      error: "GEMINI_API_KEY is not configured on the server.",
    };
  }

  const payloadContents = contents ?? String(prompt || "");
  const abortSignal = AbortSignal.timeout(DEFAULT_GEMINI_TIMEOUT_MS);
  const config = buildRequestConfig({ systemPrompt, temperature, maxOutputTokens, abortSignal });
  const startedAt = Date.now();

  try {
    const response = await clientRes.client.models.generateContent({
      model: resolvedModel,
      contents: payloadContents,
      ...(config ? { config } : {}),
    });
    const latencyMs = Date.now() - startedAt;
    const text = String(response?.text || "").trim();
    const usageMetadata = normalizeUsageMetadata(response?.usageMetadata);

    return {
      ok: true,
      provider: "GEMINI",
      model: resolvedModel,
      keySource: clientRes.source,
      text,
      totalTokens: usageMetadata?.totalTokenCount || 0,
      usageMetadata,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const safe = classifyGeminiError(err);
    // Only fall back when the configured model is missing (404), never blindly retry 429/timeout/auth errors
    const shouldFallback =
      resolvedModel !== FALLBACK_GEMINI_MODEL &&
      safe.code === "GEMINI_MODEL_NOT_FOUND";
    if (shouldFallback) {
      return generateGeminiText({
        apiKey,
        model: FALLBACK_GEMINI_MODEL,
        systemPrompt,
        prompt,
        contents,
        temperature,
        maxOutputTokens,
      });
    }
    return {
      ok: false,
      status: "FAILED",
      code: safe.code,
      httpStatus: safe.status,
      provider: "GEMINI",
      model: resolvedModel,
      keySource: clientRes.source,
      latencyMs,
      error: safe.message,
    };
  }
}

/**
 * Streaming generator using the official @google/genai SDK.
 * Ready for future floating chatbot SSE / ReadableStream responses.
 */
export async function* streamGeminiText({
  apiKey = null,
  model = null,
  systemPrompt = "",
  prompt = "",
  contents = null,
  temperature = undefined,
  maxOutputTokens = undefined,
} = {}) {
  const resolvedModel = resolveGeminiModel(model);
  const clientRes = createGeminiClient(apiKey);
  if (!clientRes.ok) {
    yield {
      type: "error",
      code: "GEMINI_KEY_MISSING",
      httpStatus: 503,
      model: resolvedModel,
      error: "GEMINI_API_KEY is not configured on the server.",
    };
    return;
  }

  const payloadContents = contents ?? String(prompt || "");
  const abortSignal = AbortSignal.timeout(DEFAULT_GEMINI_TIMEOUT_MS);
  const config = buildRequestConfig({ systemPrompt, temperature, maxOutputTokens, abortSignal });
  const startedAt = Date.now();

  let yieldedAny = false;
  try {
    const stream = await clientRes.client.models.generateContentStream({
      model: resolvedModel,
      contents: payloadContents,
      ...(config ? { config } : {}),
    });

    let lastUsage = null;
    for await (const chunk of stream) {
      const delta = typeof chunk?.text === "string" ? chunk.text : "";
      if (chunk?.usageMetadata) {
        lastUsage = normalizeUsageMetadata(chunk.usageMetadata);
      }
      if (delta) {
        yieldedAny = true;
        yield { type: "chunk", text: delta, model: resolvedModel };
      }
    }

    yield {
      type: "done",
      provider: "GEMINI",
      model: resolvedModel,
      totalTokens: lastUsage?.totalTokenCount || 0,
      usageMetadata: lastUsage,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    const safe = classifyGeminiError(err);
    const shouldFallback =
      !yieldedAny &&
      resolvedModel !== FALLBACK_GEMINI_MODEL &&
      safe.code !== "GEMINI_INVALID_KEY";
    if (shouldFallback) {
      yield* streamGeminiText({
        apiKey,
        model: FALLBACK_GEMINI_MODEL,
        systemPrompt,
        prompt,
        contents,
        temperature,
        maxOutputTokens,
      });
      return;
    }
    yield {
      type: "error",
      code: safe.code,
      httpStatus: safe.status,
      provider: "GEMINI",
      model: resolvedModel,
      latencyMs: Date.now() - startedAt,
      error: safe.message,
    };
  }
}
