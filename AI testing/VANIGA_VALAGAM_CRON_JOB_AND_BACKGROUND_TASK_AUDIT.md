# VANIGA VALAGAM — COMPLETE CRON JOB & BACKGROUND TASK AUDIT

**Audit Date:** 2026-12-25  
**Repository:** `d:\vaniga valagam`  
**Audit Scope:** Full repository-level, read-only audit of Cron Jobs, scheduled tasks, background workers, automated processes, event-driven jobs, infrastructure configuration, reliability, security, and capacity impact.  
**Audit Policy Compliance:** Zero source code, configuration, database, or infrastructure modifications were performed. No test jobs or production operations were triggered. No secrets, API keys, credentials, or `.env.local` values are exposed.

---

## A. Executive Summary

- **Are Cron Jobs implemented?** **Partially (1 job implemented in code, 0 automated schedules verified in infrastructure).** Vaniga Valagam has **one** cron-capable job implemented in source code: the **Subscription Reminder & Expiry Notification Job** ([reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L324-L608)), exposed via an HTTP trigger endpoint ([route.js](file:///d:/vaniga%20valagam/src/app/api/v1/cron/subscription-reminders/route.js#L1-L91)) and a local CLI wrapper ([run-subscription-scheduler.mjs](file:///d:/vaniga%20valagam/scripts/run-subscription-scheduler.mjs#L1-L95), [run-subscription-scheduler.ps1](file:///d:/vaniga%20valagam/scripts/run-subscription-scheduler.ps1#L1-L25)).
- **How many scheduled jobs exist?** **1** scheduled-ready job in source code (`subscription-reminders`), **0** checked-in platform cron schedules (`vercel.json`, `.github/workflows`, `apphosting.yaml`, `functions/`, and `cloudbuild.yaml` do not exist in the repository).
- **How many background workers exist?** **0** persistent background workers, daemon processes, or queue consumers (no BullMQ, Redis workers, Agenda, Bree, `node-cron`, `croner`, or Firebase Cloud Functions).
- **How many event-driven / lazy automation processes exist?** **6** verified non-scheduled automated flows:
  1. **Razorpay Subscription Webhook Processor** ([route.js](file:///d:/vaniga%20valagam/src/app/api/v1/webhooks/razorpay/route.js#L1-L55), [service.js](file:///d:/vaniga%20valagam/src/lib/subscription/service.js#L1624-L1838)) — event-driven HTTP webhook.
  2. **WhatsApp Cloud API Webhook Processor** ([route.js](file:///d:/vaniga%20valagam/src/app/api/v1/webhooks/whatsapp/route.js#L1-L76), [engine.js](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L635)) — event-driven HTTP webhook for delivery status updates.
  3. **Low-Stock Alert Dispatcher** ([service.js](file:///d:/vaniga%20valagam/src/lib/inventory/service.js#L637-L667)) — event-driven in-app + WhatsApp/SMS alert fired on stock adjustment.
  4. **Expired Pickup Reservation Releaser** ([service.js](file:///d:/vaniga%20valagam/src/lib/pickup/service.js#L433-L470)) — lazy on-read/on-mutation cleanup when pickup lists/actions are accessed.
  5. **On-Read Subscription & Loyalty/Offer/Banner/Coupon Expiry Evaluation** ([service.js](file:///d:/vaniga%20valagam/src/lib/subscription/service.js#L454-L522), [rewards.js](file:///d:/vaniga%20valagam/src/lib/loyalty/rewards.js#L324-L325), [offers.js](file:///d:/vaniga%20valagam/src/lib/shop/offers.js#L179), [banners.js](file:///d:/vaniga%20valagam/src/lib/shop/banners.js#L74), [coupons.js](file:///d:/vaniga%20valagam/src/lib/shop/coupons.js#L214)) — lazy evaluation during API reads/redemptions.
  6. **API Telemetry & Error Logger (`withApiTelemetry`)** ([platformConfigStore.js](file:///d:/vaniga%20valagam/src/lib/admin/platformConfigStore.js#L291-L331)) — request-lifecycle wrapper on Admin APIs.
- **Are they production-ready?** **No.** The single cron-ready job (`subscription-reminders`) lacks a verified production scheduler, uses unbounded full-table GraphQL scans, lacks a distributed execution lock against concurrent runs, does not persist `EXPIRED` status back to `businessSubscriptions`, and has no automated retry-queue runner for failed WhatsApp/SMS dispatches ([processRetryQueue](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L611-L633)).

---

## B. Cron Job Inventory

| Job Name | Purpose | Scheduler | Frequency | Source File | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `subscription-reminders` | Scans `businessSubscriptions` for `TRIAL` (`2d`, `1d`, `0d`) and `ACTIVE` paid (`4d`, `2d`, `0d`) plans; sends Mailtrap/transactional emails and in-app notifications; logs to `platformAuditLogs` | None checked in (`CRON_SECRET` HTTP endpoint + `npm run scheduler:subscriptions` PowerShell/Node script) | Unconfigured (intended daily; unverified externally) | [route.js](file:///d:/vaniga%20valagam/src/app/api/v1/cron/subscription-reminders/route.js#L1-L91), [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L324-L608), [run-subscription-scheduler.mjs](file:///d:/vaniga%20valagam/scripts/run-subscription-scheduler.mjs#L1-L95) | **Configured in code, deployment/execution unverified** |
| `messaging-retry-queue` (`processRetryQueue`) | Re-dispatches `RETRYING` WhatsApp/SMS messages whose `nextRetryAt <= now` | None (manual API action only) | Manual trigger only | [engine.js](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L611-L633), [actions/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/admin/messaging/actions/route.js#L46-L49), [dispatch/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/notifications/messaging/dispatch/route.js#L70-L73) | **Implemented without a scheduler** |
| `daily-sales-summary` (`sendDailySalesSummary`) | Sends daily sales summary via WhatsApp/SMS for a business/branch | None (manual API action only) | Manual trigger only | [engine.js](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L847), [dispatch/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/notifications/messaging/dispatch/route.js#L42-L50) | **Implemented without a scheduler** |
| `reservation-expiry-reminders` (`sendReservationExpiryReminders`) | Sends expiry reminders for pickup reservations | None (manual API action + lazy release on read) | Manual trigger / lazy | [engine.js](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L955), [dispatch/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/notifications/messaging/dispatch/route.js#L63-L68) | **Implemented without a scheduler** |
| `backup-schedule-config` (`BACKUP_SCHEDULE`) | Stores Cloud SQL backup schedule metadata (`retentionDays`, `frequency`, `provider`) in `PlatformConfig` | None in repo (references external Cloud SQL Managed Backups) | Unverified external Cloud SQL policy | [monitoringService.js](file:///d:/vaniga%20valagam/src/lib/admin/monitoringService.js#L475-L591), [backups/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/admin/backups/route.js#L1-L32) | **Configuration present, execution unverified** |

> [!NOTE]
> Searches across `src/` for `setInterval` and `setTimeout` confirmed that all occurrences are either **client-side React UI timers** (e.g., debounced search inputs, carousel auto-advance, toast/banner auto-dismiss, auth token refresh polling in [AuthProvider.jsx](file:///d:/vaniga%20valagam/src/components/providers/AuthProvider.jsx#L175)) or **per-request HTTP `AbortController` timeouts / retry backoffs** (e.g., [mailtrapSandbox.js](file:///d:/vaniga%20valagam/src/lib/email/providers/mailtrapSandbox.js#L31), [geocode.js](file:///d:/vaniga%20valagam/src/lib/shop/geocode.js#L89-L260), [service.js](file:///d:/vaniga%20valagam/src/lib/email/service.js#L39)). No server-side `setInterval` background loops exist.

---

## C. Business Automation Coverage

| # | Business Operation | Status | Evidence & Technical Details |
| :--- | :--- | :--- | :--- |
| 1 | **Subscription expiration and renewal** | **Implemented without a scheduler (reminders) + Event-driven (renewal) + Lazy on-read (expiry)** | Reminders (`PAID_4D`, `PAID_2D`, `SUBSCRIPTION_EXPIRED`) are coded in [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L190-L236) without a checked-in scheduler. Expiry status is **not** written back by the job; [getActiveSubscriptionForBusiness](file:///d:/vaniga%20valagam/src/lib/subscription/service.js#L507-L522) evaluates `isSubscriptionExpired` lazily on read. Renewals occur via checkout verification or Razorpay webhook ([service.js](file:///d:/vaniga%20valagam/src/lib/subscription/service.js#L1227-L1362)). |
| 2 | **Free trial expiration** | **Implemented without a scheduler (reminders) + Lazy on-read (expiry)** | `TRIAL_2D`, `TRIAL_1D`, and `SUBSCRIPTION_EXPIRED` reminders are coded in [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L147-L188). Actual trial expiration enforcement is evaluated lazily on read in [isSubscriptionExpired](file:///d:/vaniga%20valagam/src/lib/subscription/service.js#L454-L458). |
| 3 | **Payment reconciliation** | **Event-driven (webhooks) + Implemented but manually triggered** | Razorpay webhook handler ([webhooks/razorpay/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/webhooks/razorpay/route.js#L1-L55)) reconciles payment events idempotently via [webhookStore.js](file:///d:/vaniga%20valagam/src/lib/payments/webhookStore.js#L1-L55). Admin/shop payment reconciliation and refunds are manual API calls ([financialService.js](file:///d:/vaniga%20valagam/src/lib/admin/financialService.js#L352-L800)). No scheduled reconciliation job exists. |
| 4 | **Invoice generation** | **Implemented but manually triggered (on-demand)** | POS invoices ([sales/[saleId]/invoice/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/sales/[saleId]/invoice/route.js#L1-L66)) and subscription invoices ([subscription/invoices/[paymentId]/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/subscription/invoices/[paymentId]/route.js#L1-L53)) generate JSON/PDF synchronously on HTTP `GET`. |
| 5 | **GST-related scheduled operations** | **Implemented but manually triggered** | GST compliance reports and submission queueing ([gst-compliance-service.js](file:///d:/vaniga%20valagam/src/lib/gst/gst-compliance-service.js#L377-L600), [api/v1/gst/reports/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/gst/reports/route.js)) run only on user/API request. No scheduled GST filing or GSTR aggregation job exists. |
| 6 | **Daily sales aggregation** | **Implemented but manually triggered (without a scheduler)** | [sendDailySalesSummary](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L847) and [generateBusinessReports](file:///d:/vaniga%20valagam/src/lib/reports/service.js#L188) compute sales summaries on demand when triggered via [dispatch/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/notifications/messaging/dispatch/route.js#L42-L50) or `GET /api/v1/reports`. |
| 7 | **Monthly revenue calculations** | **Implemented but manually triggered** | [getRevenueAnalytics](file:///d:/vaniga%20valagam/src/lib/admin/financialService.js#L245-L266) computes monthly/quarterly/yearly revenue on demand for Super Admin requests. No scheduled rollup table or cron job exists. |
| 8 | **Scheduled reports** | **Not implemented** | Reports in [reports/service.js](file:///d:/vaniga%20valagam/src/lib/reports/service.js#L188) and [financialService.js](file:///d:/vaniga%20valagam/src/lib/admin/financialService.js#L1024) are generated synchronously on request. No report scheduling or email delivery pipeline exists. |
| 9 | **Customer notifications** | **Event-driven + Implemented but manually triggered** | In-app notifications ([notifications/service.js](file:///d:/vaniga%20valagam/src/lib/notifications/service.js)) and messaging events ([engine.js](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L167)) fire on order/pickup/khata/stock actions or manual dispatch ([dispatch/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/notifications/messaging/dispatch/route.js#L76-L96)). |
| 10 | **Email notifications** | **Event-driven + Implemented without a scheduler (reminders)** | [sendTransactionalEmail](file:///d:/vaniga%20valagam/src/lib/email/service.js#L103) is invoked synchronously during auth verification ([verification.js](file:///d:/vaniga%20valagam/src/lib/auth/verification.js#L50-L64)), subscription activation ([service.js](file:///d:/vaniga%20valagam/src/lib/subscription/service.js#L1350)), and by the unscheduled reminder job ([reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L504)). |
| 11 | **SMS / WhatsApp notifications** | **Event-driven + Implemented without a scheduler (retry queue)** | [dispatchNotificationEvent](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L167) sends immediately on events/manual triggers; failed retryable messages are marked `RETRYING` with `nextRetryAt`, but [processRetryQueue](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L611-L633) has no automated scheduler. |
| 12 | **Abandoned cart processing** | **Not implemented** | Public cart quoting ([cart-quote/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/public/shop/[businessSlug]/cart-quote/route.js#L1-L24)) is stateless. No persisted cart abandonment tracking or follow-up automation exists. |
| 13 | **Temporary data cleanup** | **Not implemented (except lazy pickup hold release)** | No scheduled cleanup exists for in-memory rate-limit buckets ([rateLimit.js](file:///d:/vaniga%20valagam/src/lib/auth/rateLimit.js#L8)) or expired records. Only pickup holds are lazily released on read/mutation in [releaseExpiredReservations](file:///d:/vaniga%20valagam/src/lib/pickup/service.js#L433). |
| 14 | **Expired session cleanup** | **Not implemented (stateless HMAC cookies)** | Sessions use signed HTTP-only cookies (`vv_session`, `vv_customer_session`) with `exp` validated on each request ([session.js](file:///d:/vaniga%20valagam/src/lib/auth/session.js#L156-L376)). There is no server-side session store requiring cleanup. |
| 15 | **Audit log maintenance** | **Not implemented** | Audit logs (`platformAuditLogs`) are appended indefinitely (e.g., [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L52-L75), [email/service.js](file:///d:/vaniga%20valagam/src/lib/email/service.js#L5-L24)) and read via [audit-logs/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/admin/audit-logs/route.js#L1-L25). No archival, partitioning, or retention purge job exists. |
| 16 | **Database backup** | **Configuration present, execution unverified** | [monitoringService.js](file:///d:/vaniga%20valagam/src/lib/admin/monitoringService.js#L475-L591) and [backups/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/admin/backups/route.js#L1-L32) store a `BACKUP_SCHEDULE` config record referencing `"Cloud SQL Managed Backups (vanigavalagam-fdc)"` and manual `LOG_BACKUP` / `RESTORE_REQUEST` entries. No backup execution script or Cloud SQL schedule is verified in the repo. |
| 17 | **Data synchronization** | **Implemented but manually triggered** | Meta WhatsApp template status sync (`SYNC_META_TEMPLATES` in [admin/messaging/actions/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/admin/messaging/actions/route.js#L40-L44)) and storefront reservation sync ([reconcileStorefrontReservations](file:///d:/vaniga%20valagam/src/lib/shop/inventory.js#L428)) are manually/on-demand triggered. |
| 18 | **Inventory-related automation** | **Event-driven (low-stock alerts) + Manual/Lazy reconciliation** | [recordStockAdjustment](file:///d:/vaniga%20valagam/src/lib/inventory/service.js#L637-L667) emits in-app + `LOW_STOCK_ALERT` messaging notifications when stock drops to/below `reorderLevel`. Storefront reservation reconciliation runs on demand ([shop/service.js](file:///d:/vaniga%20valagam/src/lib/shop/service.js#L2994)). |
| 19 | **Loyalty and reward expiry** | **Lazy on-read/on-redemption (no scheduled expiry)** | Promotional wallet credits ([rewards.js](file:///d:/vaniga%20valagam/src/lib/loyalty/rewards.js#L324-L325)) and gift cards ([rewards.js](file:///d:/vaniga%20valagam/src/lib/loyalty/rewards.js#L516-L517)) check `expiresAt` lazily during balance calculation/redemption. `pointsExpiryDays` ([rewards.js](file:///d:/vaniga%20valagam/src/lib/loyalty/rewards.js#L66)) has no scheduled points-expiration sweep. |
| 20 | **Business account status updates** | **Implemented but manually triggered** | Business status transitions (`ACTIVE`, `SUSPENDED`, `BLOCKED`, `ARCHIVED` in [admin/service.js](file:///d:/vaniga%20valagam/src/lib/admin/service.js#L20)) are performed manually by Super Admins. Expired subscriptions do not automatically update business or subscription status via a background job. |

---

## D. Technical Reliability Findings

### Critical

1. **No Automated Scheduler Configured for `subscription-reminders` or `processRetryQueue`**
   - **Location:** [package.json](file:///d:/vaniga%20valagam/package.json#L11), [route.js](file:///d:/vaniga%20valagam/src/app/api/v1/cron/subscription-reminders/route.js#L1-L91), [engine.js](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L611-L633)
   - **Technical Explanation:** No `vercel.json`, GitHub Actions cron workflow, Firebase Cloud Function `onSchedule`, or Cloud Scheduler Terraform/YAML exists in the repository. Consequently, trial/paid expiry emails and WhatsApp/SMS `RETRYING` queue items will never run automatically in production unless an external scheduler is manually provisioned and monitored.

### High

2. **Unbounded Full-Table GraphQL Scans in `runSubscriptionReminderJob`**
   - **Location:** [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L6-L50) (`Q_REMINDER_SCAN_DATA`)
   - **Technical Explanation:** `Q_REMINDER_SCAN_DATA` queries all `businessSubscriptions`, all `businesses`, all `subscriptionPlans`, all `BUSINESS_OWNER` `userRoles`, and all `platformAuditLogs` where `targetType == "SUBSCRIPTION_REMINDER"` with **no `limit`, no cursor pagination, and no date window**. Over time, `platformAuditLogs` grows unboundedly with every reminder attempt, increasing Data Connect / Cloud SQL memory, payload size, and timeout risk.

3. **No Distributed Lock / Race Condition on Concurrent Cron Runs**
   - **Location:** [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L369-L598), [email/service.js](file:///d:/vaniga%20valagam/src/lib/email/service.js#L27-L35)
   - **Technical Explanation:** Idempotency logs are loaded once at the start of `runSubscriptionReminderJob` ([reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L369)), and `sendTransactionalEmail` deduplication (`__vvEmailDedupMap`) is stored in process-local `globalThis` memory. If two cron invocations overlap (or an external cron overlaps with a Super Admin manual trigger, or multiple Next.js instances run), both can pass `evaluateReminderIdempotency` and send duplicate emails to the same business owner.

4. **Subscription `EXPIRED` Status Not Persisted in Database by Reminder Job**
   - **Location:** [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L176-L233), [service.js](file:///d:/vaniga%20valagam/src/lib/subscription/service.js#L454-L522)
   - **Technical Explanation:** `runSubscriptionReminderJob` classifies expired trials/active plans as `SUBSCRIPTION_EXPIRED` and sends expiry emails, but never mutates `businessSubscriptions.status` to `EXPIRED`. While `getActiveSubscriptionForBusiness` evaluates expiry lazily on read, any direct DB/Admin query filtering `status == "ACTIVE"` or `"TRIAL"` will continue to treat expired subscriptions as active until manually updated or lazily checked.

### Medium

5. **Non-Atomic `PlatformConfig` Read-Modify-Write for Razorpay Webhook Idempotency**
   - **Location:** [webhookStore.js](file:///d:/vaniga%20valagam/src/lib/payments/webhookStore.js#L5-L55)
   - **Technical Explanation:** `hasProcessedWebhookEvent` and `markWebhookEventProcessed` store up to `MAX_STORED_EVENTS = 500` webhook keys inside a single `PlatformConfig` JSON row (`RAZORPAY_WEBHOOK_EVENTS`). Concurrent webhook deliveries can race on the read-modify-write, and high webhook volume (>500 events) evicts older idempotency keys.

6. **Sequential Batch Execution Without Total Runtime Budget**
   - **Location:** [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L331-L599)
   - **Technical Explanation:** Although `batchSize` is clamped to `1..100` (default `20`), `runSubscriptionReminderJob` loops through **all** `candidates` sequentially in one invocation, performing sequential Firebase Admin `auth.getUser(uid)` lookups, SMTP/Mailtrap HTTP calls (with retry sleeps), and Data Connect mutations. At scale, HTTP-triggered runs via `/api/v1/cron/subscription-reminders` risk hitting serverless/reverse-proxy request timeouts mid-run.

7. **Unbounded In-Memory Rate-Limiter Map (`buckets`)**
   - **Location:** [rateLimit.js](file:///d:/vaniga%20valagam/src/lib/auth/rateLimit.js#L8-L35)
   - **Technical Explanation:** `buckets` (`new Map()`) inserts keys per client IP/slug and never evicts expired entries unless that exact key is requested again. Long-running Node.js server processes will experience gradual memory growth under traffic from many distinct IPs. Also, rate limiting is process-local rather than distributed.

### Low / Informational

8. **Silent Error Swallowing on Reminder Audit Log Failure**
   - **Location:** [reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L482-L596)
   - **Technical Explanation:** `.catch(() => null)` on `M_INSERT_REMINDER_LOG` after a failed email send silently drops audit persistence errors, which can prevent `MAX_REMINDER_ATTEMPTS = 3` from incrementing if the DB write fails.

9. **Process-Local Email Dedupe & Log Ring Buffer**
   - **Location:** [email/service.js](file:///d:/vaniga%20valagam/src/lib/email/service.js#L27-L56)
   - **Technical Explanation:** `__vvEmailDedupMap` (max 1,000 keys) and `__vvEmailLogs` (max 100 entries) are stored in `globalThis` memory; they do not survive process restarts or scale across multiple instances.

---

## E. Infrastructure Findings

| Layer | Finding | Evidence | Verification Status |
| :--- | :--- | :--- | :--- |
| **Source Code Configuration** | `package.json` defines `scheduler:subscriptions` script; `.env.example` documents `CRON_SECRET` and `SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL`; `firebase.json` configures local Auth (`9099`) & Data Connect (`9399`) emulators only; `dataconnect.yaml` targets `us-east4` / `vanigavalagam-fdc` | [package.json](file:///d:/vaniga%20valagam/package.json#L11), [.env.example](file:///d:/vaniga%20valagam/.env.example#L25-L26), [firebase.json](file:///d:/vaniga%20valagam/firebase.json#L1-L16), [dataconnect.yaml](file:///d:/vaniga%20valagam/dataconnect/dataconnect.yaml#L1-L13) | **Verified in source code** |
| **Deployed Scheduler Infrastructure** | No `vercel.json`, `.github/workflows`, `apphosting.yaml`, `functions/`, `cloudbuild.yaml`, or `Dockerfile` exists in the repository. No Cloud Scheduler, Windows Task Scheduler XML, or external cron config is checked in. | Root directory & hidden folder inspection | **Not present in repo / Unverified externally** |
| **Execution History / Production Logs** | No production cron execution logs or verified Cloud SQL backup execution logs are observable in the repository. | Repository-only audit scope | **Unverified** |

---

## F. Performance & Scalability

### Verified Baseline Context
Per [VANIGA_VALAGAM_PHASE_6_FULL_APPLICATION_CAPACITY_REPORT.md](file:///d:/vaniga%20valagam/VANIGA_VALAGAM_PHASE_6_FULL_APPLICATION_CAPACITY_REPORT.md#L7-L31), the verified maximum sustained capacity is **25 concurrent authenticated owner sessions** (5-minute sustained runs with 0 failures; 50-VU ramp stopped after HTTP 401 login failures; quota check reported **8,200 daily free data requests** plus Cloud SQL connection-minute limits).

### Impact of Background/Scheduled Tasks on the 25-User Baseline
1. **Firebase Data Connect Daily Quota Consumption:** `runSubscriptionReminderJob` executes `Q_REMINDER_SCAN_DATA` plus `2 * N` mutations/notifications per due business (`M_INSERT_REMINDER_LOG` + `createNotification`). On a free/Spark-tier Data Connect quota (8,200 daily requests), frequent or misconfigured cron polling (e.g., every 5 minutes instead of daily) or large tenant counts would directly compete with the 25-user interactive workload.
2. **Peak-Hour Contention & Unbounded Scans:** If `runSubscriptionReminderJob` runs during business peak hours in `Asia/Kolkata`, its unbounded 5-table GraphQL scan + sequential Firebase Auth `getUser()` calls + Mailtrap HTTP calls will hold Node.js memory and Data Connect / Cloud SQL connections longer as tenant count grows.
3. **Lazy Cleanup Overhead on Interactive Requests:** Because expired pickup reservations ([releaseExpiredReservations](file:///d:/vaniga%20valagam/src/lib/pickup/service.js#L433)) and storefront reservation reconciliation run **synchronously inside user-facing API requests**, heavy expired-hold backlogs add tail latency directly to interactive user requests.

**Recommendation for Scheduling:** Schedule `subscription-reminders` strictly once daily during off-peak hours (e.g., `02:00 IST` / `20:30 UTC`), and add pagination/limits before tenant growth exceeds a few hundred businesses.

---

## G. Missing Automation

### Genuine Production Requirements
1. **Automated Scheduler Provisioning for `subscription-reminders`:** An external Cloud Scheduler / cron trigger calling `POST /api/v1/cron/subscription-reminders` daily with `CRON_SECRET`.
2. **Automated `processRetryQueue` Runner:** A scheduled job (e.g., every 5–15 minutes) calling [processRetryQueue](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L611) so transient WhatsApp/SMS failures actually retry.
3. **Scheduled Subscription & Trial `EXPIRED` State Transition:** Persist `status = "EXPIRED"` in `businessSubscriptions` when `endsAt` / `trialEndsAt` passes, rather than relying solely on lazy read evaluation.
4. **Scheduled Pickup Reservation Expiry Sweeper:** Move [releaseExpiredReservations](file:///d:/vaniga%20valagam/src/lib/pickup/service.js#L433) to a periodic background sweep (e.g., every 10–15 minutes) so expired holds release stock promptly without waiting for a user to open the pickup dashboard.
5. **Audit Log & Telemetry Retention / Archival:** Scheduled pruning or archival of `platformAuditLogs` and `platformErrorLogs` to prevent unbounded PostgreSQL growth.

### Optional / Business-Driven Improvements
6. **Scheduled Daily Sales Summary Delivery:** Automate [sendDailySalesSummary](file:///d:/vaniga%20valagam/src/lib/messaging/engine.js#L847) at business closing time per tenant timezone.
7. **Scheduled Loyalty Points Expiry:** Enforce `pointsExpiryDays` ([rewards.js](file:///d:/vaniga%20valagam/src/lib/loyalty/rewards.js#L66)) via a periodic ledger expiry job.
8. **Automated Payment Reconciliation & GST Filing Reminders:** Periodic Razorpay settlement vs. `platformPayments` reconciliation and GSTR due-date reminders.

---

## H. Security Audit

1. **State-Mutating `GET` Handler on Cron Endpoint**
   - **Location:** [route.js](file:///d:/vaniga%20valagam/src/app/api/v1/cron/subscription-reminders/route.js#L70-L77)
   - **Risk (Medium):** `GET /api/v1/cron/subscription-reminders` triggers email sends, in-app notifications, and audit log writes when authorized. While protected by `CRON_SECRET` (via `crypto.timingSafeEqual`) or `SUPER_ADMIN` session, exposing state-mutating operations on `GET` violates HTTP idempotency semantics and increases accidental-trigger risk if a Super Admin's browser prefetches or visits the URL.
2. **Unrestricted `referenceDate` & `batchSize` Parameters**
   - **Location:** [route.js](file:///d:/vaniga%20valagam/src/app/api/v1/cron/subscription-reminders/route.js#L57-L61)
   - **Risk (Low):** Authorized callers can pass arbitrary `referenceDate` values, allowing backdated/future-dated reminder triggers.
3. **WhatsApp Webhook Signature Bypass When `appSecret` Is Unconfigured**
   - **Location:** [webhooks/whatsapp/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/webhooks/whatsapp/route.js#L53-L59)
   - **Risk (Medium):** `if (appSecret) { ... }` skips `X-Hub-Signature-256` verification if `WHATSAPP_APP_SECRET` is not configured, allowing spoofed webhook payloads in misconfigured environments. (By contrast, Razorpay webhook [webhooks/razorpay/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/webhooks/razorpay/route.js#L16-L22) strictly requires `x-razorpay-signature`.)
4. **Tenant Isolation**
   - **Assessment:** `runSubscriptionReminderJob` is a platform-level cross-tenant job; it groups subscriptions by `businessId` ([reminders.js](file:///d:/vaniga%20valagam/src/lib/subscription/reminders.js#L379-L410)) and resolves owner emails per `businessId`, preventing cross-tenant email leakage. Manual messaging dispatch endpoints ([dispatch/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/notifications/messaging/dispatch/route.js#L38)) scope strictly to `session.business.id`.

---

## I. Recommendations

1. **[P0 — Critical] Provision & Verify Production Scheduler:** Configure an external scheduler (e.g., Google Cloud Scheduler in `us-east4`) to `POST /api/v1/cron/subscription-reminders` once daily off-peak (`02:00 IST`) with `x-cron-secret`, and remove or restrict `GET` to `dryRun=true` only.
2. **[P0 — Critical] Add Distributed Locking & DB-Level Idempotency:** Acquire a PostgreSQL advisory lock or `PlatformConfig` lease at the start of `runSubscriptionReminderJob`, and persist `EXPIRED` status on `businessSubscriptions` atomically.
3. **[P1 — High] Bound `Q_REMINDER_SCAN_DATA` Queries:** Filter `businessSubscriptions` to `status in ["ACTIVE", "TRIAL"]` and query `platformAuditLogs` with a bounded date window (e.g., last 7 days) or per-subscription lookup instead of loading all historical logs.
4. **[P1 — High] Schedule `processRetryQueue` & `releaseExpiredReservations`:** Add a lightweight scheduled trigger (or combined 15-minute maintenance cron) to drain `RETRYING` messaging dispatches and release expired pickup holds off the interactive request path.
5. **[P2 — Medium] Harden Webhook & Rate-Limit Stores:** Enforce `WHATSAPP_APP_SECRET` in production (`NODE_ENV === "production"`), move Razorpay webhook idempotency out of the 500-item `PlatformConfig` JSON array into a dedicated indexed table, and add periodic pruning/max-size eviction to `buckets` in [rateLimit.js](file:///d:/vaniga%20valagam/src/lib/auth/rateLimit.js#L8).

---

## J. Final Verdict

- **Total discovered scheduled jobs (in code):** **1** (`subscription-reminders`)
- **Total active jobs verified (running in production):** **0** (no scheduler infrastructure checked into repo; production execution unverified)
- **Total configured but unverified jobs:** **2** (`subscription-reminders` endpoint/script; `BACKUP_SCHEDULE` Cloud SQL config)
- **Total failed or potentially broken jobs:** **3** implemented-without-scheduler routines (`processRetryQueue`, `sendDailySalesSummary`, `sendReservationExpiryReminders`) that cannot execute automatically without a scheduler
- **Total missing automation opportunities:** **5** genuine requirements (cron provisioning, retry queue runner, subscription `EXPIRED` persistence, pickup hold sweeper, audit log retention) + **3** optional improvements
- **Overall Production Readiness Assessment:** **NOT PRODUCTION-READY for automated background operations.** While the core business logic for subscription reminders, idempotent email deduplication, and webhook verification is thoughtfully written, the absence of a deployed scheduler, unbounded full-table GraphQL scans, lack of distributed locking, and unscheduled messaging retry queue prevent reliable hands-off production operation.
