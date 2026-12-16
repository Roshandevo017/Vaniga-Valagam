import test from "node:test";
import assert from "node:assert/strict";
import {
  __resetGeocodeCacheForTests,
  getCoordinateCacheKey,
  reverseGeocodeCoordinates,
} from "./geocode.js";

test("getCoordinateCacheKey rounds coordinates for deduplication", () => {
  assert.equal(getCoordinateCacheKey(9.92521, 78.11984, 3), "9.925,78.120");
});

test("reverseGeocodeCoordinates caches responses and deduplicates concurrent calls", async () => {
  __resetGeocodeCacheForTests();
  const originalFetch = globalThis.fetch;
  let calls = 0;

  globalThis.fetch = async () => {
    calls++;
    return new Response(
      JSON.stringify({
        display_name: "Anna Nagar, Madurai, Tamil Nadu, India",
        address: {
          suburb: "Anna Nagar",
          city: "Madurai",
          state: "Tamil Nadu",
          postcode: "625020",
          country: "India",
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    const [r1, r2] = await Promise.all([
      reverseGeocodeCoordinates(9.9252, 78.1198),
      reverseGeocodeCoordinates(9.92521, 78.11981),
    ]);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r1.address.formatted, "Anna Nagar, Madurai, Tamil Nadu");
    assert.equal(calls, 1);

    const r3 = await reverseGeocodeCoordinates(9.9252, 78.1198);
    assert.equal(r3.ok, true);
    assert.equal(r3.cached, true);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reverseGeocodeCoordinates handles HTTP 429 gracefully without throwing", async () => {
  __resetGeocodeCacheForTests();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () =>
    new Response("Too Many Requests", {
      status: 429,
      headers: { "Retry-After": "10" },
    });

  try {
    const res = await reverseGeocodeCoordinates(11.0168, 76.9558);
    assert.equal(res.ok, false);
    assert.equal(res.addressUnavailable, true);
    assert.equal(res.code, "RATE_LIMITED");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
