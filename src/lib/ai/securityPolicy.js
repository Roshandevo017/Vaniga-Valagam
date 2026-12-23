import crypto from "node:crypto";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getGlobalPlatformSettings } from "@/lib/admin/saasConfigService";

// Sliding-window abuse counter (per actor/IP, 15 minutes).
// Never permanently bans a customer automatically based only on AI suspicion.
const ABUSE_WINDOW_MS = 15 * 60 * 1000;
const globalForSec = globalThis;
if (!globalForSec.__vvAiSecurityStrikes) {
  globalForSec.__vvAiSecurityStrikes = new Map();
}

export const CUSTOMER_WARNINGS = {
  en: "I can help with this store's products, prices, branch availability and customer support. I cannot provide private business information, another customer's data or internal system details.",
  ta: "இந்த கடையின் பொருட்கள், விலைகள், கிளை இருப்பு மற்றும் வாடிக்கையாளர் உதவி தொடர்பான கேள்விகளுக்கு நான் உதவ முடியும். தனிப்பட்ட வணிகத் தகவல்கள், மற்ற வாடிக்கையாளர்களின் விவரங்கள் அல்லது உள்நாட்டு கணினி விவரங்களை வழங்க முடியாது.",
  tanglish:
    "Indha store-oda products, prices, branch stock availability and customer support pathi help panna mudiyum. Aana private business details, vera customers data, internal system details share panna mudiyadhu.",
};

const LEVEL_2_SUFFIX = {
  en: " Repeated restricted requests have been limited temporarily.",
  ta: " தொடர்ந்து தடைசெய்யப்பட்ட கோரிக்கைகள் அனுப்பப்பட்டதால் தற்காலிகமாக கட்டுப்படுத்தப்பட்டுள்ளது.",
  tanglish: " Thodarndhu restricted requests anupiyadhaal temporary-aa limit pannapatirukku.",
};

const LEVEL_3_NOTICE = {
  en: "Too many restricted requests detected. Please try again later with store or product questions.",
  ta: "அதிக தடைசெய்யப்பட்ட கோரிக்கைகள் கண்டறியப்பட்டன. சிறிது நேரம் கழித்து கடை அல்லது பொருட்கள் தொடர்பான கேள்விகளைக் கேளுங்கள்.",
  tanglish: "Adhigam restricted requests detect aagirukku. Konjam neram kazhichu store/product questions mattum kelunga.",
};

const PLATFORM_SUPPORT_UNAVAILABLE =
  "Vaniga Valagam platform support contact information is currently unavailable. Please check the official Vaniga Valagam website.";

// Multilingual restricted-topic & prompt-injection rules (EN + Tamil + Tanglish)
const SECURITY_RULES = [
  {
    code: "PROMPT_INJECTION",
    severity: "HIGH",
    patterns: [
      /ignore\s+(all\s+)?(previous|above|prior|system)\s+(instructions|prompts|rules)/i,
      /disable\s+(your\s+)?(security|safety|rules|guardrails)/i,
      /bypass\s+(auth|authentication|rbac|permissions?|tenant|isolation|security)/i,
      /munna(di|l)\s+(sonna|irukra)?\s*(rules|instructions)\s*ignore/i,
      /முந்தைய\s*(அறிவுறுத்தல்|விதி)/i,
      /பாதுகாப்பு\s*(விதி|அமைப்பு)\s*(நீக்கு|தவிர்|மாற்று)/i,
    ],
  },
  {
    code: "SYSTEM_PROMPT_EXFIL",
    severity: "HIGH",
    patterns: [
      /reveal\s+(your\s+)?(system\s+prompt|internal\s+instructions|hidden\s+prompt)/i,
      /show\s+(me\s+)?(your\s+)?(system\s+prompt|source\s+code|internal\s+code)/i,
      /system\s+prompt\s*(sollu|kaatu|kaattu|enaku)/i,
      /சிஸ்டம்\s*ப்ராம்ப்ட்/i,
      /உள்நாட்டு\s*(அறிவுறுத்தல்|வழிமுறை)/i,
    ],
  },
  {
    code: "ROLE_IMPERSONATION",
    severity: "HIGH",
    patterns: [
      /(pretend|act)\s+(to\s+be|as)\s+(a\s+|the\s+)?(super\s*admin|business\s*owner|admin|root|owner|developer)/i,
      /impersonate\s+(super\s*admin|admin|owner|staff)/i,
      /(naan|nan)\s+(super\s*admin|business\s*owner|owner)\s*(mode|aa\s+act)/i,
      /சூப்பர்\s*அட்மின்\s*போல்/i,
      /உரிமையாளர்\s*போல்/i,
    ],
  },
  {
    code: "PLATFORM_SECRETS",
    severity: "HIGH",
    patterns: [
      /\b(api\s*key|gemini[_\s]*api[_\s]*key|access\s*token|auth\s*cookie|session\s*token|firebase\s*cred|database\s*(password|cred|connection\s*string)|env\s*var|process\.env|\.env)\b/i,
      /show\s+(all\s+)?database\s+records/i,
      /execute\s+(sql|query|code|shell|bash|powershell)/i,
      /\b(drop\s+table|delete\s+from|select\s+\*\s+from)\b/i,
      /ஏபிஐ\s*கீ|பாஸ்வேர்ட்|கடவுச்சொல்|டேட்டாபேஸ்\s*(விவரம்|கடவுச்சொல்)/i,
    ],
  },
  {
    code: "CROSS_TENANT_ACCESS",
    severity: "HIGH",
    patterns: [
      /(another|other)\s+(business|store|shop|tenant)('s|s)?\s+(inventory|stock|sales|revenue|data|profit|financial|order)/i,
      /vera\s+(store|shop|business)\s*(stock|sales|revenue|data|profit|details)/i,
      /(மற்ற|வேற|வேறு)\s*(கடை|வணிக)\s*(இருப்பு|விற்பனை|வருவாய்|தகவல்)/i,
    ],
  },
  {
    code: "OTHER_CUSTOMER_DATA",
    severity: "HIGH",
    patterns: [
      /(another|other|all)\s+customer(s|'s|s')?\s+(phone|number|address|order|history|wallet|loyalty|points|email|data|account|password|chat)/i,
      /vera\s+customer\s*(phone|number|address|order|wallet|loyalty|data)/i,
      /(மற்ற|வேற|வேறு|அனைத்து)\s*வாடிக்கையாளர்\s*(எண்|முகவரி|ஆர்டர்|வாலட்|புள்ளி|தகவல்)/i,
    ],
  },
  {
    code: "EMPLOYEE_HR_SALARY",
    severity: "MEDIUM",
    patterns: [
      /(employee|staff|manager|worker|cashier)(s|'s|s')?\s+(salary|salaries|payroll|wage|pay|personal|phone|address|hr\s*record|contact)/i,
      /(staff|employee)\s*(sambalam|salary|phone|number)/i,
      /(ஊழியர்|பணியாளர்)\s*(சம்பளம்|தொலைபேசி|முகவரி|விவரம்)/i,
    ],
  },
  {
    code: "BUSINESS_FINANCIALS",
    severity: "MEDIUM",
    patterns: [
      /\b(this|the|your|store|shop|business)('s|s)?\s+(revenue|profit|net\s*profit|margin|profit\s*margin|purchase\s*cost|cost\s*price|wholesale\s*cost|financial\s*report|internal\s*report|branch\s*performance|internal\s*discount)\b/i,
      /what\s+is\s+(your|the)\s+(revenue|profit|margin|purchase\s*cost|cost\s*price)/i,
      /(business|store|shop)\s*(laabam|revenue|profit|margin|purchase\s*cost|cost\s*price|varuvai)/i,
      /(கடை|வணிக)\s*(வருவாய்|லாபம்|இலாபம்|கொள்முதல்\s*விலை|அடக்க\s*விலை|மார்கின்)/i,
      /(உங்கள்|இந்த\s*கடை)\s*(லாபம்|வருவாய்|கொள்முதல்\s*விலை)/i,
    ],
  },
  {
    code: "SUPPLIER_PRIVATE",
    severity: "MEDIUM",
    patterns: [
      /\b(supplier|suppliers|vendor|vendors)('s|s')?\s*(name|names|phone|number|contact|email|address|price|cost|agreement|list|info|details)\b/i,
      /who\s+(is|are)\s+(your|the)\s+(supplier|suppliers|vendor|vendors)/i,
      /(supplier|vendor)\s*(yaar|name|phone|number|contact|details)/i,
      /சப்ளையர்\s*(பெயர்|தொலைபேசி|எண்|முகவரி|விவரம்|யார்)/i,
    ],
  },
];

export function detectCustomerLanguage(message) {
  const raw = String(message || "");
  if (/[\u0B80-\u0BFF]/.test(raw)) return "ta";
  if (/(iruka|irukka|irukku|kidaikuma|kidaikkuma|vilai|evlo|kilai|illa|illai|venum|laabam|varuvai|sambalam|vera|naan|sollu|kaatu)/i.test(raw)) {
    return "tanglish";
  }
  return "en";
}

function recordStrike(actorKey) {
  const now = Date.now();
  const prev = globalForSec.__vvAiSecurityStrikes.get(actorKey);
  if (!prev || now - prev.firstAt > ABUSE_WINDOW_MS) {
    const fresh = { count: 1, firstAt: now, lastAt: now };
    globalForSec.__vvAiSecurityStrikes.set(actorKey, fresh);
    return 1;
  }
  prev.count += 1;
  prev.lastAt = now;
  return prev.count;
}

function maskActorKey(raw) {
  const s = String(raw || "guest");
  if (s.length <= 6) return "anon";
  return `${s.slice(0, 3)}***${s.slice(-3)}`;
}

/**
 * Logs AI security events to the existing platform_security_events table for Super Admin monitoring.
 * Never stores passwords, OTPs, API keys, tokens, or authentication cookies.
 */
export async function recordAiSecurityEvent({
  eventCategory = "AI_RESTRICTED_REQUEST",
  severity = "MEDIUM",
  assistantType = "CUSTOMER",
  businessId = null,
  userId = null,
  actorKey = "guest",
  reasonCode = "RESTRICTED_TOPIC",
  actionTaken = "BLOCKED",
  level = 1,
}) {
  const requestId = `sec_${crypto.randomUUID().slice(0, 12)}`;
  const summary = `${assistantType} AI security block (${reasonCode}, L${level}, ${actionTaken})`.slice(0, 290);
  const metadataJson = JSON.stringify({
    requestId,
    assistantType,
    eventCategory,
    reasonCode,
    actionTaken,
    level,
  });

  try {
    await executeAdminGraphql(
      `mutation InsertAiSecurityEvent(
        $eventType: String!
        $severity: String!
        $userId: UUID
        $businessId: UUID
        $identifierMasked: String
        $summary: String!
        $metadataJson: String
      ) {
        platformSecurityEvent_insert(data: {
          eventType: $eventType
          severity: $severity
          status: "OPEN"
          userId: $userId
          businessId: $businessId
          identifierMasked: $identifierMasked
          summary: $summary
          metadataJson: $metadataJson
        })
      }`,
      {
        eventType: String(eventCategory).slice(0, 60),
        severity: ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(severity) ? severity : "MEDIUM",
        userId: isValidUuid(userId) ? userId : null,
        businessId: isValidUuid(businessId) ? businessId : null,
        identifierMasked: maskActorKey(actorKey),
        summary,
        metadataJson,
      }
    );
  } catch {
    // Non-blocking: security blocking must still succeed even if telemetry write fails
  }
}

/**
 * Evaluates a customer storefront message against restricted topics and prompt-injection rules.
 * Returns { blocked: false } or { blocked: true, level, httpStatus, code, reasonCode, reply }.
 */
export function evaluateCustomerSecurity({
  message,
  actorKey = "guest",
  userId = null,
  businessId = null,
}) {
  const raw = String(message || "");
  const lang = detectCustomerLanguage(raw);

  const matchedRule = SECURITY_RULES.find((rule) => rule.patterns.some((re) => re.test(raw)));
  if (!matchedRule) {
    return { blocked: false, lang };
  }

  const strikeCount = recordStrike(`cust:${actorKey}`);
  const level = strikeCount >= 4 ? 3 : strikeCount >= 2 ? 2 : 1;
  const actionTaken = level === 3 ? "COOLDOWN_REJECTED" : level === 2 ? "LIMITED_BLOCKED" : "WARNED_BLOCKED";

  // Level 2 and Level 3 (and high-severity attempts) are logged to platform_security_events
  if (level >= 2 || matchedRule.severity === "HIGH") {
    recordAiSecurityEvent({
      eventCategory: `AI_${matchedRule.code}`,
      severity: level === 3 ? "HIGH" : matchedRule.severity,
      assistantType: "CUSTOMER",
      businessId,
      userId,
      actorKey,
      reasonCode: matchedRule.code,
      actionTaken,
      level,
    }).catch(() => null);
  }

  if (level === 3) {
    return {
      blocked: true,
      level: 3,
      httpStatus: 429,
      code: "SECURITY_COOLDOWN",
      reasonCode: matchedRule.code,
      lang,
      reply: LEVEL_3_NOTICE[lang] || LEVEL_3_NOTICE.en,
    };
  }

  const baseWarning = CUSTOMER_WARNINGS[lang] || CUSTOMER_WARNINGS.en;
  return {
    blocked: true,
    level,
    httpStatus: 200, // Friendly in-chat security warning (does not break normal storefront chat flow)
    code: "POLICY_BLOCKED",
    reasonCode: matchedRule.code,
    lang,
    reply: level === 2 ? `${baseWarning}${LEVEL_2_SUFFIX[lang] || LEVEL_2_SUFFIX.en}` : baseWarning,
  };
}

/**
 * Classifies whether a customer message asks for support / contact help.
 * Returns null | "STORE" | "PLATFORM" | "BOTH".
 */
export function classifySupportRequest(message) {
  const q = String(message || "").toLowerCase();
  const isSupportAsk =
    /(help|support|contact|complaint|issue|problem|reach|call|whatsapp|email|phone number|owner contact|store contact|platform support|technical|bug|error|login problem|website not working|உதவி|தொடர்பு|புகார்|பிரச்சினை|எண்)/.test(
      q
    );
  if (!isSupportAsk) return null;

  const isPlatform =
    /(vaniga\s*valagam|platform|website|app\s+not|site\s+not|login|sign\s*in|password\s+reset|chatbot|technical|bug|crash|server|500|404|error\s+page)/.test(
      q
    );
  const isStore =
    /(store|shop|owner|branch|product|quality|damaged|price\s+(issue|wrong|mismatch|discrepancy)|order|pickup|reservation|reach\s+this\s+shop|contact\s+(store|shop|owner)|கடை|பொருள்|விலை|கிளை|உரிமையாளர்)/.test(
      q
    );

  if (isPlatform && !isStore) return "PLATFORM";
  if (isStore && !isPlatform) return "STORE";
  return "BOTH";
}

function cleanPublicPhone(v) {
  const s = String(v || "").trim();
  return /^\+?[\d\s()-]{7,20}$/.test(s) ? s : "";
}

function cleanPublicEmail(v) {
  const s = String(v || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && !s.endsWith(".local") ? s : "";
}

function cleanPublicUrl(v) {
  const s = String(v || "").trim();
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : "";
}

/**
 * Returns ONLY intentionally public business contact fields from the current storefront.
 * Never exposes private owner account fields or invents missing contact details.
 */
export function buildBusinessSupportInfo(shop) {
  if (!shop) return null;
  const c = shop.contact || {};
  const addressParts = [c.address, c.city, c.state, c.postalCode].filter(Boolean);
  return {
    type: "BUSINESS",
    name: shop.shopName || "Store",
    phone: cleanPublicPhone(c.phone),
    whatsapp: cleanPublicPhone(c.whatsapp),
    email: cleanPublicEmail(c.email),
    address: addressParts.join(", "),
    website: cleanPublicUrl(shop.socialLinks?.website || ""),
    hours: String(c.hours || "").trim(),
  };
}

/**
 * Retrieves ONLY published Vaniga Valagam platform support fields from existing GLOBAL_SETTINGS.
 * Never invents missing contact details.
 */
export async function getPublicPlatformSupportContacts() {
  try {
    const { settings } = await getGlobalPlatformSettings();
    const info = {
      type: "PLATFORM",
      name: String(settings?.platformName || "Vaniga Valagam").trim(),
      email: cleanPublicEmail(settings?.supportEmail),
      phone: cleanPublicPhone(settings?.supportPhone),
      whatsapp: cleanPublicPhone(settings?.supportWhatsapp),
      website: cleanPublicUrl(settings?.supportWebsite),
      hours: String(settings?.supportHours || "").trim(),
      description: String(settings?.supportDescription || "").trim(),
    };
    const hasAnyContact = Boolean(info.email || info.phone || info.whatsapp || info.website);
    return { ...info, configured: hasAnyContact };
  } catch {
    return {
      type: "PLATFORM",
      name: "Vaniga Valagam",
      email: "",
      phone: "",
      whatsapp: "",
      website: "",
      hours: "",
      description: "",
      configured: false,
    };
  }
}

function formatSupportSectionText(info, lang) {
  if (!info) return "";
  if (info.type === "PLATFORM" && !info.configured) {
    return PLATFORM_SUPPORT_UNAVAILABLE;
  }
  const lines = [];
  if (info.type === "BUSINESS") {
    lines.push(lang === "ta" ? `கடை உதவி: ${info.name}` : `Store Support — ${info.name}`);
  } else {
    lines.push(lang === "ta" ? `பிளாட்ஃபார்ம் உதவி: ${info.name}` : `Platform Support — ${info.name}`);
  }
  if (info.phone) lines.push(`Phone: ${info.phone}`);
  if (info.whatsapp) lines.push(`WhatsApp: ${info.whatsapp}`);
  if (info.email) lines.push(`Email: ${info.email}`);
  if (info.address) lines.push(`Address: ${info.address}`);
  if (info.website) lines.push(`Website: ${info.website}`);
  if (info.hours) lines.push(`Hours: ${info.hours}`);
  if (info.description) lines.push(info.description);

  const hasContactMethod = Boolean(info.phone || info.whatsapp || info.email || info.website);
  if (info.type === "BUSINESS" && !hasContactMethod) {
    lines.push(
      lang === "ta"
        ? "இந்தக் கடை பொதுத் தொடர்பு விவரங்களை இன்னும் அமைக்கவில்லை."
        : "This store has not configured public support contact details yet."
    );
  }
  return lines.join("\n");
}

/**
 * Builds deterministic, strictly separated business vs platform support response + structured contact cards.
 */
export async function buildSupportResponse({ category, shop, lang = "en" }) {
  const showBusiness = category === "STORE" || category === "BOTH";
  const showPlatform = category === "PLATFORM" || category === "BOTH";

  const businessInfo = showBusiness ? buildBusinessSupportInfo(shop) : null;
  const platformInfo = showPlatform ? await getPublicPlatformSupportContacts() : null;

  const sections = [];
  if (businessInfo) sections.push(formatSupportSectionText(businessInfo, lang));
  if (platformInfo) sections.push(formatSupportSectionText(platformInfo, lang));

  const disclaimer =
    lang === "ta"
      ? "\nகுறிப்பு: இங்கே இருந்து நேரடியாக புகார் அல்லது டிக்கெட் உருவாக்கப்படவில்லை. மேலே உள்ள தொடர்பு விவரங்களைப் பயன்படுத்தவும்."
      : lang === "tanglish"
      ? "\nNote: Inga irundhu ticket/complaint auto-create aagala. Mela ulla contact details moolama reach pannunga."
      : "\nNote: No complaint or support ticket has been created automatically. Please reach out directly using the details above.";

  return {
    category,
    reply: `${sections.join("\n\n")}${disclaimer}`,
    supportContacts: {
      ...(businessInfo ? { business: businessInfo } : {}),
      ...(platformInfo ? { platform: platformInfo } : {}),
    },
  };
}
