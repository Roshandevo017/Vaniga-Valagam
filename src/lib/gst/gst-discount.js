import {
  calculateOrderDiscounts,
  evaluateSingleOffer,
} from "@/lib/loyalty/discountEngine";

/**
 * Shared GST-aware Discount Engine bridge.
 * Reuses the centralized discount engine so line/order/promo/loyalty discounts
 * reduce each product's taxable value before GST calculation without duplication.
 */
export { calculateOrderDiscounts, evaluateSingleOffer };
