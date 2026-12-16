import test from "node:test";
import assert from "node:assert/strict";
import {
  asArray,
  asFiniteNumber,
  asString,
  formatShortDateLabel,
  normalizeDashboardBranchSale,
  normalizeDashboardPayload,
  normalizeDashboardProductSale,
  normalizeReportPayload,
  truncateLabel,
} from "./normalize.js";

test("normalizeDashboardProductSale handles reports API shape (name/netQuantity) and missing/deleted products", () => {
  const fromReportsShape = normalizeDashboardProductSale({
    productId: "prod-1",
    name: "Organic Green Tea 250g",
    sku: "TEA-001",
    netQuantity: 14,
    revenue: 4200,
  });
  assert.equal(fromReportsShape.productName, "Organic Green Tea 250g");
  assert.equal(fromReportsShape.name, "Organic Green Tea 250g");
  assert.equal(fromReportsShape.unitsSold, 14);
  assert.equal(fromReportsShape.revenue, 4200);

  const deletedProduct = normalizeDashboardProductSale({
    productId: "prod-deleted",
    productName: undefined,
    name: null,
    sku: "",
    revenue: undefined,
  });
  assert.equal(deletedProduct.productName, "Deleted or Unknown Product");
  assert.equal(deletedProduct.sku, "—");
  assert.equal(deletedProduct.revenue, 0);
  assert.equal(deletedProduct.unitsSold, 0);
});

test("normalizeDashboardPayload safely normalizes invalid arrays, null branch labels, and empty branch sales", () => {
  const emptyBranch = normalizeDashboardPayload({
    visibility: { canViewSales: true },
    filters: { branches: null, categories: undefined },
    salesOverview: {
      totals: {},
      byDate: [null, { date: "2026-12-16", netSales: "1500", orderCount: 2 }, { date: undefined }],
      byProduct: [
        undefined,
        { productId: "p1", name: undefined, revenue: NaN },
        { productId: "p2", name: "Cardamom Pods 500g", netQuantity: 3, revenue: 1200 },
      ],
      byBranch: [{ branchId: "b1", label: "MDU · Madurai", netSales: 1500, orderCount: 2 }],
    },
    inventoryOverview: {
      totals: {},
      lowStockAlerts: [{ id: "inv-1", productName: null, branchLabel: undefined }],
    },
  });

  assert.deepEqual(emptyBranch.filters.branches, []);
  assert.equal(emptyBranch.salesOverview.byProduct.length, 2);
  assert.equal(emptyBranch.salesOverview.byProduct[0].productName, "Deleted or Unknown Product");
  assert.equal(emptyBranch.salesOverview.byProduct[0].revenue, 0);
  assert.equal(emptyBranch.salesOverview.byProduct[1].productName, "Cardamom Pods 500g");
  assert.equal(emptyBranch.salesOverview.byBranch[0].branchLabel, "MDU · Madurai");
  assert.equal(emptyBranch.inventoryOverview.lowStockAlerts[0].productName, "Deleted or Unknown Product");
});

test("normalizeReportPayload and string/date helpers never throw on null/undefined", () => {
  assert.equal(truncateLabel(undefined, 18, "Fallback"), "Fallback");
  assert.equal(truncateLabel("12345678901234567890", 18), "123456789012345678…");
  assert.equal(formatShortDateLabel(undefined), "—");
  assert.equal(formatShortDateLabel("2026-12-16T10:00:00Z"), "12-16");
  assert.equal(asFiniteNumber("not-a-number", null), null);
  assert.deepEqual(asArray(null), []);
  assert.equal(asString("  ", "default"), "default");

  const report = normalizeReportPayload({
    salesReport: {
      byDate: [{ date: null, netSales: 100 }],
      byProduct: [{ productId: "x", name: "", revenue: 50 }],
      byBranch: [{ branchId: "b", label: null }],
      byPaymentMethod: [{ method: undefined, amount: 50 }],
    },
    purchaseReport: {
      bySupplier: [{ companyName: undefined, paidAmount: 100, outstandingAmount: 20 }],
    },
  });

  assert.equal(report.salesReport.byDate[0].date, "");
  assert.equal(report.salesReport.byProduct[0].name, "Deleted or Unknown Product");
  assert.equal(report.salesReport.byBranch[0].label, "Unknown Branch");
  assert.equal(report.salesReport.byPaymentMethod[0].method, "OTHER");
  assert.equal(report.purchaseReport.bySupplier[0].companyName, "Unknown Supplier");
  assert.equal(normalizeDashboardBranchSale(null), null);
});
