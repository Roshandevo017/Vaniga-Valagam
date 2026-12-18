export function parseOrderDeliverySnapshot(shippingAddressJson) {
  if (!shippingAddressJson || typeof shippingAddressJson !== "string") {
    return { deliveryAddress: null, giftInfo: null };
  }
  try {
    const parsed = JSON.parse(shippingAddressJson);
    if (!parsed || typeof parsed !== "object") {
      return { deliveryAddress: null, giftInfo: null };
    }
    const deliveryAddress =
      parsed.line1 || parsed.city || parsed.state || parsed.pincode || parsed.postalCode
        ? {
            line1: parsed.line1 || "",
            line2: parsed.line2 || "",
            city: parsed.city || "",
            state: parsed.state || "",
            postalCode: parsed.postalCode || parsed.pincode || "",
            instructions: parsed.instructions || "",
          }
        : null;
    const rawGift = parsed.gift && typeof parsed.gift === "object" ? parsed.gift : parsed;
    const giftInfo = rawGift?.isGift
      ? {
          isGift: true,
          recipientName: rawGift.recipientName || "",
          recipientPhone: rawGift.recipientPhone || "",
          giftMessage: rawGift.giftMessage || "",
          giftPackaging: Boolean(rawGift.giftPackaging),
          senderName: rawGift.senderName || "",
        }
      : null;
    return { deliveryAddress, giftInfo };
  } catch {
    return { deliveryAddress: null, giftInfo: null };
  }
}
