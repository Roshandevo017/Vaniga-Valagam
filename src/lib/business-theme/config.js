export const STORE_THEME_PRESETS = {
  minimal: {
    id: "minimal",
    name: "Luxury Minimal",
    tagline: "Editorial boutique & refined minimalism",
    description:
      "Warm ivory canvas, champagne accents, image-first borderless cards, and generous editorial whitespace.",
    primaryColor: "#242421",
    secondaryColor: "#b79b69",
    canvasColor: "#faf8f3",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#ede6db",
    mutedColor: "#a39888",
    fontFamily: "serif",
    buttonStyle: "outline",
    buttonRadius: "sharp",
    cardStyle: "flat",
    cardRadius: "sharp",
    headerStyle: "minimal",
    imageRatio: "portrait",
  },
  classic: {
    id: "classic",
    name: "Modern Marketplace",
    tagline: "High-discovery retail & practical shopping",
    description:
      "Crisp marketplace canvas with deep forest accents, soft sage highlights, prominent search, and balanced product cards.",
    primaryColor: "#173b31",
    secondaryColor: "#e5a64b",
    canvasColor: "#f6f7f4",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#e4ede3",
    mutedColor: "#626d65",
    fontFamily: "inter",
    buttonStyle: "solid",
    buttonRadius: "rounded",
    cardStyle: "elevated",
    cardRadius: "rounded",
    headerStyle: "standard",
    imageRatio: "square",
  },
  boutique: {
    id: "boutique",
    name: "Contemporary Fashion & Lifestyle",
    tagline: "Editorial magazine & image-led curation",
    description:
      "Warm white canvas, muted blush and deep burgundy tones, portrait photography, color swatches, and asymmetric editorial rhythm.",
    primaryColor: "#56343d",
    secondaryColor: "#282526",
    canvasColor: "#faf8f5",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#e8d8d2",
    mutedColor: "#756a66",
    fontFamily: "serif",
    buttonStyle: "outline",
    buttonRadius: "sharp",
    cardStyle: "flat",
    cardRadius: "sharp",
    headerStyle: "centered",
    imageRatio: "portrait",
  },
  modern: {
    id: "modern",
    name: "Technology & Electronics",
    tagline: "Precision retail & specification clarity",
    description:
      "Cool light canvas, graphite and deep emerald precision, structured categories, RAM/storage/color pills, and comparison focus.",
    primaryColor: "#124c3c",
    secondaryColor: "#202925",
    canvasColor: "#f4f6f5",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#dce7e1",
    mutedColor: "#55625c",
    fontFamily: "inter",
    buttonStyle: "solid",
    buttonRadius: "rounded",
    cardStyle: "bordered",
    cardRadius: "rounded",
    headerStyle: "standard",
    imageRatio: "square",
  },
  vibrant: {
    id: "vibrant",
    name: "Vibrant Contemporary Retail",
    tagline: "Expressive typography & energetic commerce",
    description:
      "Warm cream canvas with terracotta, soft peach, and olive accents, bold promotional blocks, and modern pill interactions.",
    primaryColor: "#b95e40",
    secondaryColor: "#657451",
    canvasColor: "#fff8ee",
    surfaceColor: "#ffffff",
    surfaceAltColor: "#f3d8c7",
    mutedColor: "#666257",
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
  themeId: "classic",
  primaryColor: "#173b31",
  secondaryColor: "#e5a64b",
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
    themeId: src.themeId || base.themeId,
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

  const themeId = String(merged.themeId || "classic").trim();
  if (!STORE_THEME_PRESETS[themeId]) {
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
