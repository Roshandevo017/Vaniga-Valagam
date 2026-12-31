# Vaniga Valagam – Merchant Payment Production Readiness Report

**Date:** 2026-12-30  
**Normalized Storage Activation Status:** **READY FOR ACTIVATION** *(pending explicit owner approval to enable `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true`)*  
**Overall Live-Gateway Production Status:** **CONDITIONALLY READY** *(Manual Mode, Static UPI QR, Governance, Super Admin UI, Normalized DB & Backfill are verified; live third-party provider & EDC hardware verification remain external prerequisites.)*

---

## 1. Activation Prerequisite Checklist (Normalized Storage)

| Prerequisite | Status | Evidence |
| :--- | :---: | :--- |
| All critical payment, POS & admin governance tests pass | **PASS** | 52/52 passed (`merchantPayments`, `merchantQa`, `payments`, `hidScanner`, `phase2-governance-security`, `phase6-audit-logs`) |
| All critical security & auth tests pass | **PASS** | 26/26 live HTTP checks passed; zero `decryptSecret()` in Super Admin code |
| Financial precision & DB constraints verified | **PASS** | 8/8 live Cloud SQL tests (unique keys, FKs, tenant isolation, concurrent race winner = 1) |
| Runtime migration, dual-write, retry queue, shadow-read & rollback verified | **PASS** | 5/5 live Cloud SQL isolated tests passed; post-migration created & updated ₹750.25 `SUCCESS` record preserved on rollback |
| Historical backfill & reconciliation verified | **PASS** | Live `--apply` + idempotent re-run: 1/1 legacy intent migrated, `amountMatched: true` (₹28.00) |
| Dual-write & shadow-read mismatch detection | **PASS** | Implemented & safely awaited; logs `SHADOW_MISMATCH` / `SHADOW_MISSING_NORMALIZED` |
| Rollback safety | **PASS** | Legacy `platform_configs` rows untouched; rollback = `phase: "LEGACY_ACTIVE"` |
| Regression checks (SaaS gateways, POS scanner) | **PASS** | `payments.test.mjs` (12/12), `hidScanner.test.mjs` (12/12), `/admin/gateways` isolated |
| Final production build succeeds | **PASS** | `npm run build` exited `0` (33.9s) |
| Live `NORMALIZED_ACTIVE` flag enabled | **OFF (Safe Default)** | `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION` intentionally NOT set to `true` |

| Authenticated Microsoft Edge browser QA (Super Admin + Owner + POS) | **PASS** | Super Admin 13/13 (`BRANCHES_TAB_CHECK: PASS`, `404_URLS: []`, Manage modal `200`, zero secrets); Business Owner & POS 12/12 (all 5 sub-tabs, Split Payment builder, mobile `390×844`, `failedRequests: 0`). Temp auth profiles removed. |
| **Stage A: `DUAL_WRITE` Activation** | **ACTIVATED (LIVE)** | Activated `2026-12-30T08:54:29.606Z` (`version: 1`), `legacyIntentCount: 1`, `normalizedIntentCount: 1`, `amountMatched: true` (₹28.00), `retryQueueCount: 0`, `merchantErrorsCount: 0`. Legacy `platform_configs` stays authoritative; `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION` remains `unset`. |
| **Backup Verification & Recovery Readiness** | **DECLINED / UNVERIFIED (RISK)** | Backup verification was explicitly declined by the owner. No new backup was created and existing automatic backups were not modified. **Recovery readiness remains UNVERIFIED** and must be accepted as a known risk before `NORMALIZED_ACTIVE`. |
| **Live `DUAL_WRITE` Monitoring** | **IN PROGRESS (48m elapsed)** | `legacyIntentCount: 1`, `normalizedIntentCount: 1`, `amountMatched: true` (₹28.00), `mismatchCount: 0` (after UUID hyphen normalization fix in `intentService.js`), `retryQueueCount: 0`, `merchantErrorCount: 0`, `newIntentsSinceActivation: 0` (no organic live traffic yet). |
| **Stage B: `SHADOW_READ` Transition & Accelerated Verification** | **ACTIVATED (LIVE)** | Passed 4/4 live Cloud SQL accelerated verification checks (5 representative dual-write intents summing ₹2,495.74 across `SUCCESS`, `PROCESSING`, `FAILED`, `EXPIRED`; UUID normalization verified `mismatches=0`; simulated webhooks `PROCESSED`, `FAILED`, `DUPLICATE` blocked; all isolated QA records cleaned up). Transitioned to `SHADOW_READ` (`dualWriteEnabled: true`, `shadowReadEnabled: true`, `normalizedReadPrimary: false`). **Accelerated testing does NOT replace representative live payment monitoring.** |
| **Stage C: `NORMALIZED_ACTIVE` (Dev/Test Controlled Activation)** | **ACTIVATED (DEV/TEST ONLY)** | Activated `2026-12-30T10:18:36.367Z` with `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true` in `.env.local` ONLY. Passed 7/7 post-activation isolated verification checks (primary read, atomic transition, duplicate rejection, normalized webhook, legacy intact, cleanup complete). **Production hosting activation remains OFF** pending separate approval. |

---

## 2. Controlled Activation, Monitoring & Rollback Procedure

1. **Stage A – `DUAL_WRITE`:** Set `MERCHANT_PAY_MIGRATION_STATE.phase = "DUAL_WRITE"`. Monitor `MERCHANT_PAY_SYNC_RETRY_QUEUE` and `platform_error_logs` (`module: "MERCHANT_PAYMENTS"`) for 24–48 hours.
2. **Stage B – `SHADOW_READ`:** Transition to `SHADOW_READ`. Confirm zero `SHADOW_MISMATCH` or `SHADOW_MISSING_NORMALIZED` entries in `platform_error_logs`.
3. **Stage C – `NORMALIZED_ACTIVE` (Requires Explicit Approval):**
   - Set environment variable `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true`.
   - Transition `MERCHANT_PAY_MIGRATION_STATE.phase = "NORMALIZED_ACTIVE"`.
4. **Instant Rollback Procedure:**
   - Set `MERCHANT_PAY_MIGRATION_STATE.phase = "LEGACY_ACTIVE"` (or unset `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION`).
   - Legacy `platform_configs` records remain fully intact with zero data loss.

---

## 3. External Prerequisites & Remaining Blockers

| Item | Status | Action Required |
| :--- | :--- | :--- |
| **`MESSAGING_ENCRYPTION_KEY`** | **Required in Prod** | Ensure a strong 16+ char secret is configured in the production hosting environment for AES-256-GCM encryption of business merchant credentials. |
| **Razorpay Live Merchant Testing** | **External Blocker** | Requires a real business's `rzp_live_*` credentials and registered HTTPS webhook URL (`/api/v1/pos/payments/webhooks/RAZORPAY/<BUSINESS_UUID>`). |
| **PhonePe / Paytm / Pine Labs** | **External Blocker** | Adapters are honestly flagged unverified; require merchant-issued live API keys and (for Pine Labs/Paytm EDC) certified physical card terminal hardware. |
| **Interactive Authenticated Browser QA** | **Recommended Before Go-Live** | Execute manual click-through of `/admin/merchant-payments`, `/dashboard/business`, and `/dashboard/pos` using an authenticated Super Admin and Business Owner session in light/dark themes. |

---

## 4. Production Safety Confirmations

- No new cloud database, Cloud SQL instance, Firebase project, or Firestore DB was created.
- Existing SaaS subscription billing (`/admin/gateways`), `subscription_payments`, `billing_invoices`, and `subscription_refunds` remain completely separate and unmodified.
- No real-money transactions or destructive database operations were executed.
- All isolated QA test records in Cloud SQL were automatically deleted after verification.
- Development `MOCK_SANDBOX` provider is strictly blocked when `NODE_ENV=production`.
