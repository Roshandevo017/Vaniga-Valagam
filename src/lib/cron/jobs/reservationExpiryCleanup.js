import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { releaseOnlineOrderStock } from "@/lib/shop/inventory";
import { JOB_CATEGORIES } from "../registry";

const Q_EXPIRED_RESERVATIONS = `
  query ListExpiredActiveReservations($now: Timestamp!, $limit: Int!) {
    inventoryReservations(
      where: { status: { eq: "ACTIVE" }, expiresAt: { le: $now } }
      limit: $limit
    ) {
      id
      businessId
      saleOrderId
      expiresAt
      saleOrder {
        id
        saleNumber
      }
    }
  }
`;

export const reservationExpiryCleanupJob = {
  key: "reservation_expiry_cleanup",
  category: JOB_CATEGORIES.CUSTOMER,
  description: "Releases expired ACTIVE inventory reservations back to available stock.",
  schedule: "*/15 * * * *",
  timeoutMs: 120_000,
  defaultBatchSize: 25,
  async handler({ dryRun, batchSize, referenceDate, isTimeRemaining, assertLockOwnership }) {
    const nowIso = (referenceDate instanceof Date ? referenceDate : new Date(referenceDate)).toISOString();
    const data = await executeAdminGraphql(Q_EXPIRED_RESERVATIONS, {
      now: nowIso,
      limit: Math.min(100, Math.max(1, batchSize)),
    });
    const expired = data?.inventoryReservations || [];

    if (dryRun) {
      return {
        processedCount: expired.length,
        succeededCount: 0,
        failedCount: 0,
        skippedCount: expired.length,
        metadata: { dryRun: true, expiredCandidateCount: expired.length },
      };
    }

    const seenOrders = new Set();
    let processedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const r of expired) {
      if (!isTimeRemaining()) break;
      await assertLockOwnership();

      const orderKey = `${r.businessId}:${r.saleOrderId}`;
      if (!r.businessId || !r.saleOrderId || seenOrders.has(orderKey)) {
        skippedCount += 1;
        continue;
      }
      seenOrders.add(orderKey);
      processedCount += 1;

      try {
        await releaseOnlineOrderStock({
          businessId: r.businessId,
          saleOrderId: r.saleOrderId,
          orderNumber: r.saleOrder?.saleNumber || "EXPIRED",
          reasonLabel: "Reservation expired (cron cleanup)",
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
      metadata: { scannedReservations: expired.length },
    };
  },
};
