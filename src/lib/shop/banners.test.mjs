import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CAROUSEL_SETTINGS,
  MAX_CAROUSEL_INTERVAL_MS,
  MIN_CAROUSEL_INTERVAL_MS,
  getNextCarouselIndex,
  isBannerCurrentlyLive,
  normalizeCarouselSettings,
  normalizeStoreBanners,
  shouldAutoAdvanceCarousel,
  validateBannerPayload,
} from "./banners.js";

test("normalizeCarouselSettings defaults to 4000ms autoplay slide and clamps interval bounds", () => {
  assert.deepEqual(normalizeCarouselSettings(), DEFAULT_CAROUSEL_SETTINGS);
  assert.equal(normalizeCarouselSettings({ intervalMs: 500 }).intervalMs, MIN_CAROUSEL_INTERVAL_MS);
  assert.equal(normalizeCarouselSettings({ intervalMs: 60000 }).intervalMs, MAX_CAROUSEL_INTERVAL_MS);
  assert.equal(normalizeCarouselSettings({ transitionStyle: "fade", autoplay: false }).transitionStyle, "fade");
  assert.equal(normalizeCarouselSettings({ autoplay: false }).autoplay, false);
});

test("shouldAutoAdvanceCarousel pauses on single banner, hover, focus, hidden tab, or reduced motion", () => {
  assert.equal(shouldAutoAdvanceCarousel({ bannerCount: 1, autoplay: true }), false);
  assert.equal(shouldAutoAdvanceCarousel({ bannerCount: 3, autoplay: false }), false);
  assert.equal(shouldAutoAdvanceCarousel({ bannerCount: 3, autoplay: true, isHovered: true }), false);
  assert.equal(shouldAutoAdvanceCarousel({ bannerCount: 3, autoplay: true, isFocused: true }), false);
  assert.equal(shouldAutoAdvanceCarousel({ bannerCount: 3, autoplay: true, isTabHidden: true }), false);
  assert.equal(shouldAutoAdvanceCarousel({ bannerCount: 3, autoplay: true, prefersReducedMotion: true }), false);
  assert.equal(shouldAutoAdvanceCarousel({ bannerCount: 3, autoplay: true }), true);
});

test("getNextCarouselIndex wraps around cleanly in both directions", () => {
  assert.equal(getNextCarouselIndex(0, 1, 3), 1);
  assert.equal(getNextCarouselIndex(2, 1, 3), 0);
  assert.equal(getNextCarouselIndex(0, -1, 3), 2);
  assert.equal(getNextCarouselIndex(0, 1, 1), 0);
});

test("normalizeStoreBanners orders by sortOrder and isBannerCurrentlyLive filters inactive/scheduled banners", () => {
  const banners = normalizeStoreBanners([
    { id: "b2", title: "Second", desktopImageUrl: "/b2.jpg", sortOrder: 2, isActive: true },
    { id: "b1", title: "First", desktopImageUrl: "/b1.jpg", sortOrder: 1, isActive: true },
    { id: "b3", title: "Inactive", desktopImageUrl: "/b3.jpg", sortOrder: 0, isActive: false },
  ]);
  assert.deepEqual(
    banners.map((b) => b.id),
    ["b3", "b1", "b2"]
  );
  const live = banners.filter((b) => isBannerCurrentlyLive(b, "2026-12-16"));
  assert.deepEqual(
    live.map((b) => b.id),
    ["b1", "b2"]
  );
});

test("normalizeStoreBanners and validateBannerPayload deduplicate and cap associatedProductIds to 6", () => {
  const normalized = normalizeStoreBanners([
    {
      id: "b1",
      title: "Hero",
      desktopImageUrl: "/hero.jpg",
      associatedProductIds: ["p1", "p2", "p1", "p3", "p4", "p5", "p6", "p7"],
    },
  ]);
  assert.deepEqual(normalized[0].associatedProductIds, ["p1", "p2", "p3", "p4", "p5", "p6"]);

  const validated = validateBannerPayload({
    title: "Festival Sale",
    desktopImageUrl: "/sale.jpg",
    associatedProductIds: ["prod-a", "prod-b", "prod-a"],
  });
  assert.equal(validated.ok, true);
  assert.deepEqual(validated.data.associatedProductIds, ["prod-a", "prod-b"]);
});
