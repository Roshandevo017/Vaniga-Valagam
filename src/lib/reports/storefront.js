// Aggregate the same SaleOrder/SaleItem rows used by combined reports.
export function buildStorefrontReport(orders, items, products, configJson, options = {}) {
  const online = orders.filter(o => o.transactionType === "ONLINE_SHOP");
  const ids = new Set(online.map(o => o.id));
  const groups = { orders: {}, payments: {}, shipping: {}, customers: {}, categories: {}, refunds: {}, coupons: {}, offers: {} };
  const add = (section, label, amount) => { const row = groups[section][label] ||= { label, count: 0, amount: 0 }; row.count++; row.amount = Math.round((row.amount + Number(amount || 0)) * 100) / 100; };
  for (const order of online) {
    const net = Math.max(0, order.totalAmount - order.refundedAmount);
    add("orders", order.fulfillmentStatus || "PENDING", net);
    add("payments", order.paymentStatus || "UNKNOWN", order.paidAmount);
    add("shipping", order.deliveryState || "Not recorded", Math.max(0, order.totalAmount - order.subtotalAmount - order.taxAmount + order.discountAmount));
    add("customers", order.customerId ? "Registered customer orders" : "Guest orders", net);
    if (order.refundedAmount > 0) add("refunds", order.paymentStatus, order.refundedAmount);
  }
  const map = new Map(products.map(p => [p.id, p]));
  for (const item of items.filter(i => ids.has(i.saleOrderId))) {
    add("categories", map.get(item.productId)?.category?.name || "Uncategorized", item.quantity > 0 ? item.lineTotal * Math.max(0, item.quantity - item.quantityReturned) / item.quantity : 0);
  }
  let config = {}; try { config = JSON.parse(configJson || "{}"); } catch { /* Legacy invalid config has no attribution. */ }
  const seen = new Set();
  for (const redemption of config.storeCouponRedemptions || []) {
    const key = `${redemption.saleOrderId}:${redemption.couponId}`;
    if (!ids.has(redemption.saleOrderId) || seen.has(key)) continue;
    seen.add(key); add("coupons", redemption.couponCode || redemption.couponId, redemption.discountAmount);
  }
  if (!options.fromDate && !options.toDate && !options.restrictToAuthorized && (!options.branchId || options.branchId === "all") && (!options.channel || options.channel !== "offline")) {
    for (const offer of config.storeOffers || []) groups.offers[offer.id] = { label: offer.title, count: Number(offer.redemptionCount || 0), amount: Number(offer.totalDiscountGiven || 0) };
  }
  return { ...Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, Object.values(value)])), attributionNote: "Coupons use recorded redemptions linked to the selected orders. Offer totals are lifetime business aggregates and are shown only without date or branch restrictions. Shipping amounts are derived from recorded order totals; missing historical attribution is not inferred." };
}
