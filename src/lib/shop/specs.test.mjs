import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_THEME_IDS,
  normalizeOnlineShopSpecs,
  validateOnlineShopSpecsPayload,
} from "./specs.js";

test("normalizeOnlineShopSpecs provides safe defaults and preserves all 5 themes", () => {
  const specs = normalizeOnlineShopSpecs();
  assert.deepEqual(specs.themes.allowedThemes, ALL_THEME_IDS);
  assert.equal(specs.customerFeatures.addressBook, true);
  assert.equal(specs.customerFeatures.giftDelivery, true);
  assert.equal(specs.customerFeatures.giftPackaging, false);
});

test("normalizeOnlineShopSpecs enforces plan feature restrictions when ONLINE_SHOP is missing", () => {
  const specs = normalizeOnlineShopSpecs(
    { shopping: { allowCart: true }, customerFeatures: { giftDelivery: true, addressBook: true } },
    ["POS_BILLING"]
  );
  assert.equal(specs.shopping.allowCart, false);
  assert.equal(specs.customerFeatures.giftDelivery, false);
  assert.equal(specs.customerFeatures.addressBook, false);
});

test("validateOnlineShopSpecsPayload validates theme list and limits", () => {
  const valid = validateOnlineShopSpecsPayload({
    themes: { allowedThemes: ["minimal", "classic"], allowCustomColors: false },
    customerFeatures: { addressBook: true, giftDelivery: true, giftPackaging: true },
    limits: { maxBanners: 5, maxCustomPages: 4 },
  });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.data.themes.allowedThemes, ["minimal", "classic"]);
  assert.equal(valid.data.customerFeatures.giftPackaging, true);
  assert.equal(valid.data.limits.maxBanners, 5);
});
