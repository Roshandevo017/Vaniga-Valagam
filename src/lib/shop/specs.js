const ONLINE_SHOP_FEATURE_CODE = "ONLINE_SHOP";

function hasOnlineShopFeature(features = []) {
  return Array.isArray(features) && features.some((f) => {
    const norm = String(f || "").trim().toUpperCase();
    return norm === ONLINE_SHOP_FEATURE_CODE || norm.includes(ONLINE_SHOP_FEATURE_CODE);
  });
}

export const ALL_THEME_IDS = ["aurelia", "nexora", "velora", "techvant", "popmart"];

export const LEGACY_THEME_TO_CANONICAL = {
  minimal: "aurelia",
  classic: "nexora",
  boutique: "velora",
  modern: "techvant",
  vibrant: "popmart",
};

export function normalizeThemeId(id) {
  const key = String(id || "").trim().toLowerCase();
  if (ALL_THEME_IDS.includes(key)) return key;
  if (LEGACY_THEME_TO_CANONICAL[key]) return LEGACY_THEME_TO_CANONICAL[key];
  return null;
}

export const DEFAULT_ONLINE_SHOP_SPECS = {
  location: {
    autoDetectNearest: true,
    allowManualBranchSwitch: true,
    showBranchMap: true,
    allowBranchSpecificCatalog: true,
    allowBranchInventory: true,
  },
  themes: {
    allowedThemes: [...ALL_THEME_IDS],
    allowCustomColors: true,
    allowPublishing: true,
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
    allowCoupons: true,
  },
  customerFeatures: {
    allowCustomerLogin: true,
    addressBook: true,
    giftDelivery: true,
    giftPackaging: false,
    allowOrderHistory: true,
  },
  delivery: {
    allowHomeDelivery: true,
    allowStorePickup: true,
    allowDeliveryCharges: true,
  },
  payments: {
    allowCod: true,
    allowMockOnline: true,
  },
  limits: {
    maxBanners: 12,
    maxCustomPages: 10,
    maxBranches: 10,
    maxProducts: 2000,
    maxStorageMb: 1024,
  },
};

export function normalizeOnlineShopSpecs(raw = {}, planFeatures = null) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const allowedThemesRaw = Array.isArray(src.themes?.allowedThemes)
    ? [...new Set(src.themes.allowedThemes.map(normalizeThemeId).filter(Boolean))]
    : ALL_THEME_IDS;

  const specs = {
    location: {
      autoDetectNearest: src.location?.autoDetectNearest !== false,
      allowManualBranchSwitch: src.location?.allowManualBranchSwitch !== false,
      showBranchMap: src.location?.showBranchMap !== false,
      allowBranchSpecificCatalog: src.location?.allowBranchSpecificCatalog !== false,
      allowBranchInventory: src.location?.allowBranchInventory !== false,
    },
    themes: {
      allowedThemes: allowedThemesRaw.length ? allowedThemesRaw : [...ALL_THEME_IDS],
      allowCustomColors: src.themes?.allowCustomColors !== false,
      allowPublishing: src.themes?.allowPublishing !== false,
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
      allowCoupons: src.shopping?.allowCoupons !== false,
    },
    customerFeatures: {
      allowCustomerLogin: src.customerFeatures?.allowCustomerLogin !== false,
      addressBook: src.customerFeatures?.addressBook !== false,
      giftDelivery: src.customerFeatures?.giftDelivery !== false,
      giftPackaging: Boolean(src.customerFeatures?.giftPackaging),
      allowOrderHistory: src.customerFeatures?.allowOrderHistory !== false,
    },
    delivery: {
      allowHomeDelivery: src.delivery?.allowHomeDelivery !== false,
      allowStorePickup: src.delivery?.allowStorePickup !== false,
      allowDeliveryCharges: src.delivery?.allowDeliveryCharges !== false,
    },
    payments: {
      allowCod: src.payments?.allowCod !== false,
      allowMockOnline: src.payments?.allowMockOnline !== false,
    },
    limits: {
      maxBanners: Math.min(50, Math.max(1, Number(src.limits?.maxBanners ?? 12) || 12)),
      maxCustomPages: Math.min(50, Math.max(1, Number(src.limits?.maxCustomPages ?? 10) || 10)),
      maxBranches: Math.min(200, Math.max(1, Number(src.limits?.maxBranches ?? 10) || 10)),
      maxProducts: Math.min(100000, Math.max(1, Number(src.limits?.maxProducts ?? 2000) || 2000)),
      maxStorageMb: Math.min(51200, Math.max(50, Number(src.limits?.maxStorageMb ?? 1024) || 1024)),
    },
  };

  if (Array.isArray(planFeatures)) {
    const planHasOnlineShop = hasOnlineShopFeature(planFeatures);
    if (!planHasOnlineShop) {
      specs.shopping.allowCart = false;
      specs.shopping.allowCoupons = false;
      specs.customerFeatures.giftDelivery = false;
      specs.customerFeatures.addressBook = false;
      specs.themes.allowPublishing = false;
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
