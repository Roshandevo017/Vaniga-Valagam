import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { resolveEffectiveBranchScope } from "@/lib/auth/session";
import { generateBusinessReports } from "@/lib/reports/service";

export function getDashboardVisibilityForSession(session) {
  const role = session?.user?.role;
  const perms = session?.user?.permissions || [];

  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;

  return {
    role,
    isBusinessWide,
    canViewSales:
      hasPermission(perms, "reports:read") || hasPermission(perms, "pos:write"),
    canViewPurchases:
      hasPermission(perms, "reports:read") ||
      hasPermission(perms, "inventory:write"),
    canViewExpenses:
      hasPermission(perms, "reports:read") ||
      hasPermission(perms, "expense:read"),
    canViewInventory:
      hasPermission(perms, "reports:read") ||
      hasPermission(perms, "inventory:read"),
    canViewCustomers:
      hasPermission(perms, "reports:read") || hasPermission(perms, "crm:read"),
    canViewFinancials: hasPermission(perms, "reports:read"),
  };
}

export async function getMainDashboardData(session, filters = {}) {
  const visibility = getDashboardVisibilityForSession(session);
  const scope = resolveEffectiveBranchScope(session, filters.branchId);
  if (!scope.ok) {
    return {
      ok: false,
      status: scope.status,
      code: scope.code,
      message: scope.message,
    };
  }

  const report = await generateBusinessReports(session.business.id, {
    fromDate: filters.fromDate || null,
    toDate: filters.toDate || null,
    branchId: scope.branchId || "all",
    categoryId: filters.categoryId || "all",
    restrictToAuthorized: scope.restrictToAuthorized,
    authorizedBranchIds: scope.authorizedBranchIds,
  });

  const normalizedByProduct = (report.salesReport?.byProduct || [])
    .slice(0, 8)
    .map((p) => {
      const resolvedName =
        typeof p?.name === "string" && p.name.trim()
          ? p.name.trim()
          : typeof p?.productName === "string" && p.productName.trim()
            ? p.productName.trim()
            : "Deleted or Unknown Product";
      const unitsSold = Number(p?.netQuantity ?? p?.quantitySold ?? 0) || 0;
      return {
        productId: p?.productId || "unknown",
        productName: resolvedName,
        name: resolvedName,
        sku: p?.sku || "—",
        categoryName: p?.categoryName || "Uncategorized",
        unitsSold,
        netQuantity: Number(p?.netQuantity ?? unitsSold) || 0,
        quantitySold: Number(p?.quantitySold ?? unitsSold) || 0,
        revenue: Number(p?.revenue || 0) || 0,
      };
    });

  const normalizedByBranch = (report.salesReport?.byBranch || []).map((b) => {
    const resolvedLabel =
      typeof b?.label === "string" && b.label.trim()
        ? b.label.trim()
        : typeof b?.branchLabel === "string" && b.branchLabel.trim()
          ? b.branchLabel.trim()
          : "Unknown Branch";
    return {
      branchId: b?.branchId || "unknown",
      branchLabel: resolvedLabel,
      label: resolvedLabel,
      orderCount: Number(b?.orderCount || 0) || 0,
      netSales: Number(b?.netSales || 0) || 0,
    };
  });

  return {
    ok: true,
    data: {
      visibility,
      filters: report.filters,
      salesOverview: visibility.canViewSales
        ? {
            totals: report.dashboard.salesSummary,
            byDate: report.salesReport.byDate,
            byProduct: normalizedByProduct,
            byBranch: normalizedByBranch,
            byPaymentMethod: report.salesReport.byPaymentMethod,
          }
        : null,
      purchaseOverview: visibility.canViewPurchases
        ? {
            totals: report.purchaseReport.totals,
          }
        : null,
      expenseOverview: visibility.canViewExpenses
        ? {
            totalRecorded: report.expenseReport.totalRecorded,
            approvedSpend: report.expenseReport.approvedSpend,
            byCategory: report.expenseReport.byCategory,
          }
        : null,
      inventoryOverview: visibility.canViewInventory
        ? {
            totals: {
              totalSkus: report.dashboard.inventorySummary.totalSkus,
              totalUnitsOnHand: report.dashboard.inventorySummary.totalOnHand,
              totalAvailableUnits:
                report.dashboard.inventorySummary.totalAvailable,
              lowStockCount: report.dashboard.inventorySummary.lowStockCount,
            },
            lowStockAlerts: report.inventoryReport.lowStockItems.slice(0, 10),
          }
        : null,
      customerOverview: visibility.canViewCustomers
        ? report.dashboard.customerSummary
        : null,
      financialOverview: visibility.canViewFinancials
        ? report.financialReport
        : null,
    },
  };
}
