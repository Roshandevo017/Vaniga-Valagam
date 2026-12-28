import { getJob, listJobs, registerJob } from "../registry";
import { dailySalesSummaryJob } from "./dailySalesSummary";
import { inventoryLowStockAlertsJob } from "./inventoryLowStockAlerts";
import { messagingRetryQueueJob } from "./messagingRetryQueue";
import { promotionalOfferExpiryJob } from "./promotionalOfferExpiry";
import { reservationExpiryCleanupJob } from "./reservationExpiryCleanup";
import { reservationExpiryRemindersJob } from "./reservationExpiryReminders";
import { subscriptionRemindersJob } from "./subscriptionReminders";

export const ALL_CRON_JOBS = [
  subscriptionRemindersJob,
  messagingRetryQueueJob,
  dailySalesSummaryJob,
  reservationExpiryRemindersJob,
  reservationExpiryCleanupJob,
  inventoryLowStockAlertsJob,
  promotionalOfferExpiryJob,
];

let initialized = false;

export function ensureJobsRegistered() {
  if (initialized) return;
  for (const job of ALL_CRON_JOBS) {
    if (!getJob(job.key)) {
      registerJob(job);
    }
  }
  initialized = true;
}

export function getRegisteredCronJobs() {
  ensureJobsRegistered();
  return listJobs();
}
