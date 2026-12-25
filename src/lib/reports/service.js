import { spreadsheetText } from "./validation";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { buildStorefrontReport } from "./storefront";

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const Q_ALL_REPORT_DATA = `
  query GetAllReportData($businessId: UUID!) {
    onlineShops(where: {businessId: {eq: $businessId}}, limit: 1) { deliveryConfigJson }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
    productCategories(where: { businessId: { eq: $businessId } }) {
      id
      name
    }
    products(where: { businessId: { eq: $businessId } }) {
      id
      categoryId
      branchId
      name
      sku
      costPrice
      sellingPrice
      isActive
      category {
        id
        name
      }
    }
    customers(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      segment
      loyaltyPoints
      isActive
    }
    suppliers(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      companyName
      outstandingAmount
      isActive
    }
    saleOrders(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      saleNumber
      transactionType
      fulfillmentStatus
      paymentStatus
      paidAmount
      customerId
      deliveryState
      status
      subtotalAmount
      discountAmount
      taxAmount
      totalAmount
      refundedAmount
      soldAt
      branch {
        id
        code
        name
      }
    }
    saleItems(where: { businessId: { eq: $businessId } }) {
      id
      saleOrderId
      productId
      quantity
      quantityReturned
      discountAmount
      taxAmount
      lineTotal
    }
    salePayments(where: { businessId: { eq: $businessId } }) {
      id
      saleOrderId
      amount
      paymentMethod
      paidAt
    }
    purchaseOrders(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      supplierId
      purchaseNumber
      status
      totalAmount
      paidAmount
      purchaseDate
      supplier {
        id
        companyName
      }
    }
    expenses(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      categoryId
      title
      amount
      status
      expenseDate
      category {
        id
        name
      }
      branch {
        id
        code
        name
      }
    }
    inventoryItems(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      productId
      quantityOnHand
      reservedQuantity
      reorderLevel
      branch {
        id
        code
        name
      }
      product {
        id
        categoryId
        name
        sku
      }
    }
    stockMovements(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      productId
      movementType
      quantityChange
      quantityBefore
      quantityAfter
      reason
      createdAt
      branch {
        id
        code
        name
      }
      product {
        id
        name
        sku
      }
      user {
        id
        fullName
      }
    }
  }
`;

export function getReportPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const canRead = hasPermission(perms, "reports:read");
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  return { canRead, isBusinessWide };
}

function inDateRange(isoDate, fromMs, toMs) {
  if (!isoDate) return false;
  const ms = new Date(isoDate).getTime();
  if (Number.isNaN(ms)) return false;
  if (fromMs !== null && ms < fromMs) return false;
  if (toMs !== null && ms > toMs) return false;
  return true;
}

export async function generateBusinessReports(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_ALL_REPORT_DATA, { businessId });

  const allBranches = data?.branches || [];
  const categories = (data?.productCategories || []).sort((a, b) =>
    String(a.name).localeCompare(String(b.name))
  );
  const allProducts = data?.products || [];
  const productMap = new Map(allProducts.map((p) => [p.id, p]));
  const branchMap = new Map(allBranches.map((b) => [b.id, b]));

  const allowedBranchIds =
    options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
      ? new Set(options.authorizedBranchIds)
      : null;

  const selectedBranchId =
    options.branchId && options.branchId !== "all" ? String(options.branchId).trim() : null;
  const selectedCategoryId =
    options.categoryId && options.categoryId !== "all"
      ? String(options.categoryId).trim()
      : null;
  const selectedProductId =
    options.productId && options.productId !== "all"
      ? String(options.productId).trim()
      : null;

  const fromMs = options.fromDate ? new Date(`${options.fromDate}T00:00:00.000Z`).getTime() : null;
  const toMs = options.toDate ? new Date(`${options.toDate}T23:59:59.999Z`).getTime() : null;

  const branchAllowed = (bId) => {
    if (allowedBranchIds && !allowedBranchIds.has(bId)) return false;
    if (selectedBranchId && bId !== selectedBranchId) return false;
    return true;
  };

  const productMatchesFilter = (pId) => {
    if (selectedProductId && pId !== selectedProductId) return false;
    if (selectedCategoryId) {
      const p = productMap.get(pId);
      if (!p || p.categoryId !== selectedCategoryId) return false;
    }
    return true;
  };

  // 1. Sales Reports (exclude CANCELLED orders)
  const filteredSales = (data?.saleOrders || []).filter(
    (s) =>
      s.status !== "CANCELLED" &&
      s.fulfillmentStatus !== "CANCELLED" &&
      (options.channel !== "online" || s.transactionType === "ONLINE_SHOP") &&
      (options.channel !== "offline" || s.transactionType !== "ONLINE_SHOP") &&
      branchAllowed(s.branchId) &&
      inDateRange(s.soldAt, fromMs, toMs)
  );
  const filteredSaleIdSet = new Set(filteredSales.map((s) => s.id));
  const filteredSaleItems = (data?.saleItems || []).filter(
    (si) => filteredSaleIdSet.has(si.saleOrderId) && productMatchesFilter(si.productId)
  );
  const filteredSalePayments = (data?.salePayments || []).filter((sp) =>
    filteredSaleIdSet.has(sp.saleOrderId)
  );

  // If product/category filter is active, compute revenue from matching saleItems; else from saleOrders
  const hasProductFilter = Boolean(selectedCategoryId || selectedProductId);
  let grossSales = 0;
  let netSales = 0;
  let taxCollected = 0;
  let discountsGiven = 0;
  let refundedAmount = 0;

  const selectedTotals = new Map();
  if (hasProductFilter) {
    for (const si of filteredSaleItems) {
      const netQty = Math.max(0, si.quantity - si.quantityReturned);
      const unitNet = si.quantity > 0 ? Number(si.lineTotal || 0) / si.quantity : 0;
      const totals = selectedTotals.get(si.saleOrderId) || { gross: 0, net: 0 };
      totals.gross = round2(totals.gross + Number(si.lineTotal || 0));
      totals.net = round2(totals.net + unitNet * netQty);
      selectedTotals.set(si.saleOrderId, totals);
      grossSales = round2(grossSales + Number(si.lineTotal || 0));
      netSales = round2(netSales + unitNet * netQty);
      taxCollected = round2(taxCollected + Number(si.taxAmount || 0));
      discountsGiven = round2(discountsGiven + Number(si.discountAmount || 0));
    }
    refundedAmount = round2(Math.max(0, grossSales - netSales));
  } else {
    for (const s of filteredSales) {
      grossSales = round2(grossSales + Number(s.totalAmount || 0));
      refundedAmount = round2(refundedAmount + Number(s.refundedAmount || 0));
      taxCollected = round2(taxCollected + Number(s.taxAmount || 0));
      discountsGiven = round2(discountsGiven + Number(s.discountAmount || 0));
    }
    netSales = round2(Math.max(0, grossSales - refundedAmount));
  }

  const salesByDateMap = new Map();
  const salesByBranchMap = new Map();
  for (const s of filteredSales) {
    const dateKey = String(s.soldAt || "").slice(0, 10) || "Unknown";
    const selected = selectedTotals.get(s.id);
    if (hasProductFilter && !selected) continue;
    const gross = selected?.gross ?? Number(s.totalAmount || 0);
    const sNet = selected?.net ?? Math.max(0, gross - Number(s.refundedAmount || 0));
    const prevD = salesByDateMap.get(dateKey) || { date: dateKey, orderCount: 0, grossSales: 0, netSales: 0 };
    prevD.orderCount += 1;
    prevD.grossSales = round2(prevD.grossSales + gross);
    prevD.netSales = round2(prevD.netSales + sNet);
    salesByDateMap.set(dateKey, prevD);

    const bLabel = s.branch ? `${s.branch.code} · ${s.branch.name}` : "Unknown";
    const prevB = salesByBranchMap.get(s.branchId) || { branchId: s.branchId, label: bLabel, orderCount: 0, netSales: 0 };
    prevB.orderCount += 1;
    prevB.netSales = round2(prevB.netSales + sNet);
    salesByBranchMap.set(s.branchId, prevB);
  }

  const salesByProductMap = new Map();
  let cogsSum = 0;
  let cogsCalculable = filteredSaleItems.length > 0;
  for (const si of filteredSaleItems) {
    const p = productMap.get(si.productId);
    const netQty = Math.max(0, si.quantity - si.quantityReturned);
    const unitNet = si.quantity > 0 ? Number(si.lineTotal || 0) / si.quantity : 0;
    const rev = round2(unitNet * netQty);

    const resolvedName =
      typeof p?.name === "string" && p.name.trim()
        ? p.name.trim()
        : "Deleted or Unknown Product";
    const prevP = salesByProductMap.get(si.productId) || {
      productId: si.productId,
      productName: resolvedName,
      name: resolvedName,
      sku: p?.sku || "—",
      categoryName: p?.category?.name || "Uncategorized",
      quantitySold: 0,
      netQuantity: 0,
      unitsSold: 0,
      revenue: 0,
    };
    prevP.quantitySold += si.quantity;
    prevP.netQuantity += netQty;
    prevP.unitsSold += netQty;
    prevP.revenue = round2(prevP.revenue + rev);
    salesByProductMap.set(si.productId, prevP);

    if (p && p.costPrice !== null && p.costPrice !== undefined) {
      cogsSum = round2(cogsSum + netQty * Number(p.costPrice));
    } else {
      cogsCalculable = false;
    }
  }

  const salesByPaymentMap = new Map();
  for (const sp of filteredSalePayments) {
    const prevPay = salesByPaymentMap.get(sp.paymentMethod) || {
      method: sp.paymentMethod,
      count: 0,
      amount: 0,
    };
    prevPay.count += 1;
    prevPay.amount = round2(prevPay.amount + Number(sp.amount || 0));
    salesByPaymentMap.set(sp.paymentMethod, prevPay);
  }

  // 2. Inventory Reports
  const filteredInventory = (data?.inventoryItems || [])
    .filter((inv) => branchAllowed(inv.branchId) && productMatchesFilter(inv.productId))
    .map((inv) => {
      const onHand = Number(inv.quantityOnHand || 0);
      const reserved = Number(inv.reservedQuantity || 0);
      const available = onHand - reserved;
      const reorderLevel = Number(inv.reorderLevel || 0);
      const p = productMap.get(inv.productId);
      return {
        id: inv.id,
        branchId: inv.branchId,
        branchLabel: inv.branch ? `${inv.branch.code} · ${inv.branch.name}` : "—",
        productId: inv.productId,
        productName: inv.product?.name || p?.name || "Unknown",
        sku: inv.product?.sku || p?.sku || "—",
        categoryName: p?.category?.name || "Uncategorized",
        quantityOnHand: onHand,
        reservedQuantity: reserved,
        availableQuantity: available,
        reorderLevel,
        isLowStock: reorderLevel > 0 && available <= reorderLevel,
      };
    });

  const invBranchMap = new Map();
  for (const item of filteredInventory) {
    const prev = invBranchMap.get(item.branchId) || {
      branchId: item.branchId,
      label: item.branchLabel,
      skuCount: 0,
      totalOnHand: 0,
      totalAvailable: 0,
      lowStockCount: 0,
    };
    prev.skuCount += 1;
    prev.totalOnHand += item.quantityOnHand;
    prev.totalAvailable += item.availableQuantity;
    if (item.isLowStock) prev.lowStockCount += 1;
    invBranchMap.set(item.branchId, prev);
  }

  const filteredMovements = (data?.stockMovements || [])
    .filter(
      (m) =>
        branchAllowed(m.branchId) &&
        productMatchesFilter(m.productId) &&
        inDateRange(m.createdAt, fromMs, toMs)
    )
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 50);

  // 3. Purchase Reports (exclude CANCELLED & DRAFT from financial purchase totals; include APPROVED/RECEIVED/SUBMITTED)
  const filteredPurchases = (data?.purchaseOrders || []).filter(
    (po) =>
      po.status !== "CANCELLED" &&
      po.status !== "DRAFT" &&
      branchAllowed(po.branchId) &&
      inDateRange(po.purchaseDate, fromMs, toMs)
  );
  const purchaseBySupplierMap = new Map();
  const purchaseByDateMap = new Map();
  let purchaseTotalAmount = 0;
  let purchasePaidAmount = 0;

  for (const po of filteredPurchases) {
    const tot = Number(po.totalAmount || 0);
    const paid = Number(po.paidAmount || 0);
    const out = round2(Math.max(0, tot - paid));
    purchaseTotalAmount = round2(purchaseTotalAmount + tot);
    purchasePaidAmount = round2(purchasePaidAmount + paid);

    const sName = po.supplier?.companyName || "Unknown Supplier";
    const prevS = purchaseBySupplierMap.get(po.supplierId) || {
      supplierId: po.supplierId,
      companyName: sName,
      orderCount: 0,
      totalAmount: 0,
      paidAmount: 0,
      outstandingAmount: 0,
    };
    prevS.orderCount += 1;
    prevS.totalAmount = round2(prevS.totalAmount + tot);
    prevS.paidAmount = round2(prevS.paidAmount + paid);
    prevS.outstandingAmount = round2(prevS.outstandingAmount + out);
    purchaseBySupplierMap.set(po.supplierId, prevS);

    const dKey = String(po.purchaseDate || "").slice(0, 10) || "Unknown";
    const prevD = purchaseByDateMap.get(dKey) || {
      date: dKey,
      orderCount: 0,
      totalAmount: 0,
      paidAmount: 0,
    };
    prevD.orderCount += 1;
    prevD.totalAmount = round2(prevD.totalAmount + tot);
    prevD.paidAmount = round2(prevD.paidAmount + paid);
    purchaseByDateMap.set(dKey, prevD);
  }

  // 4. Expense Reports (exclude REJECTED)
  const filteredExpenses = (data?.expenses || []).filter(
    (e) =>
      e.status !== "REJECTED" &&
      branchAllowed(e.branchId) &&
      inDateRange(e.expenseDate, fromMs, toMs)
  );
  const expByCatMap = new Map();
  const expByBranchMap = new Map();
  const expByDateMap = new Map();
  let totalExpenses = 0;
  let approvedExpenses = 0;

  for (const e of filteredExpenses) {
    const amt = Number(e.amount || 0);
    totalExpenses = round2(totalExpenses + amt);
    if (e.status === "APPROVED") approvedExpenses = round2(approvedExpenses + amt);

    const cName = e.category?.name || "Uncategorized";
    expByCatMap.set(cName, round2((expByCatMap.get(cName) || 0) + amt));

    const bLabel = e.branch ? `${e.branch.code} · ${e.branch.name}` : "Unknown";
    expByBranchMap.set(bLabel, round2((expByBranchMap.get(bLabel) || 0) + amt));

    const dKey = String(e.expenseDate || "").slice(0, 10) || "Unknown";
    expByDateMap.set(dKey, round2((expByDateMap.get(dKey) || 0) + amt));
  }

  // 5. Customer Summary
  const filteredCustomers = (data?.customers || []).filter(
    (c) => !c.branchId || branchAllowed(c.branchId)
  );

  // 6. Financial Report (Never represent revenue as profit; compute gross profit only when COGS & sales data exist)
  const estimatedCogs = cogsCalculable ? cogsSum : null;
  const grossProfit =
    estimatedCogs !== null ? round2(netSales - estimatedCogs) : null;
  const grossMarginPercent =
    grossProfit !== null && netSales > 0
      ? round2((grossProfit / netSales) * 100)
      : null;

  return {
    filters: {
      branches: allowedBranchIds
        ? allBranches.filter((b) => allowedBranchIds.has(b.id))
        : allBranches,
      categories,
      products: allProducts.map((p) => ({ id: p.id, name: p.name, sku: p.sku })),
    },
    dashboard: {
      salesSummary: {
        orderCount: hasProductFilter ? selectedTotals.size : filteredSales.length,
        grossSales,
        netSales,
        taxCollected,
        discountsGiven,
        refundedAmount,
      },
      purchaseSummary: {
        orderCount: filteredPurchases.length,
        totalAmount: purchaseTotalAmount,
        paidAmount: purchasePaidAmount,
        outstandingAmount: round2(Math.max(0, purchaseTotalAmount - purchasePaidAmount)),
      },
      expenseSummary: {
        expenseCount: filteredExpenses.length,
        totalRecorded: totalExpenses,
        approvedSpend: approvedExpenses,
      },
      inventorySummary: {
        totalSkus: filteredInventory.length,
        totalOnHand: filteredInventory.reduce((s, i) => s + i.quantityOnHand, 0),
        totalReserved: filteredInventory.reduce((s, i) => s + i.reservedQuantity, 0),
        totalAvailable: filteredInventory.reduce((s, i) => s + i.availableQuantity, 0),
        lowStockCount: filteredInventory.filter((i) => i.isLowStock).length,
      },
      customerSummary: {
        totalCustomers: filteredCustomers.length,
        activeCustomers: filteredCustomers.filter((c) => c.isActive).length,
        vipCustomers: filteredCustomers.filter((c) => c.segment === "VIP").length,
        totalLoyaltyPoints: filteredCustomers.reduce(
          (s, c) => s + Number(c.loyaltyPoints || 0),
          0
        ),
      },
    },
    storefrontReport: buildStorefrontReport(filteredSales, filteredSaleItems, allProducts, data?.onlineShops?.[0]?.deliveryConfigJson, options),
    salesReport: {
      byDate: Array.from(salesByDateMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
      byProduct: Array.from(salesByProductMap.values()).sort(
        (a, b) => b.revenue - a.revenue
      ),
      byBranch: Array.from(salesByBranchMap.values()).sort(
        (a, b) => b.netSales - a.netSales
      ),
      byPaymentMethod: Array.from(salesByPaymentMap.values()).sort(
        (a, b) => b.amount - a.amount
      ),
    },
    inventoryReport: {
      currentStock: filteredInventory,
      lowStockItems: filteredInventory.filter((i) => i.isLowStock),
      branchSummary: Array.from(invBranchMap.values()),
      recentMovements: filteredMovements,
    },
    purchaseReport: {
      totals: {
        orderCount: filteredPurchases.length,
        totalAmount: purchaseTotalAmount,
        paidAmount: purchasePaidAmount,
        outstandingAmount: round2(Math.max(0, purchaseTotalAmount - purchasePaidAmount)),
      },
      bySupplier: Array.from(purchaseBySupplierMap.values()).sort(
        (a, b) => b.totalAmount - a.totalAmount
      ),
      byDate: Array.from(purchaseByDateMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    },
    expenseReport: {
      totalRecorded: totalExpenses,
      approvedSpend: approvedExpenses,
      byCategory: Array.from(expByCatMap.entries()).map(([label, amount]) => ({
        label,
        amount,
      })),
      byBranch: Array.from(expByBranchMap.entries()).map(([label, amount]) => ({
        label,
        amount,
      })),
      byDate: Array.from(expByDateMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, amount]) => ({ date, amount })),
    },
    financialReport: {
      netSalesRevenue: netSales,
      cogsAvailable: cogsCalculable,
      estimatedCogs,
      grossProfit,
      grossMarginPercent,
      totalActiveExpenses: totalExpenses,
      approvedExpenses,
      netOperatingCashDelta: round2(netSales - totalExpenses),
    },
  };
}

function escapeCsvCell(val) {
  const s = spreadsheetText(val);
  if (/[,"\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildReportCsv(report, section = "sales") {
  const validSections = new Set(["sales", "online", "inventory", "purchases", "expenses", "financial"]);
  if (!validSections.has(section)) {
    throw Object.assign(new Error(`Unsupported report section: ${section}`), { status: 422, code: "VALIDATION_ERROR" });
  }
  let headers = [];
  let rows = [];

  if (section === "online") {
    headers = ["Section", "Group", "Count", "Amount"];
    rows = Object.entries(report.storefrontReport || {}).filter(([, value]) => Array.isArray(value)).flatMap(([key, value]) => value.map(r => [key, r.label, r.count, r.amount]));
  } else if (section === "inventory") {
    headers = ["Product", "SKU", "Category", "Branch", "On Hand", "Reserved", "Available", "Reorder Level", "Low Stock"];
    rows = report.inventoryReport.currentStock.map((i) => [
      i.productName,
      i.sku,
      i.categoryName,
      i.branchLabel,
      i.quantityOnHand,
      i.reservedQuantity,
      i.availableQuantity,
      i.reorderLevel,
      i.isLowStock ? "YES" : "NO",
    ]);
  } else if (section === "purchases") {
    headers = ["Supplier", "Orders", "Total Amount", "Paid Amount", "Outstanding Amount"];
    rows = report.purchaseReport.bySupplier.map((s) => [
      s.companyName,
      s.orderCount,
      s.totalAmount.toFixed(2),
      s.paidAmount.toFixed(2),
      s.outstandingAmount.toFixed(2),
    ]);
  } else if (section === "expenses") {
    headers = ["Category", "Amount"];
    rows = report.expenseReport.byCategory.map((c) => [c.label, c.amount.toFixed(2)]);
  } else if (section === "financial") {
    headers = ["Metric", "Value"];
    const f = report.financialReport;
    rows = [
      ["Net Sales Revenue", f.netSalesRevenue.toFixed(2)],
      ["Estimated COGS", f.estimatedCogs !== null ? f.estimatedCogs.toFixed(2) : "N/A"],
      ["Gross Profit", f.grossProfit !== null ? f.grossProfit.toFixed(2) : "N/A"],
      ["Gross Margin %", f.grossMarginPercent !== null ? `${f.grossMarginPercent}%` : "N/A"],
      ["Total Active Expenses", f.totalActiveExpenses.toFixed(2)],
      ["Approved Expenses", f.approvedExpenses.toFixed(2)],
    ];
  } else {
    headers = ["Date", "Orders", "Gross Sales", "Net Sales"];
    rows = report.salesReport.byDate.map((d) => [
      d.date,
      d.orderCount,
      d.grossSales.toFixed(2),
      d.netSales.toFixed(2),
    ]);
  }

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");
}
