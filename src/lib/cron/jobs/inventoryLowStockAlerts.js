import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { emitBusinessNotifications } from "@/lib/notifications/service";
import { JOB_CATEGORIES } from "../registry";
import { DEFAULT_CRON_TIMEZONE, getLocalDateKey } from "../timezone";

const Q_LOW_STOCK_ITEMS = `
  query ListInventoryForLowStock($limit: Int!) {
    inventoryItems(where: { reorderLevel: { gt: 0 } }, limit: $limit) {
      id
      businessId
      branchId
      productId
      quantityOnHand
      reservedQuantity
      reorderLevel
      product {
        id
        name
        isActive
      }
      business {
        id
        name
        timezone
        isActive
        status
      }
    }
  }
`;

const Q_CHECK_DAILY_LOW_STOCK_NOTIF = `
  query CheckDailyLowStockNotification($businessId: UUID!, $since: Timestamp!) {
    notifications(
      where: {
        businessId: { eq: $businessId }
        type: { eq: "LOW_STOCK" }
        referenceType: { eq: "LOW_STOCK_DAILY" }
        createdAt: { ge: $since }
      }
      limit: 1
    ) {
      id
    }
  }
`;

export const inventoryLowStockAlertsJob = {
  key: "inventory_low_stock_alerts",
  category: JOB_CATEGORIES.BUSINESS_OWNER,
  description: "Monitors branch inventory against reorderLevel and emits in-app low-stock alerts.",
  schedule: "0 10 * * *",
  frequencyMinutes: 1440,
  timezone: DEFAULT_CRON_TIMEZONE,
  timeoutMs: 120_000,
  defaultBatchSize: 50,
  retryPolicy: { maxRetries: 1, backoffMs: 60_000 },
  idempotencyStrategy: "DAILY_PER_BUSINESS_IN_APP",
  executionLimits: { maxItemsPerRun: 100 },
  notificationPolicy: { channel: "IN_APP", respectsPreferences: true },
  async handler({ dryRun, batchSize, referenceDate, isTimeRemaining, assertLockOwnership }) {
    const data = await executeAdminGraphql(Q_LOW_STOCK_ITEMS, {
      limit: Math.min(100, Math.max(1, batchSize)),
    });

    const lowItems = (data?.inventoryItems || []).filter((item) => {
      if (!item.business?.isActive || item.business?.status !== "ACTIVE") return false;
      if (item.product && item.product.isActive === false) return false;
      const reorder = Number(item.reorderLevel || 0);
      if (reorder <= 0) return false;
      const available = Number(item.quantityOnHand || 0) - Number(item.reservedQuantity || 0);
      return available <= reorder;
    });

    if (dryRun) {
      return {
        processedCount: lowItems.length,
        succeededCount: 0,
        failedCount: 0,
        skippedCount: lowItems.length,
        metadata: { dryRun: true, lowStockItemCount: lowItems.length },
      };
    }

    // Group by businessId so each business receives at most one consolidated daily alert
    const byBusiness = new Map();
    for (const item of lowItems) {
      const list = byBusiness.get(item.businessId) || [];
      list.push(item);
      byBusiness.set(item.businessId, list);
    }

    let processedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const [businessId, items] of byBusiness.entries()) {
      if (!isTimeRemaining()) break;
      await assertLockOwnership();

      processedCount += 1;
      const dateKey = getLocalDateKey(referenceDate, items[0]?.business?.timezone);
      const dayStartIso = new Date(`${dateKey}T00:00:00.000Z`).toISOString();

      try {
        const existing = await executeAdminGraphql(Q_CHECK_DAILY_LOW_STOCK_NOTIF, {
          businessId,
          since: dayStartIso,
        });
        if ((existing?.notifications || []).length > 0) {
          skippedCount += 1;
          continue;
        }

        await emitBusinessNotifications({
          businessId,
          type: "LOW_STOCK",
          title: `Low Stock Alert (${items.length} item${items.length === 1 ? "" : "s"})`,
          message: `${items.length} product(s) are at or below reorder level (${dateKey}).`,
          referenceType: "LOW_STOCK_DAILY",
          referenceId: items[0].id,
        });
        succeededCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    return {
      processedCount,
      succeededCount,
      failedCount,
      skippedCount,
      metadata: { lowStockItemCount: lowItems.length, businessesAlerted: succeededCount },
    };
  },
};
