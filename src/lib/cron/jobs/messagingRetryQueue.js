import { listDeliveryLogs, processRetryQueue } from "@/lib/messaging/engine";
import { JOB_CATEGORIES } from "../registry";

export const messagingRetryQueueJob = {
  key: "messaging_retry_queue",
  category: JOB_CATEGORIES.CUSTOMER,
  description: "Processes due RETRYING customer/business messaging dispatches.",
  schedule: "*/5 * * * *",
  timeoutMs: 90_000,
  defaultBatchSize: 25,
  async handler({ dryRun, batchSize }) {
    if (dryRun) {
      const logs = await listDeliveryLogs({ status: "RETRYING", limit: 100 });
      const now = Date.now();
      const due = logs
        .filter((l) => !l.nextRetryAt || new Date(l.nextRetryAt).getTime() <= now)
        .slice(0, batchSize);
      return {
        processedCount: due.length,
        succeededCount: 0,
        failedCount: 0,
        skippedCount: due.length,
        metadata: { dryRun: true, dueCount: due.length },
      };
    }

    const res = await processRetryQueue({ businessId: null, limit: batchSize });
    return {
      processedCount: res.processed,
      succeededCount: res.succeeded,
      failedCount: res.failed,
      skippedCount: 0,
      metadata: res,
    };
  },
};
