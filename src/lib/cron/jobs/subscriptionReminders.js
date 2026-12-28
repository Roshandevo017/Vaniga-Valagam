import { runSubscriptionReminderJob } from "@/lib/subscription/reminders";
import { JOB_CATEGORIES } from "../registry";

export const subscriptionRemindersJob = {
  key: "subscription_reminders",
  category: JOB_CATEGORIES.BUSINESS_OWNER,
  description: "Scans active/trial/grace subscriptions and sends due renewal/expiry reminders.",
  schedule: "0 9 * * *",
  timeoutMs: 120_000,
  defaultBatchSize: 20,
  async handler({ dryRun, batchSize, referenceDate }) {
    const summary = await runSubscriptionReminderJob({
      dryRun,
      batchSize,
      referenceDate,
    });
    return {
      processedCount: summary.dueCount,
      succeededCount: summary.sentCount,
      failedCount: summary.failedCount,
      skippedCount:
        summary.skippedAlreadySent +
        summary.skippedMaxRetries +
        summary.skippedMissingEmail,
      metadata: summary,
    };
  },
};
