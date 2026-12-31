# Vaniga Valagam – Super Admin Merchant Payment Management

This document describes the implemented **Super Admin Merchant Payment Monitoring & Governance** module across Phases 1–4.

---

## 1. Purpose & Domain Separation

| Domain | Route | Managed By | Settlement Account |
| :--- | :--- | :--- | :--- |
| **SaaS Subscription Billing** | `/admin/gateways` | Super Admin | Vaniga Valagam Platform |
| **Retail Merchant Payments** | `/admin/merchant-payments` | Governance by Super Admin; Funds & Credentials by Business Owner | **Individual Business Merchant Account** |

Super Admin **never** accesses merchant API secrets, modifies business credentials, initiates retail refunds, withdraws merchant funds, or alters settlements.

---

## 2. Phase 1: Policy, Security & Governance Foundation

- **Module:** `src/lib/admin/merchantPaymentGovernance.js`
- **Config Key:** `MERCHANT_PROVIDER_GOVERNANCE` in `platform_configs` (`category: "SAAS_CONFIG"`), updated atomically using optimistic concurrency (`platformConfig_updateMany` with `version` check).
- **Controls:**
  - Global provider enable/disable (`RAZORPAY`, `PHONEPE`, `PAYTM`, `PINELABS`, `MOCK_SANDBOX`).
  - Provider maintenance mode with mandatory reason.
  - Business-level merchant integration suspension/reactivation with mandatory reason, actor ID, and timestamps.
  - `MOCK_SANDBOX` is strictly blocked in production.
- **6-Gate Server-Side Policy Evaluator (`evaluateMerchantIntegrationAccess()`):**
  1. `providerGloballyEnabled`
  2. `planEntitled` (`isPlatformFeatureEnabledForBusiness`)
  3. `businessIntegratedEnabled`
  4. `merchantConfigValid`
  5. `notSuspended`
  6. `branchConfigValid`
- **Enforced On:** New dynamic UPI QR generation, QR regeneration, and card terminal initiation inside `src/lib/payments/merchant/intentService.js`.
- **Preserved During Restriction:** Manual Mode (Cash, Static Merchant UPI QR, Bank Transfer, standalone manual EDC), existing invoices/history, encrypted merchant credentials, in-flight status verification (`refreshAndVerifyPaymentIntent`), valid webhook processing, and late-payment confirmations.
- **Feature Entitlements (`src/lib/admin/saasConfigService.js`):**
  - `MERCHANT_INTEGRATED_PAYMENTS`
  - `DYNAMIC_UPI_QR`
  - `CARD_TERMINAL_INTEGRATION`
  - Backward-compatible defaults: enabled on `["FREE", "BASIC", "PREMIUM", "GOLD"]` so existing businesses are never disrupted.
- **Webhook Telemetry:** `src/app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js` is wrapped with `withApiTelemetry("MERCHANT_PAYMENTS", ...)` and logs invalid signatures, replay rejections, and processing failures to `platform_security_events` / `platform_error_logs` (non-blocking).

---

## 3. Phase 2: Super Admin APIs

All routes enforce `assertSuperAdminSession(session)`, strip all secret values (returning `hasKeySecret` / `hasWebhookSecret` booleans only), and are wrapped with `withApiTelemetry("MERCHANT_PAYMENTS", ...)`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/admin/merchant-payments/overview` | Actual DB-backed KPIs & recent security events |
| `GET` / `PATCH` | `/api/v1/admin/merchant-payments/providers` | Global provider catalog, enable/disable & maintenance mode |
| `GET` | `/api/v1/admin/merchant-payments/businesses` | Searchable, filterable, paginated business merchant list |
| `GET` | `/api/v1/admin/merchant-payments/businesses/[businessId]` | Non-secret detail & 6-gate policy evaluation |
| `PATCH` | `/api/v1/admin/merchant-payments/businesses/[businessId]/governance` | Suspend or reactivate integrated payments (mandatory reason) |
| `GET` | `/api/v1/admin/merchant-payments/branches` | Branch inheritance/overrides, static UPI, counters, terminals & restrictions |
| `GET` | `/api/v1/admin/merchant-payments/health` | Webhook & API latency/error/security metrics |
| `GET` | `/api/v1/admin/audit-logs?q=MERCHANT&export=csv` | Reused existing audit log filter & CSV export endpoint |

---

## 4. Phase 3: Super Admin UI (`/admin/merchant-payments`)

- **Navigation:** Added **Merchant Payments** under `ProtectedShell.jsx` (separate from **Payment Gateways** `/admin/gateways`).
- **Components:** `src/app/admin/merchant-payments/page.jsx`, `src/components/admin/finance/AdminMerchantPaymentsClient.jsx`.
- **Tabs:**
  1. **Overview** — Real KPIs and recent integration security events.
  2. **Providers** — Enable/disable globally, maintenance mode with mandatory reason, honest implementation status badges.
  3. **Business Merchants** — Searchable, filterable, paginated table + detail modal + Suspend/Reactivate with confirmation & mandatory reason.
  4. **Branches & Terminals** — Inheritance vs override, effective provider, static UPI status, counter/terminal counts, active restriction badge.
  5. **Webhook & API Health** — Date/provider filters, processed vs failed webhooks, invalid signatures/replays, API errors & average latency.
  6. **Feature Entitlements** — Direct integration link to existing `/admin/features`.
  7. **Audit Logs** — Pre-filtered merchant payment audit events + CSV export.

---

## 5. Phase 4: Normalized Cloud Database Schema & Migration

Two **non-destructive** entities were added to `dataconnect/schema/schema.gql` in the existing Firebase Data Connect project (`vaiga-valagam`, service `vanigavalagam`, database `fdcdb`, Cloud SQL `vanigavalagam-fdc`, `us-east4`):

1. **`PosPaymentIntent` (`pos_payment_intents`)**
   - Replaces capped JSON indexes (`PAY_BIZ_IDX:*` cap 200 / `PAY_SALE_IDX:*` cap 50).
   - Unique `(business_id, idempotency_key)`.
   - Indexes: `(business_id, created_at)`, `(business_id, branch_id)`, `(business_id, state)`, `(business_id, sale_order_id)`, `(provider, provider_ref)`.
2. **`MerchantWebhookEvent` (`merchant_webhook_events`)**
   - Replaces hash-only `RZP_WH:*` monitoring limitation.
   - Unique `(business_id, provider, provider_event_id)`.
   - Indexes: `(business_id, received_at)`, `(provider, status)`.
   - Stores sanitized error codes, latency, retry count, and intent reference—never raw sensitive payloads.

### Migration Lifecycle & Cutover Safety (`src/lib/payments/merchant/migrationState.js`)
Supports all 6 controlled lifecycle states stored atomically in `platform_configs` (`MERCHANT_PAY_MIGRATION_STATE`):
- `LEGACY_ACTIVE` (initial authoritative state)
- `BACKFILL_IN_PROGRESS`
- `DUAL_WRITE` (writes to both legacy `platform_configs` and normalized PostgreSQL tables; durable retry queue `MERCHANT_PAY_SYNC_RETRY_QUEUE`)
- `RECONCILIATION`
- `SHADOW_READ`
- `NORMALIZED_ACTIVE` (**implemented but safety-locked** — requires explicit `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true` after comprehensive QA approval)

### Migration & Backfill Status (Verified on `vaiga-valagam` / `vanigavalagam-fdc` / `fdcdb`)
1. `firebase dataconnect:sdk:generate` — **COMPLETED** (exit code `0`)
2. `firebase dataconnect:sql:diff` — **COMPLETED** (purely additive `CREATE TABLE` + indexes/unique constraints only)
3. `firebase dataconnect:sql:migrate --force` — **COMPLETED** (both tables created in `vanigavalagam-fdc:fdcdb`)
4. `firebase deploy --only dataconnect --force` — **COMPLETED** (connector & schema deployed to `projects/vaiga-valagam/locations/us-east4/services/vanigavalagam`)
5. `node --env-file=.env.local scripts/backfill-merchant-payments.mjs --apply` — **COMPLETED** (after fixing 32-char hex UUID validation; migrated 1/1 legacy `PAY_INT:*` row for `Fresh Garden Vegetables`, `CANCELLED`, ₹28 INR; re-run idempotent: `intentsSkipped: 1`, `amountMatched: true`; legacy row preserved untouched in `platform_configs`)
6. Live Cloud SQL constraint, tenant isolation, FK, webhook idempotency & concurrent state-transition verification — **COMPLETED** (8/8 passed)
7. Authenticated Microsoft Edge Playwright QA (Super Admin 13/13 + Business Owner & POS 12/12) — **COMPLETED** (`404_URLS: []`, `failedRequests: 0`, `secretLeakFound: false`, mobile `390×844` clean, temp auth profiles deleted)
8. Stage A: `DUAL_WRITE` — **ACTIVATED (`2026-12-30T08:54:29.606Z`, `version: 1`)** on `vanigavalagam-fdc:fdcdb` (`legacy storage authoritative`, `retryQueueCount: 0`, `amountMatched: true`, `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION` unset; audit log `MERCHANT_PAYMENT_MIGRATION_PHASE_UPDATED` recorded).
9. Stage B: `SHADOW_READ` — **ACTIVATED** after accelerated verification (5 representative dual-write intents summing ₹2,495.74, UUID normalization fix verified `mismatches=0`, simulated webhooks verified, all isolated QA records cleaned up; legacy storage stays authoritative). **Accelerated testing does not replace representative live payment monitoring.**
10. Stage C: `NORMALIZED_ACTIVE` — **ACTIVATED FOR DEV/TEST (`2026-12-30T10:18:36.367Z`)** via `ALLOW_NORMALIZED_PAYMENTS_ACTIVATION=true` in `.env.local` ONLY (`dualWriteEnabled: true`, `normalizedReadPrimary: true`; 7/7 post-activation checks passed; legacy records preserved intact). **Production hosting activation remains OFF pending separate approval.** Backup recovery remains **UNVERIFIED**, and accelerated synthetic testing does **not** replace organic live payment monitoring.
