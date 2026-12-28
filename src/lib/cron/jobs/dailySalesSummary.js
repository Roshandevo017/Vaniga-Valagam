import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { sendDailySalesSummary } from "@/lib/messaging/engine";
import { JOB_CATEGORIES } from "../registry";
import { getLocalDateKey, getLocalTimeParts } from "../timezone";

const Q_ACTIVE_BUSINESSES = `
  query ListBusinessesForDailySummary($limit: Int!) {
    businesses(where: { isActive: { eq: true } }, limit: $limit) {
      id
      name
      timezone
      status
    }
  }
`;

export const dailySalesSummaryJob = {
  key: "daily_sales_summary",
  category: JOB_CATEGORIES.BUSINESS_OWNER,
  description: "Sends timezone-aware daily sales summary to business owners at end of day.",
  schedule: "0 * * * *",
  timeoutMs: 120_000,
  defaultBatchSize: 25,
  async handler({ dryRun, batchSize, referenceDate, isTimeRemaining, assertLockOwnership }) {
    const data = await executeAdminGraphql(Q_ACTIVE_BUSINESSES, {
      limit: Math.min(100, Math.max(1, batchSize)),
    });
    const businesses = (data?.businesses || []).filter((b) => b.status === "ACTIVE");

    let processedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const biz of businesses) {
      if (!isTimeRemaining()) break;
      await assertLockOwnership();

      const localTime = getLocalTimeParts(referenceDate, biz.timezone);
      // EOD window: 20:00-23:59 local time
      if (!localTime || localTime.hour < 20) {
        skippedCount += 1;
        continue;
      }

      processedCount += 1;
      if (dryRun) {
        skippedCount += 1;
        continue;
      }

      const dateKey = getLocalDateKey(referenceDate, biz.timezone);
      const res = await sendDailySalesSummary(biz.id, { dateKey });
      if (res.ok) succeededCount += 1;
      else failedCount += 1;
    }

    return {
      processedCount,
      succeededCount,
      failedCount,
      skippedCount,
      metadata: { scannedBusinesses: businesses.length, dryRun },
    };
  },
};
