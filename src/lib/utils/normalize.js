/**
 * Centralized data normalization and validation utilities.
 * Prevents runtime crashes on undefined/null/incomplete branch-scoped API payloads
 * without silently fabricating invalid financial totals.
 */

export function asArray(value) {
  return Array.isArray(value) ? value : [];
}

export function asString(value, fallback = "") {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

export function asFiniteNumber(value, fallback = null) {
  if (value === null || value === undefined || value === "") return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function truncateLabel(value, maxLen = 18, fallback = "Unnamed") {
  const str = asString(value, fallback);
  if (maxLen <= 0 || str.length <= maxLen) return str;
  return `${str.slice(0, maxLen)}…`;
}

export function formatShortDateLabel(value, fallback = "—") {
  const str = asString(value, "");
  if (!str) return fallback;
  // ISO YYYY-MM-DD -> MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(5, 10);
  }
  return str.length > 10 ? str.slice(0, 10) : str;
}

export function normalizeDashboardProductSale(raw) {
  if (!raw || typeof raw !== "object") return null;
  const productName = asString(raw.productName ?? raw.name, "Deleted or Unknown Product");
  const sku = asString(raw.sku, "—");
  const categoryName = asString(raw.categoryName, "Uncategorized");
  const unitsSold = asFiniteNumber(raw.unitsSold ?? raw.netQuantity ?? raw.quantitySold, 0);
  const revenue = asFiniteNumber(raw.revenue, 0);

  return {
    productId: asString(raw.productId, `unknown-${sku}-${productName}`),
    productName,
    name: productName,
    sku,
    categoryName,
    unitsSold,
    netQuantity: asFiniteNumber(raw.netQuantity, unitsSold),
    quantitySold: asFiniteNumber(raw.quantitySold, unitsSold),
    revenue,
  };
}

export function normalizeDashboardBranchSale(raw) {
  if (!raw || typeof raw !== "object") return null;
  const branchLabel = asString(raw.branchLabel ?? raw.label, "Unknown Branch");
  return {
    branchId: asString(raw.branchId, branchLabel),
    branchLabel,
    label: branchLabel,
    orderCount: asFiniteNumber(raw.orderCount, 0),
    netSales: asFiniteNumber(raw.netSales, 0),
  };
}

export function normalizeDashboardPayload(raw) {
  if (!raw || typeof raw !== "object") return null;

  const salesRaw = raw.salesOverview;
  const salesOverview = salesRaw
    ? {
        totals: {
          orderCount: asFiniteNumber(salesRaw.totals?.orderCount, 0),
          grossSales: asFiniteNumber(salesRaw.totals?.grossSales, 0),
          netSales: asFiniteNumber(salesRaw.totals?.netSales, 0),
          taxCollected: asFiniteNumber(salesRaw.totals?.taxCollected, 0),
          discountsGiven: asFiniteNumber(salesRaw.totals?.discountsGiven, 0),
          refundedAmount: asFiniteNumber(salesRaw.totals?.refundedAmount, 0),
        },
        byDate: asArray(salesRaw.byDate)
          .filter((d) => d && typeof d === "object")
          .map((d) => ({
            date: asString(d.date, ""),
            orderCount: asFiniteNumber(d.orderCount, 0),
            grossSales: asFiniteNumber(d.grossSales, 0),
            netSales: asFiniteNumber(d.netSales, 0),
          })),
        byProduct: asArray(salesRaw.byProduct)
          .map(normalizeDashboardProductSale)
          .filter(Boolean),
        byBranch: asArray(salesRaw.byBranch)
          .map(normalizeDashboardBranchSale)
          .filter(Boolean),
        byPaymentMethod: asArray(salesRaw.byPaymentMethod).filter(
          (pm) => pm && typeof pm === "object"
        ),
      }
    : null;

  const invRaw = raw.inventoryOverview;
  const inventoryOverview = invRaw
    ? {
        totals: {
          totalSkus: asFiniteNumber(invRaw.totals?.totalSkus, 0),
          totalUnitsOnHand: asFiniteNumber(invRaw.totals?.totalUnitsOnHand, 0),
          totalAvailableUnits: asFiniteNumber(invRaw.totals?.totalAvailableUnits, 0),
          lowStockCount: asFiniteNumber(invRaw.totals?.lowStockCount, 0),
        },
        lowStockAlerts: asArray(invRaw.lowStockAlerts)
          .filter((item) => item && typeof item === "object")
          .map((item) => ({
            ...item,
            id: asString(item.id, `${item.branchId || "br"}-${item.productId || "pr"}`),
            productName: asString(item.productName ?? item.name, "Deleted or Unknown Product"),
            branchLabel: asString(item.branchLabel ?? item.label, "—"),
            availableQuantity: asFiniteNumber(item.availableQuantity, 0),
            reorderLevel: asFiniteNumber(item.reorderLevel, 0),
          })),
      }
    : null;

  return {
    ...raw,
    visibility: raw.visibility || {},
    filters: {
      branches: asArray(raw.filters?.branches).filter((b) => b && b.id),
      categories: asArray(raw.filters?.categories).filter((c) => c && c.id),
      products: asArray(raw.filters?.products).filter((p) => p && p.id),
    },
    salesOverview,
    inventoryOverview,
  };
}

export function normalizeReportPayload(raw) {
  if (!raw || typeof raw !== "object") return null;

  return {
    ...raw,
    filters: {
      branches: asArray(raw.filters?.branches).filter((b) => b && b.id),
      categories: asArray(raw.filters?.categories).filter((c) => c && c.id),
      products: asArray(raw.filters?.products).filter((p) => p && p.id),
    },
    salesReport: {
      byDate: asArray(raw.salesReport?.byDate)
        .filter((r) => r && typeof r === "object")
        .map((r) => ({
          ...r,
          date: asString(r.date, ""),
          netSales: asFiniteNumber(r.netSales, 0),
          orderCount: asFiniteNumber(r.orderCount, 0),
        })),
      byProduct: asArray(raw.salesReport?.byProduct)
        .map(normalizeDashboardProductSale)
        .filter(Boolean),
      byBranch: asArray(raw.salesReport?.byBranch)
        .map(normalizeDashboardBranchSale)
        .filter(Boolean),
      byPaymentMethod: asArray(raw.salesReport?.byPaymentMethod)
        .filter((pm) => pm && typeof pm === "object")
        .map((pm) => ({
          ...pm,
          method: asString(pm.method, "OTHER"),
          amount: asFiniteNumber(pm.amount, 0),
        })),
    },
    inventoryReport: {
      currentStock: asArray(raw.inventoryReport?.currentStock).filter(
        (i) => i && typeof i === "object"
      ),
      lowStockItems: asArray(raw.inventoryReport?.lowStockItems).filter(
        (i) => i && typeof i === "object"
      ),
      branchSummary: asArray(raw.inventoryReport?.branchSummary).filter(
        (b) => b && typeof b === "object"
      ),
      recentMovements: asArray(raw.inventoryReport?.recentMovements).filter(
        (m) => m && typeof m === "object"
      ),
    },
    purchaseReport: {
      totals: raw.purchaseReport?.totals || {
        orderCount: 0,
        totalAmount: 0,
        paidAmount: 0,
        outstandingAmount: 0,
      },
      bySupplier: asArray(raw.purchaseReport?.bySupplier)
        .filter((s) => s && typeof s === "object")
        .map((s) => ({
          ...s,
          companyName: asString(s.companyName, "Unknown Supplier"),
          paidAmount: asFiniteNumber(s.paidAmount, 0),
          outstandingAmount: asFiniteNumber(s.outstandingAmount, 0),
          totalAmount: asFiniteNumber(s.totalAmount, 0),
          orderCount: asFiniteNumber(s.orderCount, 0),
        })),
      byDate: asArray(raw.purchaseReport?.byDate).filter((d) => d && typeof d === "object"),
    },
  };
}
