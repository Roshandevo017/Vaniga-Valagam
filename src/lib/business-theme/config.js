export const LEGACY_THEME_MAP = {
  minimal: "aurelia",
  classic: "nexora",
  boutique: "velora",
  modern: "techvant",
  vibrant: "popmart",
};

export function resolveCanonicalThemeId(themeId, fallback = "nexora") {
  const raw = String(themeId || "").trim().toLowerCase();
  if (STORE_THEME_PRESETS[raw]) return raw;
  if (LEGACY_THEME_MAP[raw]) return LEGACY_THEME_MAP[raw];
  return fallback;
}

export const STORE_THEME_PRESETS = {
  aurelia: {
    id: "aurelia",
    name: "AURELIA",
    tagline: "Luxury Editorial & Atelier Commerce",
    description:
      "Ivory, warm white, muted gold, and charcoal with cinematic editorial hero, portrait cards, and quiet storytelling.",
    primaryColor: "#1e1d1b",
    secondaryColor: "#b89758",
    canvasColor: "#faf7f0",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#efe9dc",
    mutedColor: "#787166",
    fontFamily: "serif",
    buttonStyle: "outline",
    buttonRadius: "sharp",
    cardStyle: "flat",
    cardRadius: "sharp",
    headerStyle: "minimal",
    imageRatio: "portrait",
  },
  nexora: {
    id: "nexora",
    name: "NEXORA",
    tagline: "High-Efficiency Modern Marketplace",
    description:
      "Deep charcoal, crisp white, and electric cobalt accents with search-centric header, structured category bar, and deal-ready grids.",
    primaryColor: "#121826",
    secondaryColor: "#2563eb",
    canvasColor: "#f5f7fa",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#e8eef7",
    mutedColor: "#5c667a",
    fontFamily: "inter",
    buttonStyle: "solid",
    buttonRadius: "rounded",
    cardStyle: "elevated",
    cardRadius: "rounded",
    headerStyle: "standard",
    imageRatio: "square",
  },
  velora: {
    id: "velora",
    name: "VELORA",
    tagline: "Fashion Editorial & Lifestyle Magazine",
    description:
      "Soft stone neutrals, blush, and deep plum with asymmetric lookbook compositions, large photography, and swatch-first cards.",
    primaryColor: "#4a2535",
    secondaryColor: "#241f21",
    canvasColor: "#faf7f4",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#efe3dc",
    mutedColor: "#736669",
    fontFamily: "serif",
    buttonStyle: "outline",
    buttonRadius: "sharp",
    cardStyle: "flat",
    cardRadius: "sharp",
    headerStyle: "centered",
    imageRatio: "portrait",
  },
  techvant: {
    id: "techvant",
    name: "TECHVANT",
    tagline: "Precision Technology & Electronics",
    description:
      "Graphite, cool white, and precision teal accents with structured technical hierarchy, RAM/storage/color pills, and comparison focus.",
    primaryColor: "#161e24",
    secondaryColor: "#0d9488",
    canvasColor: "#f3f6f8",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#dff0ee",
    mutedColor: "#54616b",
    fontFamily: "inter",
    buttonStyle: "solid",
    buttonRadius: "rounded",
    cardStyle: "bordered",
    cardRadius: "rounded",
    headerStyle: "standard",
    imageRatio: "square",
  },
  popmart: {
    id: "popmart",
    name: "POPMART",
    tagline: "Vibrant Contemporary Retail",
    description:
      "Warm cream canvas with coral-terracotta and mustard accents, geometric campaign blocks, and expressive pill interactions.",
    primaryColor: "#e85d3f",
    secondaryColor: "#1f1d2b",
    canvasColor: "#fff9f2",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#fce5d8",
    mutedColor: "#66606d",
    fontFamily: "sans",
    buttonStyle: "solid",
    buttonRadius: "pill",
    cardStyle: "elevated",
    cardRadius: "soft",
    headerStyle: "standard",
    imageRatio: "square",
  },
};

export const FONT_FAMILY_OPTIONS = [
  { id: "sans", label: "Contemporary Sans (Manrope / Geist)", css: "var(--font-geist), 'Plus Jakarta Sans Variable', system-ui, sans-serif" },
  { id: "inter", label: "Precision Geometric (Geist / Sans)", css: "var(--font-geist), 'Inter', system-ui, -apple-system, sans-serif" },
  { id: "serif", label: "Editorial Serif (Georgia / Baskerville)", css: "Georgia, 'Iowan Old Style', 'Times New Roman', serif" },
  { id: "mono", label: "Technical Mono (Geist Mono / Mono)", css: "var(--font-geist-mono), 'JetBrains Mono Variable', ui-monospace, monospace" },
];

export const HEADING_SCALE_OPTIONS = ["compact", "balanced", "bold"];
export const BODY_SIZE_OPTIONS = ["sm", "md", "lg"];
export const HEADER_STYLE_OPTIONS = ["standard", "centered", "minimal"];
export const CARD_STYLE_OPTIONS = ["elevated", "bordered", "flat"];
export const IMAGE_RATIO_OPTIONS = ["square", "portrait", "landscape"];
export const BUTTON_STYLE_OPTIONS = ["solid", "outline", "soft"];
export const RADIUS_OPTIONS = ["sharp", "rounded", "pill"];
export const CARD_RADIUS_OPTIONS = ["sharp", "rounded", "soft"];

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_STORE_DESIGN = {
  themeId: "nexora",
  primaryColor: "#121826",
  secondaryColor: "#2563eb",
  typography: {
    fontFamily: "inter",
    headingScale: "balanced",
    bodySize: "md",
  },
  header: {
    style: "standard",
    showSearch: true,
    showAnnouncementBar: false,
    announcementText: "",
    stickyHeader: true,
  },
  footer: {
    showFooter: true,
    footerText: "",
    showContactInfo: true,
    showOperatingHours: true,
  },
  homepageSections: {
    heroBanner: {
      enabled: true,
      title: "",
      subtitle: "",
      ctaLabel: "Shop Now",
    },
    featuredCategories: {
      enabled: true,
      title: "Shop by Category",
    },
    featuredProducts: {
      enabled: true,
      title: "Featured Products",
      maxItems: 12,
    },
    storeHighlights: {
      enabled: true,
    },
    aboutStore: {
      enabled: true,
    },
  },
  productCard: {
    layout: 'grid',
    columnsDesktop: 3,
    imageRatio: "square",
    showCategory: true,
    showStockBadge: true,
    showDescription: false,
    cardStyle: "elevated",
  },
  components: {
    buttonStyle: "solid",
    buttonRadius: "rounded",
    cardRadius: "rounded",
  },
  branding: {
    logoUrl: "",
    faviconUrl: "",
  },
};

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).trim().slice(0, maxLen);
}

function isValidSafeUrl(value) {
  if (!value) return true;
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function mergeStoreDesign(base = DEFAULT_STORE_DESIGN, overrides = {}) {
  const src = overrides && typeof overrides === "object" ? overrides : {};
  return {
    themeId: resolveCanonicalThemeId(src.themeId || base.themeId, "nexora"),
    primaryColor: src.primaryColor || base.primaryColor,
    secondaryColor: src.secondaryColor || base.secondaryColor,
    typography: {
      ...base.typography,
      ...(src.typography || {}),
    },
    header: {
      ...base.header,
      ...(src.header || {}),
    },
    footer: {
      ...base.footer,
      ...(src.footer || {}),
    },
    homepageSections: {
      heroBanner: {
        ...base.homepageSections.heroBanner,
        ...(src.homepageSections?.heroBanner || {}),
      },
      featuredCategories: {
        ...base.homepageSections.featuredCategories,
        ...(src.homepageSections?.featuredCategories || {}),
      },
      featuredProducts: {
        ...base.homepageSections.featuredProducts,
        ...(src.homepageSections?.featuredProducts || {}),
      },
      storeHighlights: {
        ...base.homepageSections.storeHighlights,
        ...(src.homepageSections?.storeHighlights || {}),
      },
      aboutStore: {
        ...base.homepageSections.aboutStore,
        ...(src.homepageSections?.aboutStore || {}),
      },
    },
    productCard: {
      ...base.productCard,
      ...(src.productCard || {}),
    },
    components: {
      ...base.components,
      ...(src.components || {}),
    },
    branding: {
      ...base.branding,
      ...(src.branding || {}),
    },
  };
}

export function validateStoreDesignPayload(input) {
  const fieldErrors = {};
  const merged = mergeStoreDesign(DEFAULT_STORE_DESIGN, input);

  const themeId = resolveCanonicalThemeId(merged.themeId, "");
  if (!themeId || !STORE_THEME_PRESETS[themeId]) {
    fieldErrors.themeId = "Select a valid store theme preset.";
  }

  const primaryColor = String(merged.primaryColor || "").trim();
  if (!HEX_COLOR_REGEX.test(primaryColor)) {
    fieldErrors.primaryColor = "Primary color must be a valid 6-digit hex color (e.g. #0b4fff).";
  }

  const secondaryColor = String(merged.secondaryColor || "").trim();
  if (!HEX_COLOR_REGEX.test(secondaryColor)) {
    fieldErrors.secondaryColor = "Secondary color must be a valid 6-digit hex color (e.g. #232323).";
  }

  const fontFamily = String(merged.typography?.fontFamily || "sans").trim();
  if (!FONT_FAMILY_OPTIONS.some((f) => f.id === fontFamily)) {
    fieldErrors["typography.fontFamily"] = "Select a supported font family.";
  }

  const headingScale = String(merged.typography?.headingScale || "balanced").trim();
  if (!HEADING_SCALE_OPTIONS.includes(headingScale)) {
    fieldErrors["typography.headingScale"] = "Select a valid heading scale.";
  }

  const bodySize = String(merged.typography?.bodySize || "md").trim();
  if (!BODY_SIZE_OPTIONS.includes(bodySize)) {
    fieldErrors["typography.bodySize"] = "Select a valid body font size.";
  }

  const headerStyle = String(merged.header?.style || "standard").trim();
  if (!HEADER_STYLE_OPTIONS.includes(headerStyle)) {
    fieldErrors["header.style"] = "Select a valid header layout style.";
  }

  const announcementText = cleanText(merged.header?.announcementText, 140);
  const footerText = cleanText(merged.footer?.footerText, 240);

  const heroTitle = cleanText(merged.homepageSections?.heroBanner?.title, 120);
  const heroSubtitle = cleanText(merged.homepageSections?.heroBanner?.subtitle, 240);
  const heroCtaLabel = cleanText(merged.homepageSections?.heroBanner?.ctaLabel, 40) || "Shop Now";
  const featuredCategoriesTitle =
    cleanText(merged.homepageSections?.featuredCategories?.title, 80) || "Shop by Category";
  const featuredProductsTitle =
    cleanText(merged.homepageSections?.featuredProducts?.title, 80) || "Featured Products";
  const maxItems = Number(merged.homepageSections?.featuredProducts?.maxItems ?? 12);
  if (!Number.isInteger(maxItems) || maxItems < 4 || maxItems > 48) {
    fieldErrors["homepageSections.featuredProducts.maxItems"] =
      "Featured products count must be between 4 and 48.";
  }

  const columnsDesktop = Number(merged.productCard?.columnsDesktop ?? 3);
  if (![3, 4].includes(columnsDesktop)) {
    fieldErrors["productCard.columnsDesktop"] = "Desktop grid columns must be 3 or 4.";
  }

  const imageRatio = String(merged.productCard?.imageRatio || "square").trim();
  if (!IMAGE_RATIO_OPTIONS.includes(imageRatio)) {
    fieldErrors["productCard.imageRatio"] = "Select a valid product image aspect ratio.";
  }

  const cardStyle = String(merged.productCard?.cardStyle || "elevated").trim();
  if (!CARD_STYLE_OPTIONS.includes(cardStyle)) {
    fieldErrors["productCard.cardStyle"] = "Select a valid product card style.";
  }

  const buttonStyle = String(merged.components?.buttonStyle || "solid").trim();
  if (!BUTTON_STYLE_OPTIONS.includes(buttonStyle)) {
    fieldErrors["components.buttonStyle"] = "Select a valid button style.";
  }

  const buttonRadius = String(merged.components?.buttonRadius || "rounded").trim();
  if (!RADIUS_OPTIONS.includes(buttonRadius)) {
    fieldErrors["components.buttonRadius"] = "Select a valid button corner radius.";
  }

  const cardRadius = String(merged.components?.cardRadius || "rounded").trim();
  if (!CARD_RADIUS_OPTIONS.includes(cardRadius)) {
    fieldErrors["components.cardRadius"] = "Select a valid card corner radius.";
  }

  const logoUrl = cleanText(merged.branding?.logoUrl, 500);
  if (logoUrl && !isValidSafeUrl(logoUrl)) {
    fieldErrors["branding.logoUrl"] = "Logo URL must start with http://, https://, or /.";
  }

  const faviconUrl = cleanText(merged.branding?.faviconUrl, 500);
  if (faviconUrl && !isValidSafeUrl(faviconUrl)) {
    fieldErrors["branding.faviconUrl"] = "Favicon URL must start with http://, https://, or /.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      message: Object.values(fieldErrors)[0],
    };
  }

  return {
    ok: true,
    data: {
      themeId,
      primaryColor: primaryColor.toLowerCase(),
      secondaryColor: secondaryColor.toLowerCase(),
      typography: {
        fontFamily,
        headingScale,
        bodySize,
      },
      header: {
        style: headerStyle,
        showSearch: Boolean(merged.header?.showSearch),
        showAnnouncementBar: Boolean(merged.header?.showAnnouncementBar),
        announcementText,
        stickyHeader: Boolean(merged.header?.stickyHeader),
      },
      footer: {
        showFooter: Boolean(merged.footer?.showFooter),
        footerText,
        showContactInfo: Boolean(merged.footer?.showContactInfo),
        showOperatingHours: Boolean(merged.footer?.showOperatingHours),
      },
      homepageSections: {
        heroBanner: {
          enabled: Boolean(merged.homepageSections?.heroBanner?.enabled),
          title: heroTitle,
          subtitle: heroSubtitle,
          ctaLabel: heroCtaLabel,
        },
        featuredCategories: {
          enabled: Boolean(merged.homepageSections?.featuredCategories?.enabled),
          title: featuredCategoriesTitle,
        },
        featuredProducts: {
          enabled: Boolean(merged.homepageSections?.featuredProducts?.enabled),
          title: featuredProductsTitle,
          maxItems,
        },
        storeHighlights: {
          enabled: Boolean(merged.homepageSections?.storeHighlights?.enabled),
        },
        aboutStore: {
          enabled: Boolean(merged.homepageSections?.aboutStore?.enabled),
        },
      },
      productCard: {
        layout: merged.productCard?.layout === 'list' ? 'list' : 'grid',
        columnsDesktop,
        imageRatio,
        showCategory: Boolean(merged.productCard?.showCategory),
        showStockBadge: Boolean(merged.productCard?.showStockBadge),
        showDescription: Boolean(merged.productCard?.showDescription),
        cardStyle,
      },
      components: {
        buttonStyle,
        buttonRadius,
        cardRadius,
      },
      branding: {
        logoUrl,
        faviconUrl,
      },
    },
  };
}
