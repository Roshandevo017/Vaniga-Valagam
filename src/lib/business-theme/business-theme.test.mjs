import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STORE_DESIGN,
  mergeStoreDesign,
  STORE_THEME_PRESETS,
  validateStoreDesignPayload,
} from "./config.js";
import {
  getStorefrontComponentClasses,
  getThemeLayoutProfile,
  resolveStorefrontCssVars,
} from "./resolve.js";

const THEME_IDS = ["aurelia", "nexora", "velora", "techvant", "popmart"];

test("all five storefront theme presets exist and pass validation", () => {
  assert.deepEqual(Object.keys(STORE_THEME_PRESETS).sort(), [...THEME_IDS].sort());
  for (const id of THEME_IDS) {
    const preset = STORE_THEME_PRESETS[id];
    const validated = validateStoreDesignPayload({
      themeId: preset.id,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      typography: { fontFamily: preset.fontFamily },
      header: { style: preset.headerStyle },
      productCard: { cardStyle: preset.cardStyle, imageRatio: preset.imageRatio },
      components: {
        buttonStyle: preset.buttonStyle,
        buttonRadius: preset.buttonRadius,
        cardRadius: preset.cardRadius,
      },
    });
    assert.equal(validated.ok, true, `Theme ${id} should validate cleanly`);
    assert.equal(validated.data.themeId, id);
  }
});

test("each of the five themes produces distinct structural layout profiles and CSS variables", () => {
  const profiles = THEME_IDS.map((id) => getThemeLayoutProfile(id));
  const uniqueHeaders = new Set(profiles.map((p) => p.headerVariant));
  const uniqueHeroes = new Set(profiles.map((p) => p.heroStyle));
  const uniqueCategories = new Set(profiles.map((p) => p.categoryStyle));
  const uniqueCards = new Set(profiles.map((p) => p.cardStyle));
  const uniqueListings = new Set(profiles.map((p) => p.listingMode));
  const uniquePdps = new Set(profiles.map((p) => p.pdpStyle));

  assert.equal(uniqueHeaders.size, 5);
  assert.equal(uniqueHeroes.size, 5);
  assert.equal(uniqueCategories.size, 5);
  assert.equal(uniqueCards.size, 5);
  assert.equal(uniqueListings.size, 5);
  assert.equal(uniquePdps.size, 5);

  const backgrounds = new Set(
    THEME_IDS.map((id) => resolveStorefrontCssVars({ themeId: id })["--vv-store-bg"])
  );
  assert.equal(backgrounds.size, 5);
});

test("business branding colors override theme defaults without mutating theme layout profile", () => {
  const customVars = resolveStorefrontCssVars({
    themeId: "aurelia",
    primaryColor: "#8b2635",
    secondaryColor: "#2e3532",
  });
  assert.equal(customVars["--color-primary"], "#8b2635");
  assert.equal(customVars["--vv-store-secondary"], "#2e3532");
  assert.equal(customVars["--vv-store-bg"], "#faf7f0");
  assert.equal(getThemeLayoutProfile("aurelia").isEditorial, true);
});

test("legacy theme IDs migrate safely to the five original themes", () => {
  const merged = mergeStoreDesign(DEFAULT_STORE_DESIGN, {
    themeId: "vibrant",
    components: { buttonRadius: "pill", cardRadius: "soft" },
  });
  assert.equal(merged.themeId, "popmart");
  assert.equal(getThemeLayoutProfile("minimal").id, "aurelia");
  assert.equal(getThemeLayoutProfile("classic").id, "nexora");
  assert.equal(getThemeLayoutProfile("boutique").id, "velora");
  assert.equal(getThemeLayoutProfile("modern").id, "techvant");
  const classes = getStorefrontComponentClasses(merged);
  assert.equal(classes.buttonRadiusClass, "rounded-full");
  assert.equal(classes.cardRadiusClass, "rounded-3xl");
});
