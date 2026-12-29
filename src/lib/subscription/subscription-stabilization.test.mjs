import assert from "node:assert/strict";
import test from "node:test";
import {
  calculatePlanGstBreakdown,
  FEATURE_CATEGORIES,
  normalizeUnifiedPlan,
  planIncludesFeature,
  sortUnifiedPlans,
  STRUCTURED_FEATURE_CATALOG,
} from "./planCatalog.js";
import {
  calculateBillingSummary,
  calculateRecurringRevenueMetrics,
} from "../admin/billing.js";
import { PLAN_QUOTAS, validateRegistrationPayload } from "../auth/register.js";

test("1. Trial plans are strictly separated from paid plans and have no misleading recurring price", () => {
  const trial = normalizeUnifiedPlan(
    {
      id: "plan-trial-1",
      code: "FREE_TRIAL_14",
      name: "14-Day Free Trial",
      tagline: "Try everything free",
      price: 999,
      annualPrice: 9999,
      validityDays: 14,
      maxBranches: 2,
      maxEmployees: 5,
      maxCustomers: 500,
      featuresJson: JSON.stringify(["POS_BILLING", "ONLINE_SHOP"]),
      isActive: true,
    },
    {
      category: "TRIAL",
      billingCycle: "TRIAL",
      headline: "Explore Vaniga Valagam",
      trialConfig: {
        durationDays: 14,
        paymentMethodRequired: false,
        autoConvertToPaid: false,
        expiryBehavior: "LOCK_PAID_FEATURES",
      },
    }
  );

  assert.equal(trial.category, "TRIAL");
  assert.equal(trial.billingCycle, "TRIAL");
  assert.equal(trial.isTrial, true);
  assert.equal(trial.price, 0);
  assert.equal(trial.annualPrice, 0);
  assert.equal(trial.gstRate, 0);
  assert.equal(trial.gstBreakdown.finalPrice, 0);
  assert.equal(trial.trialConfig.durationDays, 14);
  assert.equal(trial.headline, "Explore Vaniga Valagam");
});

test("2. Monthly and Yearly paid plans preserve independent pricing and billing cycles", () => {
  const monthly = normalizeUnifiedPlan(
    { id: "m1", code: "STARTER_M", name: "Starter Monthly", price: 1000, annualPrice: 0, validityDays: 30, maxBranches: 1, maxEmployees: 3, maxCustomers: 500, featuresJson: '["POS_BILLING"]', isActive: true },
    { category: "PAID", billingCycle: "MONTHLY", sortOrder: 10, gstRate: 18, gstInclusive: false }
  );
  const yearly = normalizeUnifiedPlan(
    { id: "y1", code: "STARTER_Y", name: "Starter Yearly", price: 0, annualPrice: 9600, validityDays: 365, maxBranches: 1, maxEmployees: 3, maxCustomers: 500, featuresJson: '["POS_BILLING"]', isActive: true },
    { category: "PAID", billingCycle: "YEARLY", sortOrder: 20, gstRate: 18, gstInclusive: false }
  );

  assert.equal(monthly.billingCycle, "MONTHLY");
  assert.equal(monthly.gstBreakdown.basePrice, 1000);
  assert.equal(monthly.gstBreakdown.finalPrice, 1180);

  assert.equal(yearly.billingCycle, "YEARLY");
  assert.equal(yearly.gstBreakdown.basePrice, 9600);
  assert.equal(yearly.gstBreakdown.finalPrice, 11328);
});

test("3. Plans are sorted deterministically by sortOrder", () => {
  const sorted = sortUnifiedPlans([
    { code: "C", name: "C", sortOrder: 30, price: 100 },
    { code: "A", name: "A", sortOrder: 10, price: 500 },
    { code: "B", name: "B", sortOrder: 20, price: 200 },
  ]);
  assert.deepEqual(sorted.map((p) => p.code), ["A", "B", "C"]);
});

test("4. Structured feature catalog covers all 8 categories and matches keys accurately", () => {
  assert.equal(FEATURE_CATEGORIES.length, 8);
  const catKeys = new Set(FEATURE_CATEGORIES.map((c) => c.key));
  for (const feat of STRUCTURED_FEATURE_CATALOG) {
    assert.ok(catKeys.has(feat.category), `Unknown category ${feat.category}`);
    assert.ok(feat.key && feat.name && feat.description);
  }
  assert.equal(planIncludesFeature(["POS_BILLING", "ONLINE_SHOP"], "online_shop"), true);
  assert.equal(planIncludesFeature(["POS_BILLING"], "CUSTOM_DOMAINS"), false);
});

test("5. GST intra-state tax-exclusive calculation (CGST + SGST)", () => {
  const res = calculatePlanGstBreakdown({
    price: 1000,
    gstRate: 18,
    gstInclusive: false,
    supplierState: "Karnataka",
    recipientState: "Karnataka",
  });
  assert.equal(res.supplyType, "INTRA_STATE");
  assert.equal(res.basePrice, 1000);
  assert.equal(res.cgstRate, 9);
  assert.equal(res.cgstAmount, 90);
  assert.equal(res.sgstRate, 9);
  assert.equal(res.sgstAmount, 90);
  assert.equal(res.igstAmount, 0);
  assert.equal(res.gstAmount, 180);
  assert.equal(res.finalPrice, 1180);
});

test("6. GST inter-state tax-exclusive calculation (IGST)", () => {
  const res = calculatePlanGstBreakdown({
    price: 1000,
    gstRate: 18,
    gstInclusive: false,
    supplierState: "Maharashtra",
    recipientState: "Tamil Nadu",
  });
  assert.equal(res.supplyType, "INTER_STATE");
  assert.equal(res.basePrice, 1000);
  assert.equal(res.cgstAmount, 0);
  assert.equal(res.sgstAmount, 0);
  assert.equal(res.igstRate, 18);
  assert.equal(res.igstAmount, 180);
  assert.equal(res.finalPrice, 1180);
});

test("7. GST tax-inclusive extraction preserves exact total", () => {
  const res = calculatePlanGstBreakdown({
    price: 1180,
    gstRate: 18,
    gstInclusive: true,
    supplierState: "Tamil Nadu",
    recipientState: "Tamil Nadu",
  });
  assert.equal(res.basePrice, 1000);
  assert.equal(res.gstAmount, 180);
  assert.equal(res.cgstAmount, 90);
  assert.equal(res.sgstAmount, 90);
  assert.equal(res.finalPrice, 1180);
});

test("8. Revenue calculation excludes trials, FREE_PLAN, pending, failed, simulated, and duplicates", () => {
  const payments = [
    { id: "p1", amount: 1180, status: "VERIFIED", provider: "RAZORPAY_LIVE", providerPaymentId: "pay_1", createdAt: "2026-12-01T10:00:00Z" },
    // Duplicate providerPaymentId
    { id: "p2", amount: 1180, status: "VERIFIED", provider: "RAZORPAY_LIVE", providerPaymentId: "pay_1", createdAt: "2026-12-01T10:01:00Z" },
    // Duplicate row id
    { id: "p1", amount: 1180, status: "VERIFIED", provider: "RAZORPAY_LIVE", providerPaymentId: "pay_1", createdAt: "2026-12-01T10:00:00Z" },
    // Mock sandbox verified — excluded
    { id: "p3", amount: 5000, status: "VERIFIED", provider: "MOCK_SANDBOX", providerPaymentId: "mock_1", createdAt: "2026-12-02T10:00:00Z" },
    // Razorpay test verified — excluded
    { id: "p4", amount: 2500, status: "VERIFIED", provider: "RAZORPAY_TEST", providerPaymentId: "pay_t1", createdAt: "2026-12-03T10:00:00Z" },
    // Pending — excluded
    { id: "p5", amount: 42387, status: "PENDING", provider: "UNCONFIGURED", createdAt: "2026-12-04T10:00:00Z" },
    // Failed — excluded
    { id: "p6", amount: 2500, status: "FAILED", provider: "RAZORPAY_LIVE", createdAt: "2026-12-05T10:00:00Z" },
    // Free plan — excluded
    { id: "p7", amount: 0, status: "VERIFIED", provider: "FREE_PLAN", createdAt: "2026-12-06T10:00:00Z" },
  ];
  const invoices = [
    { paymentId: "p1", subtotalAmount: 1000, taxAmount: 180, totalAmount: 1180 },
  ];
  const refunds = [
    { status: "PROCESSED", gatewayProvider: "RAZORPAY_LIVE", refundAmount: 180, processedAt: "2026-12-10T10:00:00Z" },
  ];

  const summary = calculateBillingSummary(payments, { invoices, refunds });
  assert.equal(summary.totalVerifiedRevenue, 1180);
  assert.equal(summary.totalCollectedRevenue, 1000);
  assert.equal(summary.revenueExcludingGst, 1000);
  assert.equal(summary.gstCollected, 180);
  assert.equal(summary.refundedTotal, 180);
  assert.equal(summary.simulatedAmount, 7500);
  assert.equal(summary.simulatedCount, 2);
  assert.equal(summary.pendingAmount, 42387);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.failedAmount, 2500);
  assert.equal(summary.failedCount, 1);
  assert.equal(summary.freeVerifiedCount, 1);
});

test("9. MRR and ARR run-rate calculation handles monthly & yearly and excludes trials", () => {
  const subs = [
    { id: "s1", status: "ACTIVE", planCode: "M1", billingCycle: "MONTHLY" },
    { id: "s2", status: "ACTIVE", planCode: "Y1", billingCycle: "YEARLY" },
    { id: "s3", status: "TRIAL", planCode: "M1", billingCycle: "TRIAL" },
  ];
  const plans = [
    { code: "M1", price: 1000, annualPrice: 12000 },
    { code: "Y1", price: 2000, annualPrice: 12000 },
  ];
  const { mrr, arr } = calculateRecurringRevenueMetrics(subs, plans, []);
  assert.equal(mrr, 2000); // 1000 + 12000/12
  assert.equal(arr, 24000);
});

test("10. Registration payload validation accepts dynamic DB plan codes and TRIAL billing cycle", () => {
  const res = validateRegistrationPayload({
    ownerFullName: "Test Owner",
    ownerEmail: "owner@example.com",
    password: "Password123",
    businessName: "Test Store",
    businessType: "Grocery Store",
    branchName: "Main Branch",
    branchCode: "MAIN-01",
    addressLine1: "123 Market St",
    city: "Chennai",
    state: "Tamil Nadu",
    postalCode: "600001",
    country: "IN",
    currency: "INR",
    timezone: "Asia/Kolkata",
    planCode: "STARTER_TRIAL_14",
    billingCycle: "TRIAL",
    acceptedTerms: true,
  });
  assert.equal(res.valid, true);
  assert.equal(res.data.planCode, "STARTER_TRIAL_14");
  assert.equal(res.data.billingCycle, "TRIAL");
});

test("11. Default new business quotas enforce 7-day trial and reduced Premium limits", () => {
  assert.equal(PLAN_QUOTAS.FREE.maxBranches, 1);
  assert.equal(PLAN_QUOTAS.FREE.maxUsers, 2);
  assert.equal(PLAN_QUOTAS.FREE.trialDays, 0);

  assert.equal(PLAN_QUOTAS.BASIC.maxBranches, 3);
  assert.equal(PLAN_QUOTAS.BASIC.maxUsers, 10);
  assert.equal(PLAN_QUOTAS.BASIC.trialDays, 7);

  assert.equal(PLAN_QUOTAS.PREMIUM.maxBranches, 10);
  assert.equal(PLAN_QUOTAS.PREMIUM.maxUsers, 25);
  assert.equal(PLAN_QUOTAS.PREMIUM.trialDays, 7);
});
