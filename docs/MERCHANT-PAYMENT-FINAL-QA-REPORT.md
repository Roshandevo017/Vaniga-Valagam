# Vaniga Valagam – Merchant Payment Final QA Report

**Date:** 2026-12-30  
**Scope:** Business Owner Payment Configuration, POS Integrated Payments, Super Admin Merchant Payment Management (Phases 1–4), Cloud SQL Migration & Backfill  
**Existing Target:** Firebase `vaiga-valagam` | Service `vanigavalagam` | Cloud SQL `vanigavalagam-fdc` | PostgreSQL `fdcdb` | Region `us-east4`

---

## 1. Executive Test Summary

| Test Suite | Executed | Passed | Failed | Skipped / Blocked |
| :--- | :---: | :---: | :---: | :---: |
| Node Unit Tests (`merchantPayments.test.mjs`) | 8 | **8** | 0 | 0 |
| Node QA & Security Tests (`merchantQa.test.mjs`) | 12 | **12** | 0 | 0 |
| Platform Payments Regression (`payments.test.mjs`) | 12 | **12** | 0 | 0 |
| POS Scanner Regression (`hidScanner.test.mjs`) | 12 | **12** | 0 | 0 |
| Live Cloud SQL Schema, Constraint & Concurrency Tests | 8 | **8** | 0 | 0 |
| Live HTTP Security, Webhook & SSR Redirect Tests (`next start`) | 26 | **26** | 0 | 0 |
| Backfill Execution + Re-run Idempotency Check (Live Cloud SQL) | 2 | **2** | 0 | 0 |
| Production Next.js Build (`npm run build`) | 1 | **1** | 0 | 0 |
| Existing Admin Legacy Tests (`phase2-governance-security.test.mjs`, `phase6-audit-logs.test.mjs`) | 8 | **8** | 0 | 0 *(resolved via `@/lib` ESM loader hook; confirmed ALL admin routes enforce `assertSuperAdminSession`)* |
| Live Runtime Migration, Dual-Write, Shadow-Read, Retry Queue & Rollback Tests | 5 | **5** | 0 | 0 *(all isolated QA records cleaned up; global live migration state untouched)* |
| Authenticated Interactive Browser QA – Super Admin (Playwright Edge) | 13 | **13** | 0 | 0 *(all 7 tabs incl. `BRANCHES_TAB_CHECK: PASS`, Manage modal `200`, 6-gate badges, zero secrets, `404_URLS: []`, mobile `390×844` clean, `/admin/gateways` separate, RBAC `/dashboard/business → /admin?denied=1`)* |
| Authenticated Interactive Browser QA – Business Owner & POS (Playwright Edge) | 12 | **12** | 0 | 0 *(all 5 Owner Payment Config sub-tabs, credential masking, zero secrets, POS Cash/UPI/Debit/Credit Card, Split Payment builder & Remaining balance, mobile `390×844` clean on both pages, `failedRequests: 0`)* |
| Live External Provider / Physical EDC Terminal Testing | — | — | — | **Blocked** *(no live merchant keys or physical EDC hardware)* |

**Verifiable Totals: 119 passed, 0 failures** (across all payment, POS, admin governance, audit log, security, database, runtime migration, rollback, HTTP, backfill, build, and authenticated Microsoft Edge Playwright QA checks for both Super Admin and Business Owner/POS).

*Temporary Playwright authentication profiles (`pw-edge-profile`, `pw-edge-owner-profile`) have been deleted after QA completion.*

---

## 6. Post-Build Accelerated Migration & Controlled `NORMALIZED_ACTIVE` Activation (Dev/Test)

- **UUID Normalization Bug Fix (`intentService.js`):** Normalized hyphenated vs hyphenless 32-char Data Connect UUID comparisons to eliminate false-positive `SHADOW_MISMATCH` errors.
- **Accelerated `SHADOW_READ` Verification:** **4 / 4 passed** (5 representative dual-write intents summing ₹2,495.74, `mismatches=0`, simulated webhooks `PROCESSED`/`FAILED`/`DUPLICATE` blocked, isolated rows cleaned up).
- **Controlled `NORMALIZED_ACTIVE` Dev/Test Activation (`2026-12-30T10:18:36.367Z`):** `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true` set in `.env.local` **only** (production hosting stays locked off). **7 / 7 post-activation checks passed** (primary read, atomic `PENDING → SUCCESS`, duplicate idempotency blocked, normalized webhook recorded, legacy `platform_configs` intact for instant rollback, isolated rows cleaned up).
- **Targeted Regression Tests:** **20 / 20 passed** (`merchantPayments.test.mjs`, `merchantQa.test.mjs`).
- **Final Production Build (`npm run build`):** **Passed** (`exit code 0`, `46s`).
- **Acknowledged Remaining Risks:** Backup verification declined (recovery readiness **UNVERIFIED**); synthetic testing does **not** replace organic live payment monitoring; live Razorpay/PhonePe/Paytm/Pine Labs credentials and physical EDC hardware remain external blockers.

---

## 2. Bugs Discovered & Fixed During QA

| # | Severity | File | Root Cause | Fix & Re-Test Evidence |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **CRITICAL** | `scripts/backfill-merchant-payments.mjs` | `isUuid()` rejected 32-char hyphenless UUIDs returned by Firebase Data Connect PostgreSQL (`82e280d9d11446708d670b5734c54a59`), causing the real legacy `PAY_INT` row to be falsely flagged as missing `businessId`/`branchId`. | Updated regex to match both 32-char hex and hyphenated UUIDs (matching `src/lib/branch/service.js`) and added post-backfill amount reconciliation. Re-ran `--apply` twice: **1 inserted, 0 failed; re-run: 0 inserted, 1 skipped, `amountMatched: true` (₹28.00)**. |
| **2** | **HIGH** | `src/lib/admin/merchantPaymentGovernance.js` | `branchOverridesByBiz` called `list.push(parsed)` then stored the object `parsed` instead of an array — would throw `TypeError: list.push is not a function` on duplicate/subsequent branch row. | Removed dead `list.push(parsed)` and stored `parsed` cleanly. Verified by `merchantQa.test.mjs`. |
| **3** | **HIGH** | `src/lib/payments/merchant/intentService.js` | `applyVerifiedWebhookToIntent()` searched only the last 200 intents in `listPaymentIntentsForBusiness()` without checking normalized `(provider, providerRef)`. | Added optional `provider` parameter and fallback lookup via `findNormalizedIntentByProviderRef()`. |
| **4** | **HIGH** | `src/app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js` | Dual-write to `merchant_webhook_events` was an unawaited dangling Promise (risk of silent drop in serverless), did not record `latencyMs`, did not log duplicate webhooks, and did not log missing signature headers. | Awaited dual-write safely inside `try/catch`, recorded `latencyMs`, logged `DUPLICATE` webhook rows, and logged `MERCHANT_WEBHOOK_MISSING_SIGNATURE`. Verified via live HTTP test. |
| **5** | **MEDIUM** | `src/lib/admin/merchantPaymentGovernance.js` | `getMerchantPaymentOverview()` fetched `pageSize: 100`, which would truncate KPI totals once the platform exceeds 100 businesses. | Added exact `allRowsSummary` computed across all non-archived businesses before pagination, and merged `listNormalizedWebhookEvents()` into `getMerchantWebhookAndApiHealth()`. |
| **6** | **MEDIUM** | `src/components/admin/finance/AdminMerchantPaymentsClient.jsx` | Error banner Retry button executed `setTab((t) => t)`, a React no-op that never retried the failed fetch. | Implemented `retryCurrentTab()` invoking the active tab's loader. |
| **7** | **MEDIUM** | `src/app/api/v1/admin/audit-logs/route.js` + `AdminMerchantPaymentsClient.jsx` | `?q=MERCHANT` missed `BUSINESS_PAYMENT_CONFIG_UPDATED`, `BRANCH_PAYMENT_CONFIG_UPDATED`, `POS_PAYMENT_MANUAL_CONFIRMED`, and `FEATURE_CONFIG_UPDATED`. | Added `scope=merchant_payments` exact action filter (works for both JSON view and CSV export). |
| **8** | **MEDIUM** | `src/lib/payments/merchant/intentService.js` | `shadowReadEnabled` fired a read without comparing `state`, `amount`, `businessId`, or `branchId` or logging discrepancies. | Implemented real field-level comparison logging `SHADOW_MISSING_NORMALIZED` and `SHADOW_MISMATCH`. |

---

## 3. Live Cloud Database & Backfill Verification

- **Counts Verified in `vanigavalagam-fdc:fdcdb`:**
  - `businesses`: 84
  - `branches`: 100
  - `saleOrders`: 47
  - `salePayments`: 43
  - `posPaymentIntents`: **1** (exact match with legacy `PAY_INT:*`)
  - `merchantWebhookEvents`: **0** (exact match with legacy webhook rows)
- **Backfill Evidence:**
  - Run 1 (`--apply`): `intentsDiscovered: 1`, `intentsInserted: 1`, `intentsFailed: 0`, `legacyValidAmountSum: 28`, `normalizedAmountSum: 28`, **`amountMatched: true`**
  - Run 2 (idempotency): `intentsDiscovered: 1`, `intentsInserted: 0`, `intentsSkipped: 1`, `intentsFailed: 0`, **`amountMatched: true`**
  - Legacy row `PAY_INT:8212fa0b-97b8-498b-9f92-067ce8127d9d` (`Fresh Garden Vegetables`, `CANCELLED`, ₹28 INR) remains preserved untouched in `platform_configs`.
- **Live Cloud SQL Constraint & Concurrency Tests (8/8 Passed, QA rows cleaned up):**
  1. Decimal amount (`1500.5`) & `INR` currency round-trip ✅
  2. Unique constraint `pos_payment_intents(business_id, idempotency_key)` ✅
  3. Tenant-scoped isolation (`Business B` gets 0 rows for `Business A` intent) ✅
  4. Concurrent `updateMany` conditional state transition race (exactly 1 winner) ✅
  5. Foreign key enforcement on `pos_payment_intents(business_id)` ✅
  6. Unique constraint `merchant_webhook_events(business_id, provider, provider_event_id)` ✅
  7. Backfilled legacy row intact ✅

---

## 4. Production Build & Live HTTP Verification

- **`npm run build`:** Passed (`exit code 0`, compiled in `33.9s`, zero TypeScript/syntax/ESLint errors; only pre-existing `@next/next/no-img-element` warnings).
- **Live `next start -p 8089` HTTP Checks (26/26 Passed):**
  - All 7 `/api/v1/admin/merchant-payments/*` endpoints returned `401` unauthenticated.
  - All Business/Branch/POS payment endpoints returned `401` unauthenticated.
  - Existing `/api/v1/admin/gateways` returned `401` unauthenticated.
  - Webhook invalid UUID returned `400`; missing signature returned `401`; invalid signature/provider mismatch returned `403`.
  - `/admin/merchant-payments`, `/admin/gateways`, `/dashboard/business`, `/dashboard/pos` redirected (`307`) to `/login`.
  - `/login`, `/privacy-policy`, `/terms` returned `200`.

---

## 5. Modified Files in QA & Bug-Fix Pass

- `scripts/backfill-merchant-payments.mjs`
- `src/lib/admin/merchantPaymentGovernance.js`
- `src/lib/payments/merchant/intentService.js`
- `src/app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js`
- `src/app/api/v1/admin/audit-logs/route.js`
- `src/components/admin/finance/AdminMerchantPaymentsClient.jsx`
- `src/lib/payments/merchant/merchantQa.test.mjs` (new QA test suite)
