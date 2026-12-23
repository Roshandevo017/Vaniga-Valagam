import {
  DEFAULT_STORE_DESIGN,
  FONT_FAMILY_OPTIONS,
  mergeStoreDesign,
  resolveCanonicalThemeId,
  STORE_THEME_PRESETS,
} from "./config.js";

const BUTTON_RADIUS_MAP = {
  sharp: "4px",
  rounded: "12px",
  pill: "9999px",
};

const CARD_RADIUS_MAP = {
  sharp: "4px",
  rounded: "14px",
  soft: "22px",
};

const THEME_PALETTES = {
  aurelia: {
    bg: "#faf7f0",
    surface: "#ffffff",
    surfaceAlt: "#efe9dc",
    ink: "#1e1d1b",
    inkMuted: "#787166",
    border: "#e4ddd0",
    borderStrong: "#cfc3ae",
    accentSoft: "#f5efe3",
    displayFont: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  },
  nexora: {
    bg: "#f5f7fa",
    surface: "#ffffff",
    surfaceAlt: "#e8eef7",
    ink: "#121826",
    inkMuted: "#5c667a",
    border: "#dde3ed",
    borderStrong: "#c2ccdc",
    accentSoft: "#eaf0fb",
    displayFont: "var(--font-manrope), 'Plus Jakarta Sans Variable', system-ui, sans-serif",
  },
  velora: {
    bg: "#faf7f4",
    surface: "#ffffff",
    surfaceAlt: "#efe3dc",
    ink: "#241f21",
    inkMuted: "#736669",
    border: "#e8ded8",
    borderStrong: "#d4c3ba",
    accentSoft: "#f5ebe5",
    displayFont: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  },
  techvant: {
    bg: "#f3f6f8",
    surface: "#ffffff",
    surfaceAlt: "#dff0ee",
    ink: "#161e24",
    inkMuted: "#54616b",
    border: "#d8e2e6",
    borderStrong: "#bccbd1",
    accentSoft: "#e6f4f2",
    displayFont: "var(--font-manrope), var(--font-geist), system-ui, sans-serif",
  },
  popmart: {
    bg: "#fff9f2",
    surface: "#ffffff",
    surfaceAlt: "#fce5d8",
    ink: "#1f1d2b",
    inkMuted: "#66606d",
    border: "#f0dfd2",
    borderStrong: "#e0c4ae",
    accentSoft: "#fdf0e7",
    displayFont: "var(--font-manrope), 'Plus Jakarta Sans Variable', system-ui, sans-serif",
  },
};

const DARK_THEME_PALETTES = {
  aurelia: {
    bg: "#141210",
    surface: "#1d1a16",
    surfaceAlt: "#26221c",
    ink: "#f5efe3",
    inkMuted: "#b6ab99",
    border: "#332e26",
    borderStrong: "#4a4236",
    accentSoft: "#2b2419",
    primaryOverride: "#d4b475",
    displayFont: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  },
  nexora: {
    bg: "#0b1120",
    surface: "#111a2e",
    surfaceAlt: "#1a2640",
    ink: "#f1f5f9",
    inkMuted: "#94a3b8",
    border: "#22304c",
    borderStrong: "#33476b",
    accentSoft: "#162647",
    primaryOverride: "#60a5fa",
    displayFont: "var(--font-manrope), 'Plus Jakarta Sans Variable', system-ui, sans-serif",
  },
  velora: {
    bg: "#171114",
    surface: "#22191e",
    surfaceAlt: "#2e2228",
    ink: "#f7eff2",
    inkMuted: "#bfa8b1",
    border: "#3a2b32",
    borderStrong: "#523c47",
    accentSoft: "#33202a",
    primaryOverride: "#d99bb3",
    displayFont: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  },
  techvant: {
    bg: "#0b1215",
    surface: "#121d22",
    surfaceAlt: "#192930",
    ink: "#e6f2f5",
    inkMuted: "#8ea8b0",
    border: "#21363f",
    borderStrong: "#314d59",
    accentSoft: "#102e32",
    primaryOverride: "#2dd4bf",
    displayFont: "var(--font-manrope), var(--font-geist), system-ui, sans-serif",
  },
  popmart: {
    bg: "#17131a",
    surface: "#221c27",
    surfaceAlt: "#2e2534",
    ink: "#fff5ee",
    inkMuted: "#c2b3c9",
    border: "#3c3142",
    borderStrong: "#54435c",
    accentSoft: "#362220",
    primaryOverride: "#ff7f63",
    displayFont: "var(--font-manrope), 'Plus Jakarta Sans Variable', system-ui, sans-serif",
  },
};

export const DEFAULT_STORE_COLOR_MODE = {
  aurelia: "light",
  nexora: "light",
  velora: "light",
  techvant: "dark",
  popmart: "light",
};

export function getStoreDefaultColorMode(themeId = "nexora") {
  const canonical = resolveCanonicalThemeId(themeId, "nexora");
  return DEFAULT_STORE_COLOR_MODE[canonical] || "light";
}

const HEADING_SCALE_PX = {
  compact: "0.9",
  balanced: "1",
  bold: "1.12",
};

const BODY_SIZE_PX = {
  sm: "13.5px",
  md: "14.5px",
  lg: "15.5px",
};

function getReadableTextOnColor(hexColor) {
  const hex = String(hexColor || "").trim().replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return "#ffffff";
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.45 ? "#111827" : "#ffffff";
}

/**
 * Produces scoped CSS custom properties for a business storefront container (.vv-store / .discover).
 * Never mutates :root or unrelated dashboard/admin themes.
 */
export function resolveStorefrontCssVars(rawDesign, colorMode = "light") {
  const design = mergeStoreDesign(DEFAULT_STORE_DESIGN, rawDesign);
  const preset = STORE_THEME_PRESETS[design.themeId] || STORE_THEME_PRESETS.nexora;
  const isDark = colorMode === "dark";
  const palette = isDark
    ? DARK_THEME_PALETTES[design.themeId] || DARK_THEME_PALETTES.nexora
    : THEME_PALETTES[design.themeId] || THEME_PALETTES.nexora;
  const fontEntry =
    FONT_FAMILY_OPTIONS.find((f) => f.id === design.typography.fontFamily) ||
    FONT_FAMILY_OPTIONS[0];

  const primary = isDark
    ? palette.primaryOverride || design.primaryColor || preset.primaryColor || DEFAULT_STORE_DESIGN.primaryColor
    : design.primaryColor || preset.primaryColor || DEFAULT_STORE_DESIGN.primaryColor;
  const secondary = design.secondaryColor || preset.secondaryColor || DEFAULT_STORE_DESIGN.secondaryColor;
  const btnRadius = BUTTON_RADIUS_MAP[design.components.buttonRadius] || "12px";
  const cardRadius = CARD_RADIUS_MAP[design.components.cardRadius] || "14px";
  const headingScale = HEADING_SCALE_PX[design.typography.headingScale] || "1";
  const bodySize = BODY_SIZE_PX[design.typography.bodySize] || "14.5px";
  const displayFont =
    design.typography.fontFamily === "serif"
      ? FONT_FAMILY_OPTIONS.find((f) => f.id === "serif")?.css || palette.displayFont
      : design.typography.fontFamily === "mono"
        ? FONT_FAMILY_OPTIONS.find((f) => f.id === "mono")?.css || palette.displayFont
        : design.typography.fontFamily === "sans" || design.typography.fontFamily === "inter"
          ? fontEntry.css
          : palette.displayFont;

  const primaryContrastText = getReadableTextOnColor(primary);
  const secondaryContrastText = getReadableTextOnColor(secondary);
  const cardBg =
    design.productCard.cardStyle === "flat"
      ? palette.surfaceAlt
      : palette.surface;
  const buttonBg =
    design.components.buttonStyle === "outline"
      ? "transparent"
      : design.components.buttonStyle === "soft"
        ? `${primary}1c`
        : primary;
  const buttonText =
    design.components.buttonStyle === "solid" ? primaryContrastText : primary;

  return {
    "--blue": primary,
    "--color-primary": primary,
    "--color-on-primary": primaryContrastText,
    "--color-accent": primary,
    "--color-brand-500": primary,
    "--color-brand-600": primary,
    "--color-brand-700": secondary,
    "--color-primary-hover": secondary,
    "--color-background": palette.bg,
    "--color-surface": palette.surface,
    "--color-surface-muted": palette.surfaceAlt,
    "--color-ink": palette.ink,
    "--color-ink-muted": palette.inkMuted,
    "--color-border": palette.border,
    "--color-border-strong": palette.borderStrong,
    "--color-control-border": palette.borderStrong,
    "--vv-store-secondary": secondary,
    "--vv-store-bg": palette.bg,
    "--vv-store-surface": palette.surface,
    "--vv-store-surface-alt": palette.surfaceAlt,
    "--vv-store-ink": palette.ink,
    "--vv-store-ink-muted": palette.inkMuted,
    "--vv-store-border": palette.border,
    "--vv-store-border-strong": palette.borderStrong,
    "--vv-store-accent-soft": palette.accentSoft,
    "--vv-heading-scale": headingScale,
    "--vv-body-size": bodySize,
    "--store-primary": primary,
    "--store-primary-text": primaryContrastText,
    "--store-secondary": secondary,
    "--store-secondary-text": secondaryContrastText,
    "--store-accent": primary,
    "--store-background": palette.bg,
    "--store-surface": palette.surface,
    "--store-surface-alt": palette.surfaceAlt,
    "--store-card": cardBg,
    "--store-heading": palette.ink,
    "--store-text": palette.ink,
    "--store-muted": palette.inkMuted,
    "--store-border": palette.border,
    "--store-border-strong": palette.borderStrong,
    "--store-button": buttonBg,
    "--store-button-text": buttonText,
    "--store-radius": cardRadius,
    "--store-button-radius": btnRadius,
    "--store-font-heading": displayFont,
    "--store-font-body": fontEntry.css,
    "--sans": fontEntry.css,
    "--font-sans": fontEntry.css,
    "--font-display": displayFont,
    "--radius-control": btnRadius,
    "--radius-card": cardRadius,
    "--radius-xl": cardRadius,
    fontFamily: fontEntry.css,
  };
}

const THEME_LAYOUT_PROFILES = {
  aurelia: {
    id: "aurelia",
    headerVariant: "minimal",
    heroStyle: "editorial",
    categoryStyle: "strip",
    cardStyle: "image-first",
    listingMode: "editorial-grid",
    promoStyle: "quiet",
    pdpStyle: "editorial",
    isEditorial: true,
    useGridForFeatured: true,
    showSpecPills: false,
    showColorSwatches: true,
  },
  nexora: {
    id: "nexora",
    headerVariant: "marketplace",
    heroStyle: "promotional",
    categoryStyle: "discovery-grid",
    cardStyle: "balanced",
    listingMode: "dense-grid",
    promoStyle: "banner",
    pdpStyle: "marketplace",
    isEditorial: false,
    useGridForFeatured: false,
    showSpecPills: true,
    showColorSwatches: false,
  },
  velora: {
    id: "velora",
    headerVariant: "centered-editorial",
    heroStyle: "magazine",
    categoryStyle: "lookbook-portrait",
    cardStyle: "portrait-minimal",
    listingMode: "asymmetric-grid",
    promoStyle: "editorial-campaign",
    pdpStyle: "lookbook",
    isEditorial: true,
    useGridForFeatured: true,
    showSpecPills: false,
    showColorSwatches: true,
  },
  techvant: {
    id: "techvant",
    headerVariant: "structured-tech",
    heroStyle: "product-led",
    categoryStyle: "structured-tiles",
    cardStyle: "spec-card",
    listingMode: "spec-grid",
    promoStyle: "launch-strip",
    pdpStyle: "technical-specs",
    isEditorial: false,
    useGridForFeatured: true,
    showSpecPills: true,
    showColorSwatches: true,
  },
  popmart: {
    id: "popmart",
    headerVariant: "expressive",
    heroStyle: "bold-campaign",
    categoryStyle: "dynamic-blocks",
    cardStyle: "expressive-pill",
    listingMode: "energetic-grid",
    promoStyle: "bold-banner",
    pdpStyle: "contemporary",
    isEditorial: false,
    useGridForFeatured: false,
    showSpecPills: false,
    showColorSwatches: true,
  },
};

export function getThemeLayoutProfile(themeId = "nexora") {
  const canonical = resolveCanonicalThemeId(themeId, "nexora");
  return THEME_LAYOUT_PROFILES[canonical] || THEME_LAYOUT_PROFILES.nexora;
}

export function getStorefrontComponentClasses(rawDesign) {
  const design = mergeStoreDesign(DEFAULT_STORE_DESIGN, rawDesign);

  const buttonRadiusClass =
    design.components.buttonRadius === "pill"
      ? "rounded-full"
      : design.components.buttonRadius === "sharp"
        ? "rounded-sm"
        : "rounded-xl";

  const cardRadiusClass =
    design.components.cardRadius === "soft"
      ? "rounded-3xl"
      : design.components.cardRadius === "sharp"
        ? "rounded-md"
        : "rounded-2xl";

  const cardSurfaceClass =
    design.productCard.cardStyle === "flat"
      ? "border border-transparent bg-surface-muted/60 shadow-none"
      : design.productCard.cardStyle === "bordered"
        ? "border border-border-strong bg-surface shadow-none"
        : "border border-border bg-surface shadow-[var(--shadow-card)]";

  const imageAspectClass =
    design.productCard.imageRatio === "portrait"
      ? "aspect-[3/4]"
      : design.productCard.imageRatio === "landscape"
        ? "aspect-[4/3]"
        : "aspect-square";

  return {
    buttonRadiusClass,
    cardRadiusClass,
    cardSurfaceClass,
    imageAspectClass,
    buttonStyle: design.components.buttonStyle,
  };
}
