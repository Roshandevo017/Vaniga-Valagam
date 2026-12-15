export const STORE_PAGE_STATUSES = ["DRAFT", "PUBLISHED"];

export const PAGE_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const RESERVED_PAGE_SLUGS = new Set([
  "cart",
  "checkout",
  "product",
  "products",
  "pages",
  "api",
  "admin",
  "dashboard",
  "login",
  "register",
  "shop",
]);

export const STORE_PAGE_TEMPLATES = [
  {
    id: "about-us",
    label: "About Us",
    defaultTitle: "About Us",
    defaultSlug: "about-us",
    seoDescription: "Learn more about our store, mission, and commitment to quality.",
    buildContent: (ctx = {}) =>
      [
        `# About ${ctx.shopName || "Our Store"}`,
        "",
        ctx.description ||
          "We are committed to delivering quality products, transparent pricing, and dependable local service.",
        "",
        "## Our Promise",
        "- Carefully curated products sourced from trusted suppliers",
        "- Fast, reliable fulfillment and responsive customer support",
        "- Transparent billing and hassle-free order updates",
      ].join("\n"),
  },
  {
    id: "contact",
    label: "Contact",
    defaultTitle: "Contact Us",
    defaultSlug: "contact",
    seoDescription: "Get in touch with our store team for orders, support, and inquiries.",
    buildContent: (ctx = {}) =>
      [
        `# Contact ${ctx.shopName || "Us"}`,
        "",
        "Have a question about an order or product? Reach out using the details below.",
        "",
        "## Store Details",
        `- Email: ${ctx.email || "support@example.com"}`,
        `- Phone: ${ctx.phone || "Available during business hours"}`,
        `- Address: ${ctx.address || "Visit our store location"}`,
        `- Operating Hours: ${ctx.operatingHours || "Mon–Sat, 9:00 AM – 8:00 PM"}`,
      ].join("\n"),
  },
  {
    id: "faq",
    label: "FAQ",
    defaultTitle: "Frequently Asked Questions",
    defaultSlug: "faq",
    seoDescription: "Answers to common questions about ordering, delivery, and returns.",
    buildContent: () =>
      [
        "# Frequently Asked Questions",
        "",
        "## How do I place an order?",
        "Browse our catalog, add items to your cart, and complete checkout with your delivery details.",
        "",
        "## How long does delivery take?",
        "Most orders are packed and dispatched within 1–2 business days from our fulfillment branch.",
        "",
        "## Can I cancel or modify my order?",
        "Please contact our store team before your order is packed or shipped for assistance.",
      ].join("\n"),
  },
  {
    id: "privacy-policy",
    label: "Privacy Policy",
    defaultTitle: "Privacy Policy",
    defaultSlug: "privacy-policy",
    seoDescription: "How we collect, use, and protect your personal information.",
    buildContent: (ctx = {}) =>
      [
        `# Privacy Policy`,
        "",
        `${ctx.shopName || "Our store"} respects your privacy and protects the personal information you share when placing orders.`,
        "",
        "## Information We Collect",
        "- Contact details such as name, phone number, and email address",
        "- Delivery address required to fulfill your order",
        "- Order history and payment status records",
        "",
        "## How We Use Information",
        "We use your details solely to process orders, provide delivery updates, and respond to support requests.",
      ].join("\n"),
  },
  {
    id: "terms-and-conditions",
    label: "Terms & Conditions",
    defaultTitle: "Terms and Conditions",
    defaultSlug: "terms-and-conditions",
    seoDescription: "Terms governing purchases, pricing, delivery, and returns.",
    buildContent: (ctx = {}) =>
      [
        "# Terms and Conditions",
        "",
        `By placing an order with ${ctx.shopName || "our store"}, you agree to the following terms.`,
        "",
        "## Orders & Pricing",
        "- All prices are listed in the store currency and include applicable taxes where specified.",
        "- Orders are subject to stock availability at the fulfillment branch.",
        "",
        "## Delivery & Returns",
        "- Delivery timelines are estimates and may vary by location.",
        "- Please inspect items upon delivery and contact us promptly for any issues.",
      ].join("\n"),
  },
];

/**
 * Strips HTML tags, script/style blocks, and dangerous URI schemes so stored
 * page content is safe plain/structured text.
 */
export function sanitizePageContent(raw, maxLen = 15000) {
  if (raw === null || raw === undefined) return "";
  let text = String(raw).replace(/\r\n/g, "\n");
  text = text.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
  text = text.replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "");
  text = text.replace(/<[^>]+>/g, "");
  text = text.replace(/(?:javascript|vbscript|data):/gi, "");
  return text.trim().slice(0, maxLen);
}

export function sanitizePlainText(raw, maxLen) {
  return sanitizePageContent(raw, maxLen).replace(/\n+/g, " ").trim();
}

export function slugifyPageTitle(title) {
  return String(title || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function normalizeStorePages(rawPages, shopSlug = "") {
  if (!Array.isArray(rawPages)) return [];
  return rawPages
    .filter((p) => p && typeof p === "object" && p.id && p.slug)
    .map((p, index) => ({
      id: String(p.id),
      title: sanitizePlainText(p.title || "Untitled Page", 120),
      slug: String(p.slug).trim().toLowerCase(),
      content: sanitizePageContent(p.content || ""),
      seoTitle: sanitizePlainText(p.seoTitle || "", 120),
      seoDescription: sanitizePlainText(p.seoDescription || "", 160),
      noIndex: Boolean(p.noIndex),
      status: STORE_PAGE_STATUSES.includes(String(p.status || "").toUpperCase())
        ? String(p.status).toUpperCase()
        : "DRAFT",
      templateId: String(p.templateId || "custom"),
      showInNav: Boolean(p.showInNav),
      sortOrder: Number.isFinite(Number(p.sortOrder)) ? Number(p.sortOrder) : index,
      publishedAt: p.publishedAt || null,
      createdAt: p.createdAt || null,
      updatedAt: p.updatedAt || null,
      url: shopSlug ? `/shop/${shopSlug}/pages/${String(p.slug).trim().toLowerCase()}` : null,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

export function validateStorePagePayload(input, existingPages = [], editingPageId = null) {
  const fieldErrors = {};
  const title = sanitizePlainText(input?.title || "", 120);
  const rawSlug = String(input?.slug || "")
    .trim()
    .toLowerCase();
  const content = sanitizePageContent(input?.content || "", 15000);
  const seoTitle = sanitizePlainText(input?.seoTitle || "", 120);
  const seoDescription = sanitizePlainText(input?.seoDescription || "", 160);
  const noIndex = Boolean(input?.noIndex);
  const status = String(input?.status || "DRAFT")
    .trim()
    .toUpperCase();
  const templateId = String(input?.templateId || "custom").trim().slice(0, 40) || "custom";
  const showInNav = Boolean(input?.showInNav);
  const sortOrder =
    input?.sortOrder !== undefined && input?.sortOrder !== null && input?.sortOrder !== ""
      ? Number(input.sortOrder)
      : existingPages.length;

  if (title.length < 2 || title.length > 120) {
    fieldErrors.title = "Page title must be between 2 and 120 characters.";
  }
  if (rawSlug.length < 2 || rawSlug.length > 80 || !PAGE_SLUG_REGEX.test(rawSlug)) {
    fieldErrors.slug = "Page slug must be 2-80 lowercase letters, numbers, or hyphens.";
  } else if (RESERVED_PAGE_SLUGS.has(rawSlug)) {
    fieldErrors.slug = `"${rawSlug}" is a reserved storefront route. Choose a different page slug.`;
  } else {
    const duplicate = existingPages.find(
      (p) => p.slug === rawSlug && p.id !== editingPageId
    );
    if (duplicate) {
      fieldErrors.slug = `Another page in this store already uses the slug "${rawSlug}".`;
    }
  }

  if (content.length < 1) {
    fieldErrors.content = "Page content cannot be empty.";
  }
  if (!STORE_PAGE_STATUSES.includes(status)) {
    fieldErrors.status = "Page status must be DRAFT or PUBLISHED.";
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 999) {
    fieldErrors.sortOrder = "Sort order must be an integer between 0 and 999.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: fieldErrors.slug?.includes("already uses") ? 409 : 422,
      code: fieldErrors.slug?.includes("already uses") ? "SLUG_TAKEN" : "VALIDATION_ERROR",
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      title,
      slug: rawSlug,
      content,
      seoTitle,
      seoDescription,
      noIndex,
      status,
      templateId,
      showInNav,
      sortOrder,
    },
  };
}

/**
 * Parses sanitized plain/markdown-like content into safe structured blocks
 * for React rendering without dangerouslySetInnerHTML.
 */
export function parseSafePageBlocks(content) {
  const safe = sanitizePageContent(content);
  if (!safe) return [];
  const lines = safe.split("\n");
  const blocks = [];
  let listBuffer = [];

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push({ type: "list", items: listBuffer });
      listBuffer = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith("## ")) {
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flushList();
      blocks.push({ type: "h1", text: line.slice(2).trim() });
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      listBuffer.push(line.slice(2).trim());
    } else {
      flushList();
      blocks.push({ type: "p", text: line });
    }
  }
  flushList();
  return blocks;
}
