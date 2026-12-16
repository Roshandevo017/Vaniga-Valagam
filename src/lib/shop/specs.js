const ONLINE_SHOP_FEATURE_CODE = "ONLINE_SHOP";

function hasOnlineShopFeature(features = []) {
  return Array.isArray(features) && features.some((f) => {
    const norm = String(f || "").trim().toUpperCase();
    return norm === ONLINE_SHOP_FEATURE_CODE || norm.includes(ONLINE_SHOP_FEATURE_CODE);
  });
}

export const ALL_THEME_IDS = ["minimal", "classic", "boutique", "modern", "vibrant"];

export const DEFAULT_ONLINE_SHOP_SPECS = {
  location: {
    autoDetectNearest: true,
    allowManualBranchSwitch: true,
    showBranchMap: true,
  },
  themes: {
    allowedThemes: [...ALL_THEME_IDS],
    allowCustomColors: true,
  },
  branding: {
    allowCustomLogo: true,
    allowCustomBanners: true,
  },
  shopping: {
    allowCart: true,
    allowComparison: true,
    allowWishlist: true,
    allowReviews: true,
  },
  customerFeatures: {
    addressBook: true,
    giftDelivery: true,
    giftPackaging: false,
  },
  delivery: {
    allowHomeDelivery: true,
    allowStorePickup: true,
  },
  payments: {
    allowCod: true,
    allowMockOnline: true,
  },
  limits: {
    maxBanners: 12,
    maxCustomPages: 10,
  },
};

export function normalizeOnlineShopSpecs(raw = {}, planFeatures = null) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const allowedThemesRaw = Array.isArray(src.themes?.allowedThemes)
    ? src.themes.allowedThemes.filter((id) => ALL_THEME_IDS.includes(id))
    : ALL_THEME_IDS;

  const specs = {
    location: {
      autoDetectNearest: src.location?.autoDetectNearest !== false,
      allowManualBranchSwitch: src.location?.allowManualBranchSwitch !== false,
      showBranchMap: src.location?.showBranchMap !== false,
    },
    themes: {
      allowedThemes: allowedThemesRaw.length ? allowedThemesRaw : [...ALL_THEME_IDS],
      allowCustomColors: src.themes?.allowCustomColors !== false,
    },
    branding: {
      allowCustomLogo: src.branding?.allowCustomLogo !== false,
      allowCustomBanners: src.branding?.allowCustomBanners !== false,
    },
    shopping: {
      allowCart: src.shopping?.allowCart !== false,
      allowComparison: src.shopping?.allowComparison !== false,
      allowWishlist: src.shopping?.allowWishlist !== false,
      allowReviews: src.shopping?.allowReviews !== false,
    },
    customerFeatures: {
      addressBook: src.customerFeatures?.addressBook !== false,
      giftDelivery: src.customerFeatures?.giftDelivery !== false,
      giftPackaging: Boolean(src.customerFeatures?.giftPackaging),
    },
    delivery: {
      allowHomeDelivery: src.delivery?.allowHomeDelivery !== false,
      allowStorePickup: src.delivery?.allowStorePickup !== false,
    },
    payments: {
      allowCod: src.payments?.allowCod !== false,
      allowMockOnline: src.payments?.allowMockOnline !== false,
    },
    limits: {
      maxBanners: Math.min(50, Math.max(1, Number(src.limits?.maxBanners ?? 12) || 12)),
      maxCustomPages: Math.min(50, Math.max(1, Number(src.limits?.maxCustomPages ?? 10) || 10)),
    },
  };

  if (Array.isArray(planFeatures)) {
    const planHasOnlineShop = hasOnlineShopFeature(planFeatures);
    if (!planHasOnlineShop) {
      specs.shopping.allowCart = false;
      specs.customerFeatures.giftDelivery = false;
      specs.customerFeatures.addressBook = false;
    }
  }

  return specs;
}

export function validateOnlineShopSpecsPayload(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Specifications payload must be an object." };
  }
  const normalized = normalizeOnlineShopSpecs(input);
  if (normalized.themes.allowedThemes.length === 0) {
    return { ok: false, error: "At least one storefront theme must remain enabled." };
  }
  if (!Number.isInteger(normalized.limits.maxBanners) || normalized.limits.maxBanners < 1) {
    return { ok: false, error: "Max banners must be at least 1." };
  }
  if (!Number.isInteger(normalized.limits.maxCustomPages) || normalized.limits.maxCustomPages < 1) {
    return { ok: false, error: "Max custom pages must be at least 1." };
  }
  return { ok: true, data: normalized };
}
