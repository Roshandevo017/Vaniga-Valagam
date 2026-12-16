import {
  DEFAULT_STORE_DESIGN,
  FONT_FAMILY_OPTIONS,
  mergeStoreDesign,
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
  minimal: {
    bg: "#faf8f3",
    surface: "#ffffff",
    surfaceAlt: "#ede6db",
    ink: "#242421",
    inkMuted: "#6f685c",
    border: "#e3dccf",
    borderStrong: "#cfc5b4",
    accentSoft: "#f3ece1",
    displayFont: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  },
  classic: {
    bg: "#f6f7f4",
    surface: "#ffffff",
    surfaceAlt: "#e4ede3",
    ink: "#17241e",
    inkMuted: "#5e6a63",
    border: "#dfe5dd",
    borderStrong: "#c5d0c4",
    accentSoft: "#e4ede3",
    displayFont: "var(--font-manrope), 'Plus Jakarta Sans Variable', system-ui, sans-serif",
  },
  boutique: {
    bg: "#faf8f5",
    surface: "#ffffff",
    surfaceAlt: "#e8d8d2",
    ink: "#282526",
    inkMuted: "#6f6566",
    border: "#e4dcd6",
    borderStrong: "#d0c4bc",
    accentSoft: "#f4e9e5",
    displayFont: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  },
  modern: {
    bg: "#f4f6f5",
    surface: "#ffffff",
    surfaceAlt: "#dce7e1",
    ink: "#202925",
    inkMuted: "#55625c",
    border: "#d8e1dc",
    borderStrong: "#bcc9c2",
    accentSoft: "#e4eee9",
    displayFont: "var(--font-manrope), var(--font-geist), system-ui, sans-serif",
  },
  vibrant: {
    bg: "#fff8ee",
    surface: "#ffffff",
    surfaceAlt: "#f3d8c7",
    ink: "#292923",
    inkMuted: "#6b6558",
    border: "#ecdcc8",
    borderStrong: "#dcc2a6",
    accentSoft: "#fbeee3",
    displayFont: "var(--font-manrope), 'Plus Jakarta Sans Variable', system-ui, sans-serif",
  },
};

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

/**
 * Produces scoped CSS custom properties for a business storefront container (.vv-store).
 * Never mutates :root or unrelated dashboard/admin themes.
 */
export function resolveStorefrontCssVars(rawDesign) {
  const design = mergeStoreDesign(DEFAULT_STORE_DESIGN, rawDesign);
  const preset = STORE_THEME_PRESETS[design.themeId] || STORE_THEME_PRESETS.classic;
  const palette = THEME_PALETTES[design.themeId] || THEME_PALETTES.classic;
  const fontEntry =
    FONT_FAMILY_OPTIONS.find((f) => f.id === design.typography.fontFamily) ||
    FONT_FAMILY_OPTIONS[0];

  const primary = design.primaryColor || preset.primaryColor || DEFAULT_STORE_DESIGN.primaryColor;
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
        : palette.displayFont;

  return {
    "--blue": primary,
    "--color-primary": primary,
    "--color-accent": primary,
    "--color-brand-500": primary,
    "--color-brand-600": primary,
    "--color-brand-700": secondary,
    "--color-primary-hover": secondary,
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
  minimal: {
    id: "minimal",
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
  classic: {
    id: "classic",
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
  boutique: {
    id: "boutique",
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
  modern: {
    id: "modern",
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
  vibrant: {
    id: "vibrant",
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

export function getThemeLayoutProfile(themeId = "classic") {
  return THEME_LAYOUT_PROFILES[themeId] || THEME_LAYOUT_PROFILES.classic;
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
