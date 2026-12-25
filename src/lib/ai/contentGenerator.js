import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isPlatformFeatureEnabledForBusiness } from "@/lib/admin/saasConfigService";
import { isValidUuid } from "@/lib/branch/service";
import { isSupportedLanguage, LANGUAGE_MAP, SUPPORTED_LANGUAGES } from "@/lib/i18n/config";
import { callConfiguredAiProvider, getGlobalAiConfig } from "./config.js";

export const AI_CONTENT_FEATURE_KEY = "AI_CONTENT_GENERATOR";
export const AI_CONTENT_TARGET_TYPE = "AI_CONTENT_DRAFT";

function parseJsonSafe(raw, fallback = {}) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function checkAiContentEntitlement(businessId) {
  let planCode = "FREE";
  try {
    const data = await executeAdminGraphql(
      `query GetPlanForAiContent($businessId: UUID!) {
        businessSubscriptions(where: { businessId: { eq: $businessId } }) { planCode status createdAt }
      }`,
      { businessId }
    );
    const subs = (data?.businessSubscriptions || []).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    const active = subs.find((s) => s.status === "ACTIVE" || s.status === "TRIAL") || subs[0];
    if (active?.planCode) planCode = active.planCode;
  } catch {
    // default FREE
  }
  const allowed = await isPlatformFeatureEnabledForBusiness(businessId, planCode, AI_CONTENT_FEATURE_KEY);
  return { allowed, planCode, featureKey: AI_CONTENT_FEATURE_KEY };
}

function buildStructuredDraftFallback({ product, contentType, targetLanguage, customPrompt = "" }) {
  const lang = LANGUAGE_MAP[targetLanguage] || LANGUAGE_MAP.en;
  if (contentType === "STOREFRONT_BANNER") {
    return {
      title: customPrompt ? customPrompt.slice(0, 70) : `Featured Store Collection (${lang.nativeName})`,
      description: `Shop verified in-store pickup products with transparent pricing and local branch availability. Draft prepared in ${lang.name} — review and localize before publishing.`,
      highlights: ["Verified branch stock", "Transparent GST billing", "In-store pickup ready"],
      seoTitle: `Store Collection | ${lang.name}`,
      seoDescription: `Browse our latest catalogue and reserve at your nearest branch.`,
      keywords: ["store pickup", "local retail", lang.name.toLowerCase()],
      suggestedCategory: "Storefront Banner",
    };
  }
  const name = product?.name || "Product";
  const brand = product?.brand ? `${product.brand} ` : "";
  const sku = product?.sku ? `SKU: ${product.sku}` : "";
  const price = product?.sellingPrice ? `₹${Number(product.sellingPrice).toFixed(2)}` : "";
  return {
    title: `${brand}${name}`.trim(),
    description: `${brand}${name}${sku ? ` (${sku})` : ""}${price ? ` available at ${price}` : ""}. ${product?.description || "Draft generated from existing catalog fields without inventing unknown technical specs."} [Target Language: ${lang.name} / ${lang.nativeName}]`,
    highlights: [
      sku || "Verified SKU",
      brand.trim() || "Retail Catalogue Item",
      "Available for in-store pickup",
    ],
    seoTitle: `${brand}${name} | Buy & Reserve at Store`.slice(0, 70),
    seoDescription: `Explore ${brand}${name}${price ? ` at ${price}` : ""}. Check branch-wise stock and reserve in store.`.slice(0, 160),
    keywords: [name, product?.brand, product?.sku, lang.name].filter(Boolean).map((s) => String(s).toLowerCase()),
    suggestedCategory: product?.category?.name || "General",
  };
}

export async function generateContentDraft(session, { productId = null, contentType = "PRODUCT", targetLanguage = "en", customPrompt = "", imageUrl = null }) {
  const businessId = session.business?.id;
  const rawLang = targetLanguage == null ? "en" : String(targetLanguage).trim();
  if (!isSupportedLanguage(rawLang)) {
    return { ok: false, status: 422, message: `Unsupported targetLanguage: ${rawLang}` };
  }
  const langCode = rawLang;
  const lang = LANGUAGE_MAP[langCode];
  const rawType = contentType == null ? "PRODUCT" : String(contentType).trim().toUpperCase();
  if (!["PRODUCT", "STOREFRONT_BANNER", "CATEGORY_DESCRIPTION", "PROMO_COPY"].includes(rawType)) {
    return { ok: false, status: 422, message: `Unsupported contentType: ${rawType}` };
  }
  const type = rawType;
  const rawPrompt = String(customPrompt || "");
  if (rawPrompt.length > 300) {
    return { ok: false, status: 422, message: "Custom prompt must be 300 characters or fewer." };
  }

  let product = null;
  if (productId && isValidUuid(productId)) {
    const pRes = await executeAdminGraphql(
      `query GetProdForAi($id: UUID!) {
        product(id: $id) { id businessId name sku brand description sellingPrice imageUrl category { name } }
      }`,
      { id: productId }
    );
    if (pRes?.product && pRes.product.businessId === businessId) product = pRes.product;
  }

  const aiPrompt = JSON.stringify({
    task: `Generate ${type} marketing & SEO content strictly in ${lang.name} (${lang.nativeName}) while preserving SKUs, model names, numbers, and technical specs.`,
    rules: [
      "Return ONLY valid JSON with keys: title, description, highlights (string[]), seoTitle, seoDescription, keywords (string[]), suggestedCategory.",
      "Never fabricate technical specifications or unknown details.",
    ],
    product: product
      ? { name: product.name, brand: product.brand, sku: product.sku, sellingPrice: product.sellingPrice, description: product.description, category: product.category?.name }
      : null,
    imageProvided: Boolean(imageUrl || product?.imageUrl),
    customPrompt: String(customPrompt || "").slice(0, 300),
  });

  const llm = await callConfiguredAiProvider({
    systemPrompt:
      "You are a multilingual e-commerce copywriter for Vaniga Valagam. Return strictly valid JSON only. Never invent technical specifications.",
    userPrompt: aiPrompt,
  });

  let generated = null;
  let mode = "DATA_TEMPLATE_DRAFT";
  if (llm.ok && llm.text) {
    try {
      const cleaned = llm.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      generated = JSON.parse(cleaned);
      mode = `LLM_${llm.provider}`;
    } catch {
      generated = null;
    }
  }
  if (!generated || typeof generated !== "object") {
    generated = buildStructuredDraftFallback({ product, contentType: type, targetLanguage: langCode, customPrompt });
  }

  const draftMeta = {
    businessId,
    productId: product?.id || null,
    productName: product?.name || customPrompt.slice(0, 60) || type,
    contentType: type,
    targetLanguage: langCode,
    languageName: lang.name,
    mode,
    status: "DRAFT", // Never auto-publish!
    version: 1,
    content: {
      title: String(generated.title || "").slice(0, 160),
      description: String(generated.description || "").slice(0, 2000),
      highlights: Array.isArray(generated.highlights) ? generated.highlights.slice(0, 6).map(String) : [],
      seoTitle: String(generated.seoTitle || "").slice(0, 100),
      seoDescription: String(generated.seoDescription || "").slice(0, 200),
      keywords: Array.isArray(generated.keywords) ? generated.keywords.slice(0, 12).map(String) : [],
      suggestedCategory: String(generated.suggestedCategory || "").slice(0, 80),
    },
    createdAt: new Date().toISOString(),
  };

  const res = await executeAdminGraphql(
    `mutation InsertAiContentDraft($actorUserId: UUID, $action: String!, $targetId: UUID!, $reason: String!, $summary: String!, $metadataJson: String!) {
      platformAuditLog_insert(data: {
        actorUserId: $actorUserId, action: $action, targetType: "AI_CONTENT_DRAFT",
        targetId: $targetId, reason: $reason, result: "DRAFT",
        summary: $summary, metadataJson: $metadataJson
      })
    }`,
    {
      actorUserId: isValidUuid(session.user?.id) ? session.user.id : null,
      action: type,
      targetId: businessId,
      reason: `${langCode}:${product?.id || "storefront"}`,
      summary: `${type} [${langCode}] draft: ${draftMeta.productName}`.slice(0, 255),
      metadataJson: JSON.stringify(draftMeta),
    }
  );

  // Track token usage in AI_USAGE_LOG
  if (llm.ok) {
    executeAdminGraphql(
      `mutation LogAiContentUsage($actorUserId: UUID, $targetId: UUID!, $summary: String!, $metadataJson: String!) {
        platformAuditLog_insert(data: {
          actorUserId: $actorUserId, action: "AI_CONTENT_GEN", targetType: "AI_USAGE_LOG",
          targetId: $targetId, result: "SUCCESS", summary: $summary, metadataJson: $metadataJson
        })
      }`,
      {
        actorUserId: isValidUuid(session.user?.id) ? session.user.id : null,
        targetId: businessId,
        summary: `Content gen (${type}/${langCode})`,
        metadataJson: JSON.stringify({ mode, provider: llm.provider, model: llm.model, totalTokens: llm.totalTokens || 0, latencyMs: llm.latencyMs || 0 }),
      }
    ).catch(() => null);
  }

  return { ok: true, draft: { id: res?.platformAuditLog_insert?.id || null, ...draftMeta } };
}

export async function updateContentDraft(session, { draftId, status = null, content = null }) {
  const businessId = session.business?.id;
  if (!isValidUuid(draftId)) return { ok: false, status: 422, message: "Invalid draftId." };
  const data = await executeAdminGraphql(
    `query GetDraft($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId result summary metadataJson } }`,
    { id: draftId }
  );
  const row = data?.platformAuditLog;
  if (!row || row.targetType !== AI_CONTENT_TARGET_TYPE || row.targetId !== businessId) {
    return { ok: false, status: 404, message: "Content draft not found." };
  }
  const meta = parseJsonSafe(row.metadataJson, {});
  const currentStatus = String(row.result || meta.status || "DRAFT").toUpperCase();
  if (currentStatus === "APPROVED" || currentStatus === "REJECTED") {
    return { ok: false, status: 409, message: `Cannot modify a ${currentStatus.toLowerCase()} content draft.` };
  }
  const nextStatus = status && ["DRAFT", "APPROVED", "REJECTED"].includes(String(status).toUpperCase())
    ? String(status).toUpperCase()
    : row.result;

  let nextContent = meta.content;
  if (content && typeof content === "object") {
    const prev = meta.content || {};
    nextContent = {
      title: content.title !== undefined ? String(content.title || "").slice(0, 160) : prev.title,
      description: content.description !== undefined ? String(content.description || "").slice(0, 2000) : prev.description,
      highlights: content.highlights !== undefined
        ? (Array.isArray(content.highlights) ? content.highlights.slice(0, 6).map((v) => String(v).slice(0, 200)) : prev.highlights)
        : prev.highlights,
      seoTitle: content.seoTitle !== undefined ? String(content.seoTitle || "").slice(0, 100) : prev.seoTitle,
      seoDescription: content.seoDescription !== undefined ? String(content.seoDescription || "").slice(0, 200) : prev.seoDescription,
      keywords: content.keywords !== undefined
        ? (Array.isArray(content.keywords) ? content.keywords.slice(0, 12).map((v) => String(v).slice(0, 60)) : prev.keywords)
        : prev.keywords,
      suggestedCategory: content.suggestedCategory !== undefined ? String(content.suggestedCategory || "").slice(0, 80) : prev.suggestedCategory,
    };
  }

  const nextMeta = {
    ...meta,
    status: nextStatus,
    version: Number(meta.version || 1) + (content ? 1 : 0),
    content: nextContent,
    updatedAt: new Date().toISOString(),
    ...(nextStatus === "APPROVED" ? { approvedByUserId: session.user.id, approvedAt: new Date().toISOString() } : {}),
  };

  await executeAdminGraphql(
    `mutation UpdateDraft($id: UUID!, $result: String!, $metadataJson: String!) {
      platformAuditLog_update(id: $id, data: { result: $result, metadataJson: $metadataJson })
    }`,
    { id: draftId, result: nextStatus, metadataJson: JSON.stringify(nextMeta) }
  );

  return { ok: true, draft: { id: draftId, ...nextMeta } };
}

export async function getAiContentStudioOverview(businessId) {
  const [entitlement, aiCfg, draftsData, prodData] = await Promise.all([
    checkAiContentEntitlement(businessId),
    getGlobalAiConfig({ includeSecret: false }),
    executeAdminGraphql(
      `query ListAiDrafts($businessId: UUID!) {
        platformAuditLogs(
          where: { _and: [{ targetType: { eq: "AI_CONTENT_DRAFT" } }, { targetId: { eq: $businessId } }] }
          orderBy: [{ createdAt: DESC }]
          limit: 100
        ) { id result summary metadataJson createdAt }
      }`,
      { businessId }
    ),
    executeAdminGraphql(
      `query ListProdsForAiContent($businessId: UUID!) {
        products(where: { _and: [{ businessId: { eq: $businessId } }, { isActive: { eq: true } }] }) {
          id name sku brand sellingPrice imageUrl
        }
      }`,
      { businessId }
    ),
  ]);

  const drafts = (draftsData?.platformAuditLogs || []).map((r) => ({
    id: r.id,
    status: r.result,
    summary: r.summary,
    createdAt: r.createdAt,
    ...parseJsonSafe(r.metadataJson, {}),
  }));

  return {
    entitlement,
    aiProviderStatus: aiCfg.status,
    supportedLanguages: SUPPORTED_LANGUAGES,
    products: prodData?.products || [],
    drafts,
  };
}
