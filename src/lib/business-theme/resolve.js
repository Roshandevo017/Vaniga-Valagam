import {
  DEFAULT_STORE_DESIGN,
  FONT_FAMILY_OPTIONS,
  mergeStoreDesign,
} from "./config";

const BUTTON_RADIUS_MAP = {
  sharp: "4px",
  rounded: "12px",
  pill: "9999px",
};

const CARD_RADIUS_MAP = {
  sharp: "6px",
  rounded: "14px",
  soft: "22px",
};

/**
 * Produces scoped CSS custom properties for a business storefront container (.vv-store).
 * Never mutates :root or unrelated dashboard/admin themes.
 */
export function resolveStorefrontCssVars(rawDesign) {
  const design = mergeStoreDesign(DEFAULT_STORE_DESIGN, rawDesign);
  const fontEntry =
    FONT_FAMILY_OPTIONS.find((f) => f.id === design.typography.fontFamily) ||
    FONT_FAMILY_OPTIONS[0];

  const primary = design.primaryColor || DEFAULT_STORE_DESIGN.primaryColor;
  const secondary = design.secondaryColor || DEFAULT_STORE_DESIGN.secondaryColor;
  const btnRadius = BUTTON_RADIUS_MAP[design.components.buttonRadius] || "12px";
  const cardRadius = CARD_RADIUS_MAP[design.components.cardRadius] || "14px";

  return {
    "--blue": primary,
    "--color-primary": primary,
    "--color-accent": primary,
    "--color-brand-500": primary,
    "--color-brand-600": primary,
    "--color-brand-700": secondary,
    "--color-primary-hover": secondary,
    "--vv-store-secondary": secondary,
    "--sans": fontEntry.css,
    "--font-sans": fontEntry.css,
    "--radius-control": btnRadius,
    "--radius-card": cardRadius,
    "--radius-xl": cardRadius,
    fontFamily: fontEntry.css,
  };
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
