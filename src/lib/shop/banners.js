export const BANNER_PLACEMENTS = [
  { id: "HERO_CAROUSEL", label: "Hero Carousel (Top)" },
  { id: "TOP_STRIP", label: "Top Promotional Strip" },
  { id: "CATEGORY_HEADER", label: "Above Categories" },
  { id: "MID_PAGE", label: "Mid-Page Feature" },
];

const PLACEMENT_IDS = new Set(BANNER_PLACEMENTS.map((p) => p.id));
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, " ").replace(/\n+/g, " ").trim().slice(0, maxLen);
}

export function isValidSafeBannerUrl(value) {
  if (!value) return true;
  const trimmed = String(value).trim();
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeAssociatedProductIds(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const list = [];
  for (const item of raw) {
    const id = String(item || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    list.push(id.slice(0, 64));
    if (list.length >= 6) break;
  }
  return list;
}

export function normalizeStoreBanners(rawBanners) {
  if (!Array.isArray(rawBanners)) return [];
  return rawBanners
    .filter((b) => b && typeof b === "object" && b.id && b.desktopImageUrl)
    .map((b, index) => ({
      index,
      banner: {
        id: String(b.id),
        title: cleanText(b.title || "Promotional Banner", 120),
        subtitle: cleanText(b.subtitle || "", 160),
        description: cleanText(b.description || "", 300),
        desktopImageUrl: cleanText(b.desktopImageUrl, 500),
        mobileImageUrl: cleanText(b.mobileImageUrl || "", 500),
        ctaText: cleanText(b.ctaText || "", 40),
        destinationUrl: cleanText(b.destinationUrl || "", 500),
        associatedProductIds: normalizeAssociatedProductIds(b.associatedProductIds),
        placement: PLACEMENT_IDS.has(b.placement) ? b.placement : "HERO_CAROUSEL",
        isActive: b.isActive !== false,
        startDate: ISO_DATE_REGEX.test(String(b.startDate || "")) ? String(b.startDate) : "",
        expiryDate: ISO_DATE_REGEX.test(String(b.expiryDate || "")) ? String(b.expiryDate) : "",
        sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : index,
        createdAt: b.createdAt || null,
        updatedAt: b.updatedAt || null,
      },
    }))
    .sort((a, b) => a.banner.sortOrder - b.banner.sortOrder || a.index - b.index)
    .map((entry) => entry.banner);
}

export function isBannerCurrentlyLive(banner, todayIsoDate) {
  if (!banner || !banner.isActive) return false;
  if (banner.startDate && todayIsoDate < banner.startDate) return false;
  if (banner.expiryDate && todayIsoDate > banner.expiryDate) return false;
  return true;
}

export function validateBannerPayload(input, existingBanners = []) {
  const fieldErrors = {};
  const title = cleanText(input?.title || "", 120);
  const subtitle = cleanText(input?.subtitle || "", 160);
  const description = cleanText(input?.description || "", 300);
  const desktopImageUrl = cleanText(input?.desktopImageUrl || "", 500);
  const mobileImageUrl = cleanText(input?.mobileImageUrl || "", 500);
  const ctaText = cleanText(input?.ctaText || "", 40);
  const destinationUrl = cleanText(input?.destinationUrl || "", 500);
  const associatedProductIds = normalizeAssociatedProductIds(input?.associatedProductIds);
  const placement = String(input?.placement || "HERO_CAROUSEL")
    .trim()
    .toUpperCase();
  const isActive = input?.isActive !== false;
  const startDate = cleanText(input?.startDate || "", 10);
  const expiryDate = cleanText(input?.expiryDate || "", 10);
  const sortOrder =
    input?.sortOrder !== undefined && input?.sortOrder !== null && input?.sortOrder !== ""
      ? Number(input.sortOrder)
      : existingBanners.length;

  if (title.length < 2 || title.length > 120) {
    fieldErrors.title = "Banner title must be between 2 and 120 characters.";
  }
  if (!desktopImageUrl) {
    fieldErrors.desktopImageUrl = "Desktop banner image is required.";
  } else if (!isValidSafeBannerUrl(desktopImageUrl)) {
    fieldErrors.desktopImageUrl = "Desktop image URL must start with http://, https://, or /.";
  }
  if (mobileImageUrl && !isValidSafeBannerUrl(mobileImageUrl)) {
    fieldErrors.mobileImageUrl = "Mobile image URL must start with http://, https://, or /.";
  }
  if (destinationUrl && !isValidSafeBannerUrl(destinationUrl)) {
    fieldErrors.destinationUrl = "Destination URL must start with http://, https://, or /.";
  }
  if (!PLACEMENT_IDS.has(placement)) {
    fieldErrors.placement = "Select a valid homepage banner placement.";
  }
  if (startDate && !ISO_DATE_REGEX.test(startDate)) {
    fieldErrors.startDate = "Start date must be in YYYY-MM-DD format.";
  }
  if (expiryDate && !ISO_DATE_REGEX.test(expiryDate)) {
    fieldErrors.expiryDate = "Expiry date must be in YYYY-MM-DD format.";
  }
  if (
    startDate &&
    expiryDate &&
    ISO_DATE_REGEX.test(startDate) &&
    ISO_DATE_REGEX.test(expiryDate) &&
    expiryDate < startDate
  ) {
    fieldErrors.expiryDate = "Expiry date must be on or after the start date.";
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 999) {
    fieldErrors.sortOrder = "Banner order must be an integer between 0 and 999.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      title,
      subtitle,
      description,
      desktopImageUrl,
      mobileImageUrl,
      ctaText,
      destinationUrl,
      associatedProductIds,
      placement,
      isActive,
      startDate,
      expiryDate,
      sortOrder,
    },
  };
}

export const MIN_CAROUSEL_INTERVAL_MS = 2000;
export const MAX_CAROUSEL_INTERVAL_MS = 15000;
export const DEFAULT_CAROUSEL_SETTINGS = {
  autoplay: true,
  intervalMs: 4000,
  transitionStyle: "slide",
};

export function normalizeCarouselSettings(raw = {}) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const numericInterval = Number(src.intervalMs);
  const clampedInterval = Number.isFinite(numericInterval)
    ? Math.min(MAX_CAROUSEL_INTERVAL_MS, Math.max(MIN_CAROUSEL_INTERVAL_MS, Math.round(numericInterval)))
    : DEFAULT_CAROUSEL_SETTINGS.intervalMs;
  const style = String(src.transitionStyle || "").trim().toLowerCase();
  return {
    autoplay: src.autoplay !== false,
    intervalMs: clampedInterval,
    transitionStyle: style === "fade" ? "fade" : "slide",
  };
}

export function getNextCarouselIndex(currentIndex = 0, step = 1, total = 0) {
  if (!Number.isFinite(total) || total <= 1) return 0;
  const safeCurrent = Number.isFinite(currentIndex) ? currentIndex : 0;
  const safeStep = Number.isFinite(step) ? step : 1;
  return (((safeCurrent + safeStep) % total) + total) % total;
}

export function shouldAutoAdvanceCarousel({
  bannerCount = 0,
  autoplay = true,
  isHovered = false,
  isFocused = false,
  isTabHidden = false,
  prefersReducedMotion = false,
} = {}) {
  if (Number(bannerCount) <= 1) return false;
  if (!autoplay) return false;
  if (isHovered || isFocused || isTabHidden || prefersReducedMotion) return false;
  return true;
}
