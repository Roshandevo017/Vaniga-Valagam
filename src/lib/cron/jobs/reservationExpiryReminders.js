import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { sendReservationExpiryReminders } from "@/lib/messaging/engine";
import { JOB_CATEGORIES } from "../registry";

const Q_ACTIVE_BUSINESSES = `
  query ListBusinessesForReservationReminders($limit: Int!) {
    businesses(where: { isActive: { eq: true } }, limit: $limit) {
      id
      status
    }
  }
`;

export const reservationExpiryRemindersJob = {
  key: "reservation_expiry_reminders",
  category: JOB_CATEGORIES.CUSTOMER,
  description: "Sends upcoming reservation expiry reminders to customers.",
  schedule: "*/15 * * * *",
  timeoutMs: 120_000,
  defaultBatchSize: 25,
  async handler({ dryRun, batchSize, isTimeRemaining, assertLockOwnership }) {
    const data = await executeAdminGraphql(Q_ACTIVE_BUSINESSES, {
      limit: Math.min(100, Math.max(1, batchSize)),
    });
    const businesses = (data?.businesses || []).filter((b) => b.status === "ACTIVE");

    if (dryRun) {
      return {
        processedCount: businesses.length,
        succeededCount: 0,
        failedCount: 0,
        skippedCount: businesses.length,
        metadata: { dryRun: true, candidateBusinesses: businesses.length },
      };
    }

    let processedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;

    for (const biz of businesses) {
      if (!isTimeRemaining()) break;
      await assertLockOwnership();

      processedCount += 1;
      try {
        const res = await sendReservationExpiryReminders(biz.id);
        if (res.ok) succeededCount += Number(res.triggeredCount || 0);
        else failedCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    return {
      processedCount,
      succeededCount,
      failedCount,
      skippedCount: 0,
      metadata: { scannedBusinesses: businesses.length },
    };
  },
};
