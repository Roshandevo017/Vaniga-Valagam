import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { JOB_CATEGORIES } from "../registry";
import { DEFAULT_CRON_TIMEZONE } from "../timezone";

const Q_EXPIRED_ACTIVE_OFFERS = `
  query ListExpiredActiveOffers($now: Timestamp!, $limit: Int!) {
    promotionalOffers(
      where: { isActive: { eq: true }, endsAt: { le: $now } }
      limit: $limit
    ) {
      id
      businessId
      code
      name
      endsAt
      isActive
    }
  }
`;

const M_DEACTIVATE_OFFER = `
  mutation DeactivateExpiredOffer($id: UUID!, $updatedAt: Timestamp!) {
    promotionalOffer_update(
      id: $id
      data: { isActive: false, updatedAt: $updatedAt }
    )
  }
`;

export const promotionalOfferExpiryJob = {
  key: "promotional_offer_expiry",
  category: JOB_CATEGORIES.CUSTOMER,
  description: "Deactivates active storefront promotional offers whose endsAt timestamp has passed.",
  schedule: "*/30 * * * *",
  frequencyMinutes: 30,
  timezone: DEFAULT_CRON_TIMEZONE,
  timeoutMs: 90_000,
  defaultBatchSize: 25,
  retryPolicy: { maxRetries: 2, backoffMs: 30_000 },
  idempotencyStrategy: "STATUS_TRANSITION_IS_ACTIVE_FALSE",
  executionLimits: { maxItemsPerRun: 100 },
  notificationPolicy: { channel: "NONE", respectsPreferences: true },
  async handler({ dryRun, batchSize, referenceDate, isTimeRemaining, assertLockOwnership }) {
    const nowIso = (referenceDate instanceof Date ? referenceDate : new Date(referenceDate)).toISOString();
    const data = await executeAdminGraphql(Q_EXPIRED_ACTIVE_OFFERS, {
      now: nowIso,
      limit: Math.min(100, Math.max(1, batchSize)),
    });
    const expiredOffers = data?.promotionalOffers || [];

    if (dryRun) {
      return {
        processedCount: expiredOffers.length,
        succeededCount: 0,
        failedCount: 0,
        skippedCount: expiredOffers.length,
        metadata: { dryRun: true, expiredOfferCount: expiredOffers.length },
      };
    }

    let processedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;

    for (const offer of expiredOffers) {
      if (!isTimeRemaining()) break;
      await assertLockOwnership();

      processedCount += 1;
      try {
        await executeAdminGraphql(M_DEACTIVATE_OFFER, {
          id: offer.id,
          updatedAt: new Date().toISOString(),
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
      skippedCount: 0,
      metadata: { expiredOfferCount: expiredOffers.length, deactivatedCount: succeededCount },
    };
  },
};
