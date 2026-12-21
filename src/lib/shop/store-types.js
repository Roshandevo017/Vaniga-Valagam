/**
 * Store-Type-Based Dynamic Storefront Engine
 *
 * Maps a business's configured `businessType` (from the database) to one of
 * 10 industry-specific storefront templates, with configurable attribute
 * definitions, homepage section blueprints, filter schemas, card layouts,
 * and product detail page configurations.
 *
 * Never infers store type from business name or product names.
 * Falls back to `general_retail` when store type is missing or unrecognized.
 */

export const STORE_TYPE_IDS = [
  "mobile_electronics",
  "pharmacy_medical",
  "grocery_supermarket",
  "fashion_clothing",
  "footwear",
  "beauty_cosmetics",
  "furniture_appliances",
  "hardware_electricals",
  "jewellery",
  "general_retail",
];

/**
 * Business-type strings accepted in registration & business settings.
 * Preserves all legacy strings while supporting the full 10-industry list.
 */
export const BUSINESS_TYPE_TO_STORE_TYPE = {
  "mobile & electronics": "mobile_electronics",
  "mobile shop": "mobile_electronics",
  "electronics shop": "mobile_electronics",
  "mobile_electronics": "mobile_electronics",

  "pharmacy & medical": "pharmacy_medical",
  "pharmacy": "pharmacy_medical",
  "pharmacy_medical": "pharmacy_medical",

  "grocery & supermarket": "grocery_supermarket",
  "grocery store": "grocery_supermarket",
  "supermarket": "grocery_supermarket",
  "grocery_supermarket": "grocery_supermarket",

  "fashion & clothing": "fashion_clothing",
  "clothing & fashion": "fashion_clothing",
  "fashion_clothing": "fashion_clothing",

  "footwear": "footwear",

  "beauty & cosmetics": "beauty_cosmetics",
  "beauty parlour": "beauty_cosmetics",
  "beauty parlours": "beauty_cosmetics",
  "beauty_cosmetics": "beauty_cosmetics",

  "furniture & home appliances": "furniture_appliances",
  "furniture_appliances": "furniture_appliances",

  "hardware & electricals": "hardware_electricals",
  "hardware_electricals": "hardware_electricals",

  "jewellery": "jewellery",
  "jewelry": "jewellery",

  "general retail": "general_retail",
  "general retail store": "general_retail",
  "multi-branch business": "general_retail",
  "general_retail": "general_retail",
};

/**
 * Resolves a business's configured `businessType` to a canonical store type ID.
 * Falls back to `general_retail` if missing or unknown.
 */
export function resolveStoreTypeId(businessType) {
  const normalized = String(businessType || "").trim().toLowerCase();
  if (!normalized) return "general_retail";
  return BUSINESS_TYPE_TO_STORE_TYPE[normalized] || "general_retail";
}

export const STORE_TYPE_ATTRIBUTE_DEFINITIONS = {
  // Mobile & Electronics
  ram: { label: "RAM", group: "Performance" },
  storage: { label: "Internal Storage", group: "Performance" },
  processorBrand: { label: "Processor Manufacturer", group: "Performance" },
  processorModel: { label: "Processor Model", group: "Performance" },
  processor: { label: "Processor", group: "Performance" },
  gpu: { label: "Graphics (GPU)", group: "Performance" },
  os: { label: "Operating System", group: "Software" },
  displayType: { label: "Display Type", group: "Display" },
  displaySize: { label: "Display Size", group: "Display" },
  screenSize: { label: "Screen Size", group: "Display" },
  resolution: { label: "Resolution", group: "Display" },
  refreshRate: { label: "Refresh Rate", group: "Display" },
  rearCamera: { label: "Rear Camera", group: "Camera" },
  frontCamera: { label: "Front Camera", group: "Camera" },
  batteryCapacity: { label: "Battery Capacity", group: "Battery & Charging" },
  batteryType: { label: "Battery Type", group: "Battery & Charging" },
  chargingSpeed: { label: "Charging Speed", group: "Battery & Charging" },
  network: { label: "Network Support", group: "Connectivity" },
  is5G: { label: "5G Availability", group: "Connectivity" },
  simType: { label: "SIM Configuration", group: "Connectivity" },
  connectivity: { label: "Connectivity", group: "Connectivity" },
  waterResistance: { label: "Water Resistance", group: "Build" },
  expandableStorage: { label: "Expandable Storage", group: "Performance" },
  accessoryType: { label: "Accessory Type", group: "General" },
  compatibility: { label: "Compatibility", group: "General" },
  boxContents: { label: "Box Contents", group: "In the Box" },
  emiEligible: { label: "EMI Eligibility", group: "Offers" },

  // Pharmacy & Medical
  medicineCategory: { label: "Medicine Category", group: "Classification" },
  composition: { label: "Composition / Active Ingredients", group: "Clinical Details" },
  strength: { label: "Strength / Dosage", group: "Clinical Details" },
  dosageForm: { label: "Product Form", group: "Clinical Details" },
  manufacturer: { label: "Manufacturer", group: "Regulatory & Brand" },
  packSize: { label: "Pack Size", group: "Packaging" },
  prescriptionRequired: { label: "Prescription Requirement", group: "Safety & Compliance" },
  expiryInfo: { label: "Expiry / Shelf Life", group: "Safety & Compliance" },
  storageInstructions: { label: "Storage Information", group: "Safety & Compliance" },
  ageGroup: { label: "Age Group", group: "Usage" },
  usageInstructions: { label: "Directions for Use", group: "Usage" },

  // Grocery & Supermarket
  packWeight: { label: "Pack Weight / Volume", group: "Packaging" },
  dietaryType: { label: "Dietary Preference", group: "Nutrition" },
  organic: { label: "Organic Certified", group: "Quality" },
  shelfLife: { label: "Shelf Life", group: "Storage" },
  freshness: { label: "Freshness", group: "Quality" },
  storageType: { label: "Storage Type", group: "Storage" },
  origin: { label: "Country / Region of Origin", group: "Source" },
  allergens: { label: "Allergen Information", group: "Nutrition" },

  // Fashion & Clothing
  size: { label: "Size", group: "Sizing & Fit" },
  fit: { label: "Fit", group: "Sizing & Fit" },
  fabric: { label: "Fabric / Material", group: "Material & Care" },
  pattern: { label: "Pattern", group: "Design" },
  occasion: { label: "Occasion", group: "Style" },
  sleeveType: { label: "Sleeve Type", group: "Design" },
  neckType: { label: "Neckline", group: "Design" },
  careInstructions: { label: "Care Instructions", group: "Material & Care" },
  gender: { label: "Gender / Department", group: "Classification" },

  // Footwear
  shoeSize: { label: "Footwear Size", group: "Sizing & Fit" },
  soleMaterial: { label: "Sole Material", group: "Construction" },
  closureType: { label: "Closure Type", group: "Construction" },
  heelHeight: { label: "Heel Height", group: "Design" },

  // Beauty & Cosmetics
  skinType: { label: "Skin Type", group: "Suitability" },
  hairType: { label: "Hair Type", group: "Suitability" },
  shade: { label: "Shade", group: "Color & Finish" },
  finish: { label: "Finish", group: "Color & Finish" },
  volume: { label: "Net Volume / Weight", group: "Packaging" },
  spf: { label: "SPF Protection", group: "Benefits" },
  ingredients: { label: "Key Ingredients", group: "Formulation" },
  crueltyFree: { label: "Cruelty-Free / Vegan", group: "Certifications" },

  // Furniture & Home Appliances
  dimensions: { label: "Dimensions (L × W × H)", group: "Dimensions" },
  capacity: { label: "Capacity", group: "Specifications" },
  energyRating: { label: "Energy Rating", group: "Efficiency" },
  powerConsumption: { label: "Power Consumption", group: "Efficiency" },
  assemblyRequired: { label: "Assembly", group: "Installation" },
  roomType: { label: "Room Type", group: "Placement" },

  // Hardware & Electricals
  voltage: { label: "Voltage", group: "Electrical Specs" },
  wattage: { label: "Wattage", group: "Electrical Specs" },
  ampereRating: { label: "Ampere Rating", group: "Electrical Specs" },
  ipRating: { label: "IP Protection Rating", group: "Durability" },
  grade: { label: "Grade / Standard", group: "Specifications" },
  application: { label: "Application", group: "Usage" },

  // Jewellery
  metalType: { label: "Metal Type", group: "Precious Metal" },
  purity: { label: "Purity / Carat", group: "Precious Metal" },
  weightGrams: { label: "Net Weight", group: "Specifications" },
  stoneType: { label: "Stone / Gem Type", group: "Stones" },
  certification: { label: "Hallmark / Certification", group: "Authenticity" },
  plating: { label: "Plating", group: "Finish" },

  // Shared
  color: { label: "Color", group: "Appearance" },
  material: { label: "Material", group: "Build & Material" },
  warranty: { label: "Warranty", group: "Warranty & Support" },
  condition: { label: "Condition", group: "General" },
};

export const STORE_TYPE_TEMPLATES = {
  mobile_electronics: {
    id: "mobile_electronics",
    label: "Mobile & Electronics",
    shortLabel: "Electronics",
    description: "Smartphones, laptops, audio, wearables, and tech accessories with spec-driven filtering.",
    defaultThemeId: "techvant",
    terminology: {
      productSingular: "Device",
      productPlural: "Devices & Accessories",
      catalogTitle: "All Devices & Tech",
      brandLabel: "Brand",
      specsTitle: "Technical Specifications",
      availabilityTitle: "Branch Stock & Pickup Availability",
      branchLocatorTitle: "Showrooms & Service Branches",
      emptyCatalogText: "No devices or electronics are published yet.",
    },
    heroConfig: {
      eyebrow: "Authorized Tech & Mobile Retail",
      headline: "Smartphones, Laptops & Precision Accessories",
      subheadline: "Compare full hardware specs and check live stock across our branches before you order or visit.",
      badges: ["100% Genuine Warranty", "Multi-Branch Stock Check", "Spec-by-Spec Compare"],
      quickFilters: [
        { label: "Under ₹15,000", maxPrice: "15000" },
        { label: "₹15,000 – ₹30,000", minPrice: "15000", maxPrice: "30000" },
        { label: "₹30,000 – ₹60,000", minPrice: "30000", maxPrice: "60000" },
        { label: "Flagship ₹60,000+", minPrice: "60000" },
        { label: "5G Ready", attributeKey: "network", attributeValue: "5G" },
      ],
    },
    homepageSections: [
      { id: "quick_ranges", title: "Popular Price Ranges", type: "price_ranges" },
      { id: "featured_brands", title: "Featured Tech Brands", type: "brand_strip" },
      { id: "deals", title: "Deals & Launch Offers", type: "collection", key: "deals" },
      { id: "featured", title: "Featured Smartphones & Tech", type: "collection", key: "featured", grid: true },
      { id: "bestsellers", title: "Best-Selling Mobiles", type: "collection", key: "bestsellers" },
      { id: "new", title: "Latest Launches", type: "collection", key: "new" },
      { id: "categories", title: "Browse by Device Category", type: "category_spotlights" },
    ],
    filterKeys: [
      "ram",
      "storage",
      "displaySize",
      "displayType",
      "processor",
      "processorBrand",
      "processorModel",
      "os",
      "rearCamera",
      "frontCamera",
      "batteryCapacity",
      "chargingSpeed",
      "network",
      "is5G",
      "color",
      "simType",
      "warranty",
      "condition",
    ],
    cardConfig: {
      mode: "tech-spec",
      specKeys: ["ram", "storage", "network", "batteryCapacity", "displaySize"],
      showColorSwatches: true,
      showCompare: true,
    },
    pdpConfig: {
      mode: "technical-specs",
      requiresPrescriptionCheck: false,
      showBoxContents: true,
      highlightKeys: ["ram", "storage", "processor", "displaySize", "rearCamera", "batteryCapacity", "os", "warranty"],
    },
  },

  pharmacy_medical: {
    id: "pharmacy_medical",
    label: "Pharmacy & Medical",
    shortLabel: "Pharmacy",
    description: "Medicines, healthcare essentials, vitamins, medical devices, and baby care with prescription safeguards.",
    defaultThemeId: "nexora",
    terminology: {
      productSingular: "Healthcare Product",
      productPlural: "Medicines & Healthcare",
      catalogTitle: "All Medicines & Health Essentials",
      brandLabel: "Manufacturer / Brand",
      specsTitle: "Composition, Dosage & Safety Information",
      availabilityTitle: "Pharmacy Branch Availability",
      branchLocatorTitle: "Pharmacy Branches Near You",
      emptyCatalogText: "No medicines or healthcare products are published yet.",
    },
    heroConfig: {
      eyebrow: "Trusted Pharmacy & Wellness",
      headline: "Medicines, Wellness & Clinical Care Across Our Branches",
      subheadline: "Check genuine stock, composition, strength, and branch pickup availability. Prescription medicines follow mandatory verification.",
      badges: ["Licensed Pharmacy Network", "Verified Manufacturers", "Rx Safety Compliance"],
      quickFilters: [
        { label: "OTC & Essentials", attributeKey: "prescriptionRequired", attributeValue: "No" },
        { label: "Prescription (Rx)", attributeKey: "prescriptionRequired", attributeValue: "Yes" },
        { label: "Tablets & Capsules", attributeKey: "dosageForm", attributeValue: "Tablet" },
        { label: "Syrups & Liquids", attributeKey: "dosageForm", attributeValue: "Syrup" },
      ],
    },
    homepageSections: [
      { id: "rx_notice", title: "Prescription & Safety Notice", type: "pharmacy_notice" },
      { id: "categories", title: "Health & Care Categories", type: "category_spotlights" },
      { id: "featured", title: "Health Essentials", type: "collection", key: "featured", grid: true },
      { id: "bestsellers", title: "Most Trusted Products", type: "collection", key: "bestsellers" },
      { id: "deals", title: "Wellness Offers", type: "collection", key: "deals" },
      { id: "new", title: "Newly Stocked", type: "collection", key: "new" },
    ],
    filterKeys: [
      "medicineCategory",
      "dosageForm",
      "strength",
      "prescriptionRequired",
      "manufacturer",
      "packSize",
      "ageGroup",
    ],
    cardConfig: {
      mode: "pharmacy",
      specKeys: ["dosageForm", "strength", "packSize", "manufacturer"],
      showRxBadge: true,
      showCompare: false,
    },
    pdpConfig: {
      mode: "pharmacy-clinical",
      requiresPrescriptionCheck: true,
      showStorageInfo: true,
      highlightKeys: ["composition", "strength", "dosageForm", "manufacturer", "packSize", "prescriptionRequired", "expiryInfo", "storageInstructions"],
    },
  },

  grocery_supermarket: {
    id: "grocery_supermarket",
    label: "Grocery & Supermarket",
    shortLabel: "Grocery",
    description: "Fresh produce, pantry staples, beverages, dairy, and daily household essentials.",
    defaultThemeId: "popmart",
    terminology: {
      productSingular: "Item",
      productPlural: "Groceries & Essentials",
      catalogTitle: "All Supermarket Aisles",
      brandLabel: "Brand",
      specsTitle: "Pack & Nutrition Details",
      availabilityTitle: "Store Aisle & Branch Availability",
      branchLocatorTitle: "Supermarket Branches",
      emptyCatalogText: "No grocery products are published yet.",
    },
    heroConfig: {
      eyebrow: "Daily Fresh & Pantry Staples",
      headline: "Fresh Groceries & Household Essentials from Your Nearest Branch",
      subheadline: "Browse pantry staples, beverages, and daily needs with live branch-wise stock.",
      badges: ["Fresh Daily Stock", "Multi-Branch Pickup", "Transparent Pack Pricing"],
      quickFilters: [
        { label: "Under ₹100", maxPrice: "100" },
        { label: "₹100 – ₹500", minPrice: "100", maxPrice: "500" },
        { label: "Vegetarian", attributeKey: "dietaryType", attributeValue: "Vegetarian" },
        { label: "Organic", attributeKey: "organic", attributeValue: "Yes" },
      ],
    },
    homepageSections: [
      { id: "quick_ranges", title: "Shop by Budget", type: "price_ranges" },
      { id: "deals", title: "Weekly Supermarket Deals", type: "collection", key: "deals" },
      { id: "bestsellers", title: "Daily Household Favorites", type: "collection", key: "bestsellers" },
      { id: "featured", title: "Featured Pantry Picks", type: "collection", key: "featured", grid: true },
      { id: "categories", title: "Shop by Aisle", type: "category_spotlights" },
      { id: "new", title: "Fresh Arrivals", type: "collection", key: "new" },
    ],
    filterKeys: ["packWeight", "shelfLife", "freshness", "dietaryType", "organic", "storageType", "origin"],
    cardConfig: {
      mode: "grocery",
      specKeys: ["packWeight", "dietaryType", "organic"],
      showUnitPack: true,
      showCompare: false,
    },
    pdpConfig: {
      mode: "grocery-pack",
      requiresPrescriptionCheck: false,
      highlightKeys: ["packWeight", "dietaryType", "organic", "shelfLife", "storageType", "allergens", "origin"],
    },
  },

  fashion_clothing: {
    id: "fashion_clothing",
    label: "Fashion & Clothing",
    shortLabel: "Fashion",
    description: "Apparel, ethnic wear, casuals, and seasonal collections with size and color discovery.",
    defaultThemeId: "velora",
    terminology: {
      productSingular: "Apparel",
      productPlural: "Collections",
      catalogTitle: "All Apparel & Collections",
      brandLabel: "Label / Brand",
      specsTitle: "Fabric, Fit & Care",
      availabilityTitle: "Boutique & Branch Stock",
      branchLocatorTitle: "Boutiques & Store Locations",
      emptyCatalogText: "No apparel items are published yet.",
    },
    heroConfig: {
      eyebrow: "Curated Seasonal Edit",
      headline: "Contemporary Apparel & Timeless Wardrobe Staples",
      subheadline: "Explore silhouettes, fabrics, and colorways available across our store locations.",
      badges: ["Seasonal Lookbook", "Size & Color Swatches", "In-Store Try & Pickup"],
      quickFilters: [
        { label: "New Arrivals", sort: "new" },
        { label: "Under ₹1,500", maxPrice: "1500" },
        { label: "Cotton", attributeKey: "fabric", attributeValue: "Cotton" },
      ],
    },
    homepageSections: [
      { id: "new", title: "New Season Arrivals", type: "collection", key: "new" },
      { id: "featured", title: "Curated Lookbook", type: "collection", key: "featured", grid: true },
      { id: "bestsellers", title: "Most Loved Styles", type: "collection", key: "bestsellers" },
      { id: "deals", title: "End of Season Offers", type: "collection", key: "deals" },
      { id: "categories", title: "Shop by Wardrobe", type: "category_spotlights" },
    ],
    filterKeys: ["size", "color", "fabric", "fit", "pattern", "occasion", "gender"],
    cardConfig: {
      mode: "fashion",
      specKeys: ["size", "fabric", "fit"],
      showColorSwatches: true,
      showCompare: false,
    },
    pdpConfig: {
      mode: "lookbook",
      showCareInstructions: true,
      highlightKeys: ["size", "color", "fabric", "fit", "pattern", "occasion", "careInstructions"],
    },
  },

  footwear: {
    id: "footwear",
    label: "Footwear",
    shortLabel: "Footwear",
    description: "Running shoes, casual sneakers, formals, and sandals with size & material filtering.",
    defaultThemeId: "popmart",
    terminology: {
      productSingular: "Pair",
      productPlural: "Footwear",
      catalogTitle: "All Footwear",
      brandLabel: "Brand",
      specsTitle: "Sizing & Construction",
      availabilityTitle: "Size & Branch Availability",
      branchLocatorTitle: "Footwear Showrooms",
      emptyCatalogText: "No footwear items are published yet.",
    },
    heroConfig: {
      eyebrow: "Performance & Everyday Comfort",
      headline: "Built for Every Step — Sneakers, Formals & Sandals",
      subheadline: "Check your size and branch availability before you step in or order.",
      badges: ["True-to-Size Fit", "Multi-Branch Stock", "Comfort Engineered"],
      quickFilters: [
        { label: "Under ₹2,000", maxPrice: "2000" },
        { label: "₹2,000 – ₹5,000", minPrice: "2000", maxPrice: "5000" },
      ],
    },
    homepageSections: [
      { id: "featured", title: "Featured Footwear", type: "collection", key: "featured", grid: true },
      { id: "bestsellers", title: "Best-Selling Pairs", type: "collection", key: "bestsellers" },
      { id: "new", title: "Fresh Drops", type: "collection", key: "new" },
      { id: "deals", title: "Value Deals", type: "collection", key: "deals" },
      { id: "categories", title: "Browse by Style", type: "category_spotlights" },
    ],
    filterKeys: ["shoeSize", "color", "material", "soleMaterial", "closureType", "occasion", "gender"],
    cardConfig: {
      mode: "footwear",
      specKeys: ["shoeSize", "material", "occasion"],
      showColorSwatches: true,
      showCompare: false,
    },
    pdpConfig: {
      mode: "standard",
      highlightKeys: ["shoeSize", "color", "material", "soleMaterial", "closureType", "occasion", "gender"],
    },
  },

  beauty_cosmetics: {
    id: "beauty_cosmetics",
    label: "Beauty & Cosmetics",
    shortLabel: "Beauty",
    description: "Skincare, makeup, haircare, and fragrances with skin-type and ingredient filters.",
    defaultThemeId: "aurelia",
    terminology: {
      productSingular: "Product",
      productPlural: "Beauty & Care",
      catalogTitle: "All Beauty & Skincare",
      brandLabel: "Brand",
      specsTitle: "Formulation & Suitability",
      availabilityTitle: "Store & Branch Availability",
      branchLocatorTitle: "Beauty Studios & Branches",
      emptyCatalogText: "No beauty or cosmetic products are published yet.",
    },
    heroConfig: {
      eyebrow: "Skin, Hair & Color Atelier",
      headline: "Authentic Skincare, Makeup & Fragrances",
      subheadline: "Discover shade-matched and skin-safe essentials stocked across our branches.",
      badges: ["Authentic Brands", "Skin & Hair Matched", "Fresh Batch Stock"],
      quickFilters: [
        { label: "Cruelty-Free", attributeKey: "crueltyFree", attributeValue: "Yes" },
        { label: "Under ₹1,000", maxPrice: "1000" },
      ],
    },
    homepageSections: [
      { id: "featured", title: "Editor's Beauty Picks", type: "collection", key: "featured", grid: true },
      { id: "bestsellers", title: "Cult Favorites", type: "collection", key: "bestsellers" },
      { id: "new", title: "New Formulations", type: "collection", key: "new" },
      { id: "deals", title: "Beauty Sets & Offers", type: "collection", key: "deals" },
      { id: "categories", title: "Ritual Categories", type: "category_spotlights" },
    ],
    filterKeys: ["skinType", "hairType", "shade", "finish", "volume", "spf", "crueltyFree"],
    cardConfig: {
      mode: "beauty",
      specKeys: ["skinType", "shade", "volume"],
      showColorSwatches: true,
      showCompare: false,
    },
    pdpConfig: {
      mode: "editorial",
      highlightKeys: ["skinType", "hairType", "shade", "finish", "volume", "spf", "ingredients", "crueltyFree"],
    },
  },

  furniture_appliances: {
    id: "furniture_appliances",
    label: "Furniture & Home Appliances",
    shortLabel: "Home & Living",
    description: "Living room furniture, bedroom sets, and home appliances with dimensions, energy ratings, and warranty.",
    defaultThemeId: "aurelia",
    terminology: {
      productSingular: "Item",
      productPlural: "Furniture & Appliances",
      catalogTitle: "All Furniture & Home Appliances",
      brandLabel: "Brand / Maker",
      specsTitle: "Dimensions, Material & Warranty",
      availabilityTitle: "Showroom & Warehouse Stock",
      branchLocatorTitle: "Showrooms Near You",
      emptyCatalogText: "No furniture or home appliances are published yet.",
    },
    heroConfig: {
      eyebrow: "Crafted Living & Smart Appliances",
      headline: "Furniture & Home Appliances Built for Everyday Living",
      subheadline: "Inspect exact dimensions, energy ratings, and showroom stock across our branches.",
      badges: ["Showroom Display Stock", "Manufacturer Warranty", "Clear Dimensions"],
      quickFilters: [
        { label: "Under ₹10,000", maxPrice: "10000" },
        { label: "₹10,000 – ₹35,000", minPrice: "10000", maxPrice: "35000" },
        { label: "₹35,000+", minPrice: "35000" },
      ],
    },
    homepageSections: [
      { id: "quick_ranges", title: "Shop by Budget", type: "price_ranges" },
      { id: "featured", title: "Showroom Highlights", type: "collection", key: "featured", grid: true },
      { id: "bestsellers", title: "Most Popular for Homes", type: "collection", key: "bestsellers" },
      { id: "deals", title: "Home Upgrade Offers", type: "collection", key: "deals" },
      { id: "new", title: "Latest Arrivals", type: "collection", key: "new" },
      { id: "categories", title: "Shop by Room & Appliance", type: "category_spotlights" },
    ],
    filterKeys: ["roomType", "material", "dimensions", "capacity", "energyRating", "warranty", "color", "assemblyRequired"],
    cardConfig: {
      mode: "home",
      specKeys: ["dimensions", "material", "energyRating", "warranty"],
      showColorSwatches: true,
      showCompare: true,
    },
    pdpConfig: {
      mode: "technical-specs",
      highlightKeys: ["dimensions", "material", "finish", "capacity", "energyRating", "powerConsumption", "assemblyRequired", "warranty"],
    },
  },

  hardware_electricals: {
    id: "hardware_electricals",
    label: "Hardware & Electricals",
    shortLabel: "Hardware",
    description: "Power tools, electrical fittings, wiring, plumbing, and industrial supplies.",
    defaultThemeId: "techvant",
    terminology: {
      productSingular: "Item",
      productPlural: "Hardware & Electricals",
      catalogTitle: "All Tools & Electrical Supplies",
      brandLabel: "Brand",
      specsTitle: "Electrical & Mechanical Specifications",
      availabilityTitle: "Depot & Branch Stock",
      branchLocatorTitle: "Hardware Branches & Depots",
      emptyCatalogText: "No hardware or electrical products are published yet.",
    },
    heroConfig: {
      eyebrow: "Pro-Grade Tools & Electricals",
      headline: "Reliable Hardware, Tools & Electrical Supplies",
      subheadline: "Verify voltage, wattage, grade, and live branch stock for your project.",
      badges: ["Trade-Grade Stock", "Clear Technical Specs", "Multi-Branch Pickup"],
      quickFilters: [
        { label: "Under ₹1,000", maxPrice: "1000" },
        { label: "₹1,000 – ₹5,000", minPrice: "1000", maxPrice: "5000" },
      ],
    },
    homepageSections: [
      { id: "featured_brands", title: "Trusted Industrial Brands", type: "brand_strip" },
      { id: "featured", title: "Essential Tools & Fittings", type: "collection", key: "featured", grid: true },
      { id: "bestsellers", title: "Contractor Favorites", type: "collection", key: "bestsellers" },
      { id: "deals", title: "Bulk & Trade Deals", type: "collection", key: "deals" },
      { id: "categories", title: "Browse Departments", type: "category_spotlights" },
    ],
    filterKeys: ["voltage", "wattage", "ampereRating", "material", "grade", "ipRating", "warranty", "application"],
    cardConfig: {
      mode: "tech-spec",
      specKeys: ["voltage", "wattage", "grade", "material"],
      showCompare: true,
    },
    pdpConfig: {
      mode: "technical-specs",
      highlightKeys: ["voltage", "wattage", "ampereRating", "material", "grade", "dimensions", "ipRating", "warranty"],
    },
  },

  jewellery: {
    id: "jewellery",
    label: "Jewellery",
    shortLabel: "Jewellery",
    description: "Gold, silver, diamond, and fine jewellery with purity, weight, and hallmark details.",
    defaultThemeId: "aurelia",
    terminology: {
      productSingular: "Piece",
      productPlural: "Fine Jewellery",
      catalogTitle: "All Jewellery Collections",
      brandLabel: "Atelier / Collection",
      specsTitle: "Metal, Purity & Certification",
      availabilityTitle: "Showroom Availability",
      branchLocatorTitle: "Jewellery Showrooms",
      emptyCatalogText: "No jewellery pieces are published yet.",
    },
    heroConfig: {
      eyebrow: "Hallmarked Craftsmanship",
      headline: "Fine Gold, Silver & Heritage Jewellery",
      subheadline: "View purity, net weight, certification, and showroom availability across our branches.",
      badges: ["BIS Hallmarked", "Certified Purity", "Private Showroom Viewing"],
      quickFilters: [
        { label: "22K Gold", attributeKey: "purity", attributeValue: "22K" },
        { label: "18K Gold", attributeKey: "purity", attributeValue: "18K" },
        { label: "925 Silver", attributeKey: "metalType", attributeValue: "Silver" },
      ],
    },
    homepageSections: [
      { id: "featured", title: "Signature Pieces", type: "collection", key: "featured", grid: true },
      { id: "new", title: "New Creations", type: "collection", key: "new" },
      { id: "bestsellers", title: "Most Cherished", type: "collection", key: "bestsellers" },
      { id: "categories", title: "Explore Collections", type: "category_spotlights" },
    ],
    filterKeys: ["metalType", "purity", "stoneType", "occasion", "certification", "weightGrams"],
    cardConfig: {
      mode: "jewellery",
      specKeys: ["metalType", "purity", "weightGrams"],
      showCompare: false,
    },
    pdpConfig: {
      mode: "editorial",
      highlightKeys: ["metalType", "purity", "weightGrams", "stoneType", "certification", "occasion", "size"],
    },
  },

  general_retail: {
    id: "general_retail",
    label: "General Retail",
    shortLabel: "Retail",
    description: "Versatile multi-category retail storefront with smart branch availability and discovery.",
    defaultThemeId: "nexora",
    terminology: {
      productSingular: "Product",
      productPlural: "Products",
      catalogTitle: "All Products",
      brandLabel: "Brand",
      specsTitle: "Specifications",
      availabilityTitle: "Branch Availability",
      branchLocatorTitle: "Store Branches",
      emptyCatalogText: "No products are published yet.",
    },
    heroConfig: {
      eyebrow: "Multi-Branch Retail Storefront",
      headline: "Quality Products Across All Our Store Locations",
      subheadline: "Browse our full catalogue and check live branch availability near you.",
      badges: ["Multi-Branch Inventory", "Transparent Pricing", "Pickup & Delivery"],
      quickFilters: [
        { label: "Deals", sort: "discount" },
        { label: "New Arrivals", sort: "new" },
      ],
    },
    homepageSections: [
      { id: "deals", title: "Today's Deals", type: "collection", key: "deals" },
      { id: "featured", title: "Featured Products", type: "collection", key: "featured", grid: false },
      { id: "bestsellers", title: "Best-Selling Products", type: "collection", key: "bestsellers" },
      { id: "new", title: "New Arrivals", type: "collection", key: "new" },
      { id: "categories", title: "Shop by Category", type: "category_spotlights" },
    ],
    filterKeys: ["color", "size", "material", "warranty", "condition"],
    cardConfig: {
      mode: "standard",
      specKeys: ["color", "size", "material"],
      showColorSwatches: true,
      showCompare: true,
    },
    pdpConfig: {
      mode: "standard",
      highlightKeys: ["color", "size", "material", "warranty", "condition"],
    },
  },
};

export function getStoreTypeTemplate(businessTypeOrStoreTypeId) {
  const storeTypeId = resolveStoreTypeId(businessTypeOrStoreTypeId);
  return STORE_TYPE_TEMPLATES[storeTypeId] || STORE_TYPE_TEMPLATES.general_retail;
}

export function getStoreTypeOptions() {
  return STORE_TYPE_IDS.map((id) => ({
    id,
    label: STORE_TYPE_TEMPLATES[id].label,
    description: STORE_TYPE_TEMPLATES[id].description,
    defaultThemeId: STORE_TYPE_TEMPLATES[id].defaultThemeId,
  }));
}
