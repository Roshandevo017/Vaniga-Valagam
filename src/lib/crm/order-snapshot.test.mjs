import test from "node:test";
import assert from "node:assert/strict";
import { parseOrderDeliverySnapshot } from "./order-snapshot.js";

test("parseOrderDeliverySnapshot extracts historical delivery address and gift recipient snapshot", () => {
  const snapshotJson = JSON.stringify({
    line1: "22 Anna Salai",
    city: "Madurai",
    state: "Tamil Nadu",
    pincode: "625001",
    gift: {
      isGift: true,
      recipientName: "Priya",
      recipientPhone: "+919876500009",
      giftMessage: "Happy Birthday!",
      giftPackaging: true,
      senderName: "Arjun",
    },
  });

  const { deliveryAddress, giftInfo } = parseOrderDeliverySnapshot(snapshotJson);
  assert.equal(deliveryAddress.line1, "22 Anna Salai");
  assert.equal(deliveryAddress.postalCode, "625001");
  assert.equal(giftInfo.isGift, true);
  assert.equal(giftInfo.recipientName, "Priya");
  assert.equal(giftInfo.giftPackaging, true);
});

test("parseOrderDeliverySnapshot handles malformed or missing JSON gracefully", () => {
  assert.deepEqual(parseOrderDeliverySnapshot(null), { deliveryAddress: null, giftInfo: null });
  assert.deepEqual(parseOrderDeliverySnapshot("{invalid"), { deliveryAddress: null, giftInfo: null });
});
