# Vaniga Valagam – Super Admin Merchant Payment Management Architecture Audit

**Status:** Read-Only Architecture Audit (No source code or database changes made)  
**Date:** 2026-12-30  
**Scope:** Feasibility, database, security, payment continuity, API, and UI audit for adding **Super Admin Merchant Payment Monitoring & Governance** without controlling retail customer funds or modifying existing SaaS subscription payments.

> **Legend:** Throughout this report, items are explicitly labeled **[EXISTING]** (verified directly in repository source code) or **[PROPOSED]** (recommended for future approved implementation).

---

## 1. Existing Implementation Findings

### 1.1 Super Admin Platform & Finance Boundary
- **[EXISTING]** Super Admin routes live under `src/app/admin/*` and APIs under `src/app/api/v1/admin/*`, guarded by `assertSuperAdminSession(session)` (backend) and `canAccessPath("/admin", ...)` (page SSR).
- **[EXISTING]** `/admin/gateways` (`src/app/admin/gateways/page.jsx`, `src/app/api/v1/admin/gateways/route.js`) and `src/lib/admin/financialService.js` (`listPaymentGateways`, `updatePaymentGateway`) manage **SaaS platform subscription payments only** (`subscription_payments`, `billing_invoices`, `subscription_refunds`, `getSafePaymentConfigSummary()`).
- **[EXISTING]** `src/lib/payments/index.js` explicitly separates `PAYMENT_DOMAINS.SAAS_SUBSCRIPTION` (platform account) from retail/storefront customer payments (tenant merchant account; platform account prohibited).
- **[EXISTING]** Other tenant-scoped feature modules already have dedicated Super Admin governance consoles under `/admin/*` using the exact pattern proposed here:
  - `/admin/messaging` (`src/app/api/v1/admin/messaging/*`)
  - `/admin/khata` (`src/app/api/v1/admin/khata/route.js`)
  - `/admin/pickup` (`src/app/api/v1/admin/pickup/route.js`)
  - `/admin/loyalty`, `/admin/hr`, `/admin/b2b`, `/admin/accounting`, `/admin/ai-intelligence`

### 1.2 Subscription Feature Entitlements
- **[EXISTING]** `src/lib/admin/saasConfigService.js` implements a centralized feature matrix stored in `platform_configs` under key `FEATURE_CATALOG` (`category: "SAAS_CONFIG"`).
- **[EXISTING]** `isPlatformFeatureEnabledForBusiness(businessId, planCode, featureKey)` supports:
  1. Per-business override (`businessOverrides[businessId][featureKey]` = `true` / `false` / inherit)
  2. Plan-level `subscription_plans.features_json` check
  3. Default `FEATURE_CATALOG` tier array check (with base-tier prefix support like `GOLD_5150` → `GOLD`)
- **[EXISTING]** There are currently **17 feature keys** in `DEFAULT_FEATURE_CATALOG` (e.g., `POS_BILLING`, `ONLINE_SHOP`, `KHATA_LEDGER`, `WHATSAPP_NOTIFICATIONS`). There is **no** merchant payment feature key yet (e.g., `MERCHANT_INTEGRATED_PAYMENTS`, `DYNAMIC_UPI_QR`, `CARD_TERMINAL_INTEGRATION`).

### 1.3 Business & Branch Merchant Payment Implementation
- **[EXISTING]** Business Owner payment settings live in `src/lib/payments/merchant/configStore.js`:
  - Business default key: `BIZ_POS_PAYMENT_CFG:{businessId}` (`category: "BIZ_PAYMENT_CFG"`)
  - Branch override key: `BR_POS_PAY_CFG:{businessId.slice(0,8)}:{branchId}` (`category: "BIZ_PAYMENT_CFG"`)
  - Secrets (`keySecret`, `webhookSecret`) are encrypted at rest with **AES-256-GCM** via `encryptSecret` / `decryptSecret` (`src/lib/messaging/crypto.js`) and masked via `maskSecret` before API responses.
  - Note: Branch config key uses `businessId.slice(0, 8)` + full `branchId` (UUID), which fits `platform_configs.config_key` (`varchar(80)`).
- **[EXISTING]** `src/lib/payments/merchant/constants.js` defines:
  - Methods: `CASH`, `UPI`, `DEBIT_CARD`, `CREDIT_CARD`, `BANK_TRANSFER`, `SPLIT`, `PARTIAL` (plus legacy `CARD`, `CREDIT`, `OTHER`)
  - Modes: `MANUAL`, `INTEGRATED`
  - Providers: `NONE`, `RAZORPAY`, `PHONEPE`, `PAYTM`, `PINELABS`, `MOCK_SANDBOX`
  - States: `PENDING`, `PROCESSING`, `SUCCESS`, `FAILED`, `CANCELLED`, `EXPIRED`, `PARTIAL`, `REFUNDED`
- **[EXISTING]** `src/lib/payments/merchant/providers.js` implements:
  - Full Razorpay merchant REST adapter (`testConnection`, `createDynamicUpiQr`, `verifyDynamicQrStatus`, `initiateRefund`, `verifyWebhookSignature`)
  - Unverified partner adapters for `PHONEPE`, `PAYTM`, `PINELABS` (honestly return `UNVERIFIED_EXTERNAL_API` / `PROVIDER_UNVERIFIED` / `HARDWARE_UNVERIFIED`)
  - Dev-only `MOCK_SANDBOX` strictly blocked when `NODE_ENV === "production"`
- **[EXISTING]** `src/lib/payments/merchant/intentService.js` persists payment intents in `platform_configs` (`category: "POS_PAY_INTENT"`):
  - Intent key: `PAY_INT:{intentId}`
  - Sale index: `PAY_SALE_IDX:{saleId}` (max 50 IDs)
  - Business index: `PAY_BIZ_IDX:{businessId}` (max 200 IDs)
- **[EXISTING]** `src/app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js` verifies HMAC signature, 10-minute timestamp replay window, amount & currency match, and atomic idempotency via `claimWebhookEvent()` (`src/lib/payments/webhookStore.js`, key `RZP_WH:{sha256}` in `platform_configs`).
- **[EXISTING]** **Critical Gap Found During Audit:** Currently, `intentService.js` and `configStore.js` do **not** check:
  - A platform-global provider enable/disable flag
  - Subscription plan feature entitlements (`isPlatformFeatureEnabledForBusiness`)
  - A Super Admin business-level merchant integration suspension flag
  - Webhook telemetry metrics (success/failure counts, signature failures, latency) are **not** persisted separately outside `platform_configs` idempotency claims (`RZP_WH:*`).
  - `src/app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js` is **not** wrapped with `withApiTelemetry()`.

---

## 2. Reusable Infrastructure

| Capability | Existing Asset | Reuse Strategy |
| :--- | :--- | :--- |
| Super Admin Guard | `assertSuperAdminSession()` (`src/lib/admin/service.js`) | Reuse on all new `/api/v1/admin/merchant-payments/*` endpoints |
| API Telemetry Wrapper | `withApiTelemetry()` (`src/lib/admin/platformConfigStore.js`) | Wrap all new admin APIs and POS webhook receiver |
| Audit Logging | `recordPlatformAudit()` + `listEnhancedAuditLogs()` (`GET /api/v1/admin/audit-logs`) | Filter existing `platform_audit_logs` by merchant payment actions/target types |
| Audit CSV Export | `formatAuditLogsCsv()` (`src/lib/admin/monitoringService.js`) | Reuse directly for Merchant Integration Audit Logs tab |
| Feature Entitlements | `getFeatureManagement()`, `updateFeatureManagement()`, `isPlatformFeatureEnabledForBusiness()` (`src/lib/admin/saasConfigService.js`) | Add merchant payment feature keys to `DEFAULT_FEATURE_CATALOG` |
| Security Events | `recordPlatformSecurityEvent()` (`src/lib/admin/platformConfigStore.js`) | Log repeated invalid webhook signatures, replay attempts, and integration suspensions |
| Error Logging | `recordPlatformErrorLog()` (`src/lib/admin/platformConfigStore.js`) | Capture provider API failures/outages without leaking secrets |
| Webhook Idempotency | `claimWebhookEvent()`, `completeWebhookEvent()`, `failWebhookEvent()` (`src/lib/payments/webhookStore.js`) | Reuse and read sanitized webhook processing status |
| Config Persistence | `getPlatformConfigRecord()`, `upsertPlatformConfigRecord()` | Reuse for low-volume global provider governance policy |
| Encryption/Masking | `decryptSecret()`, `maskSecret()` (`src/lib/messaging/crypto.js`) | Never decrypt in Super Admin APIs; expose boolean `hasKeySecret` / `hasWebhookSecret` only |
| Admin UI Primitives | `AdminSharedUi.jsx`, `Badge`, `Button`, `BusinessSlideOverDrawer.jsx`, `ProtectedShell.jsx` | Reuse for consistent Super Admin layout, dark/light theme, and navigation |

---

## 3. Missing Functionality (Gap Analysis)

| Proposed Capability | Exists Today? | Gap Description |
| :--- | :---: | :--- |
| Integration Overview | No | No aggregated view of businesses using Manual vs Integrated Mode, provider adoption, active/suspended counts, or recent intent/webhook states. |
| Business Merchant Monitoring | No | No Super Admin list/detail endpoint aggregating `BIZ_POS_PAYMENT_CFG:*` across businesses without exposing secrets. |
| Payment Provider Management | No | No global enable/disable toggle or maintenance mode per retail provider (`RAZORPAY`, `PHONEPE`, `PAYTM`, `PINELABS`, `MOCK_SANDBOX`). |
| Branch Integration Monitoring | No | No Super Admin read-only inspection of `BR_POS_PAY_CFG:*` (inherit vs override, counter counts, terminal IDs/statuses). |
| Webhook & API Health Monitoring | Partial | `platform_api_metrics` and `RZP_WH:*` exist, but POS webhook route lacks `withApiTelemetry()`, and there is no webhook failure/signature-mismatch dashboard view. |
| Security Suspension & Reactivation | No | No business-level merchant integration suspension state (independent of suspending the whole business account). |
| Subscription Feature Entitlements | Partial | Framework exists (`FEATURE_CATALOG`), but merchant payment feature keys are not yet registered or enforced server-side. |
| Merchant Integration Audit Logs | Partial | `BUSINESS_PAYMENT_CONFIG_UPDATED`, `BUSINESS_MERCHANT_DISCONNECTED`, `BUSINESS_MERCHANT_CONNECTION_TESTED`, `BRANCH_PAYMENT_CONFIG_UPDATED`, `POS_PAYMENT_MANUAL_CONFIRMED` are already logged, but there is no pre-filtered Merchant Payments audit view. |

---

## 4. Recommended Architecture

Keep the existing **strict separation** between SaaS Platform Billing (`/admin/gateways`) and Business Retail Merchant Governance (**[PROPOSED]** `/admin/merchant-payments`).

```text
Super Admin UI (/admin/merchant-payments)
   │  HTTPS JSON (assertSuperAdminSession)
   ▼
/api/v1/admin/merchant-payments/*  (Never decrypts secrets; read-only monitoring + governance flags)
   │
   ├── Global Provider Governance Policy  ──► platform_configs (key: MERCHANT_PROVIDER_GOVERNANCE)
   ├── Subscription Feature Entitlements  ──► platform_configs (key: FEATURE_CATALOG)
   ├── Business/Branch Config Inspector   ──► platform_configs (BIZ_POS_PAYMENT_CFG:* / BR_POS_PAY_CFG:*) [secrets stripped]
   ├── Webhook & API Health Aggregator    ──► platform_configs (RZP_WH:*) + platform_api_metrics + platform_error_logs
   └── Audit & Security Events            ──► platform_audit_logs + platform_security_events
```

### Centralized Server-Side Policy Evaluator **[PROPOSED]**
Introduce a single read-only helper `evaluateMerchantIntegrationAccess({ businessId, branchId, provider, planCode })` called by:
- `createPosPaymentIntent()` (for **new** dynamic QR / card terminal requests only)
- `testBusinessMerchantConnection()`
- Business Settings UI status badge

It must evaluate all 6 independent boolean gates in order:
1. `providerGloballyEnabled` — Provider is enabled in `MERCHANT_PROVIDER_GOVERNANCE` (not disabled or in maintenance mode).
2. `planEntitled` — `isPlatformFeatureEnabledForBusiness(businessId, planCode, featureKey)` returns `true`.
3. `businessEnabled` — Business has `processingMode === "INTEGRATED"` and a provider selected.
4. `merchantConfigValid` — Required non-empty credentials/environment prefix match (checked without returning secrets).
5. `notSuspended` — Business merchant integration is not suspended in `MERCHANT_PROVIDER_GOVERNANCE.suspendedBusinesses[businessId]`.
6. `branchConfigValid` — If branch overrides business config, branch override provider & required fields are valid.

---

## 5. Database Architecture Audit

### Existing Entity Assessment (`dataconnect/schema/schema.gql`, `schemaValidation: "STRICT"`)

| Entity / Key Pattern | Current Role | Sufficient for Super Admin Governance? | Bottlenecks / Risks |
| :--- | :--- | :--- | :--- |
| `platform_configs` (`BIZ_POS_PAYMENT_CFG:*`, `BR_POS_PAY_CFG:*`) | Business & branch merchant configs | **Yes (short-to-medium term)** | No server-side index on `provider` or `connectionStatus` inside `value_json`; listing all businesses requires prefix/category scan (`category: "BIZ_PAYMENT_CFG"`). Acceptable up to ~500–1,000 businesses. |
| `platform_configs` (`PAY_INT:*`, `PAY_BIZ_IDX:*`) | POS payment intents | **Limited for high volume** | `PAY_BIZ_IDX:{businessId}` caps at 200 intent IDs (`slice(0, 200)`), silently dropping older intents from business-level scans; no relational index on `state`, `provider`, `branch_id`, or `created_at`. |
| `platform_configs` (`RZP_WH:*`) | Webhook idempotency | **Limited for monitoring** | Keyed by SHA-256 hash only; cannot efficiently query recent webhook failures per business or provider without full category scan. |
| `platform_audit_logs` | Governance & config audit trail | **Yes** | Indexed on `actorUserId` and `(targetType, targetId)`. Action/time filtering is already supported in `monitoringService.js`. |
| `platform_api_metrics` | API latency & error counts | **Yes** | Indexed on `(endpoint, createdAt)` and `(isError, createdAt)`. Needs `withApiTelemetry()` on POS webhook route. |
| `platform_security_events` | Security alerts & incidents | **Yes** | Indexed on `(status, severity)` and `(eventType, createdAt)`. Ideal for invalid webhook signature / replay spikes. |
| `subscription_plans` | Plan catalog & `features_json` | **Yes** | Already integrates directly with `isPlatformFeatureEnabledForBusiness()`. |

### Recommendation on Dedicated Entities

1. **Phase 1 (Zero DB Migration — Safe with `STRICT` schema validation):**
   - Store global provider governance & business suspension flags in `platform_configs` under `MERCHANT_PROVIDER_GOVERNANCE` (`category: "SAAS_CONFIG"`).
   - Add `MERCHANT_INTEGRATED_PAYMENTS`, `DYNAMIC_UPI_QR`, `CARD_TERMINAL_INTEGRATION` to `FEATURE_CATALOG`.
   - Wrap webhook & POS intent APIs with `withApiTelemetry()` and log invalid webhook signatures to `platform_security_events`.
   - Query `platform_configs` filtered by `category = "BIZ_PAYMENT_CFG"` (with secrets strictly stripped before leaving the data layer).

2. **Phase 2 (Optional Dedicated Tables — Only if high-volume / multi-thousand tenant scale is reached):**
   - `merchant_webhook_events` (`id`, `business_id`, `provider`, `event_id`, `event_name`, `provider_ref`, `status`, `http_status`, `error_code`, `received_at`) — indexed on `(business_id, received_at DESC)`, `(provider, status, received_at DESC)`, unique `(business_id, provider, event_id)`. Retention: 90 days.
   - `pos_payment_intents` (normalized table replacing `PAY_INT:*` in `platform_configs`) — eliminates the 200-ID cap and enables indexed queries, exact concurrency via row-level `UPDATE ... WHERE state = 'PENDING'`, and safe retention archiving (180–365 days while keeping `sale_payments` forever).
   - *Do not apply any schema migration without explicit user approval per `Rules.md` Rule 17.*

---

## 6. Proposed API Endpoints **[PROPOSED]**

All routes require `assertSuperAdminSession(session)` and are wrapped with `withApiTelemetry("MERCHANT_PAYMENTS", ...)`.

| Method | Endpoint | Purpose | Secret Exposure |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/merchant-payments/overview` | Aggregated counts from real persisted records (businesses by mode, providers, suspended count, webhook errors, recent security events). | None |
| `GET` | `/api/v1/admin/merchant-payments/providers` | Global provider status catalog (`RAZORPAY`, `PHONEPE`, `PAYTM`, `PINELABS`, `MOCK_SANDBOX`), capability flags, enabled/maintenance state. | None |
| `PATCH` | `/api/v1/admin/merchant-payments/providers` | Enable/disable a provider globally or set maintenance notice + reason (audited). | None |
| `GET` | `/api/v1/admin/merchant-payments/businesses` | Paginated list of businesses with processing mode, provider, environment, connection status, suspension state, branch override count, `hasKeySecret`, `hasWebhookSecret`. | **Masked/booleans only** |
| `GET` | `/api/v1/admin/merchant-payments/businesses/[businessId]` | Detailed non-secret view of a business's merchant integration, branch overrides, counters, registered terminal counts/statuses, and recent intent/webhook counts. | **Masked/booleans only** |
| `PATCH` | `/api/v1/admin/merchant-payments/businesses/[businessId]/governance` | Suspend or reactivate a business's **integrated** merchant payments (mandatory reason, preserves credentials, does NOT suspend business login/POS). | None |
| `GET` | `/api/v1/admin/merchant-payments/branches` | Cross-business branch integration monitor (inherit vs override, static UPI configured boolean, counter & terminal counts). | None |
| `GET` | `/api/v1/admin/merchant-payments/health` | Webhook & API telemetry from `platform_api_metrics`, `platform_error_logs`, `platform_security_events`, and `RZP_WH:*` records. | None |

---

## 7. Security & Permission Matrix

| Action | Super Admin | Business Owner / Admin | Branch Manager | Cashier / Staff |
| :--- | :---: | :---: | :---: | :---: |
| Enable/disable provider globally | **Allow** | Deny | Deny | Deny |
| Manage plan feature entitlements | **Allow** | Deny | Deny | Deny |
| Suspend/reactivate business integration | **Allow** (with reason) | Deny | Deny | Deny |
| View business integration metadata/health | **Allow** (no secrets) | Own business only | Own branch status | Read-only POS badge |
| View / update merchant API secrets | **DENY** | **Allow** (write-only, masked) | Deny | Deny |
| Initiate retail customer refund | **DENY** | **Allow** | Within role perms | Deny |
| Withdraw funds / edit settlements | **DENY** | Via provider portal only | Deny | Deny |
| View customer card / UPI credentials | **DENY** | **DENY** | **DENY** | **DENY** |
| Use Manual Mode (Cash, Static QR, Manual EDC) | N/A | **Allow** | **Allow** | **Allow** |

### Strict Super Admin Prohibitions
- **Never** call `decryptSecret()` in any `/api/v1/admin/merchant-payments/*` handler.
- **Never** return `keySecret`, `webhookSecret`, or even partial secret substrings in Super Admin responses (return `hasKeySecret: Boolean` and `hasWebhookSecret: Boolean` only).
- **Never** provide an endpoint for Super Admin to mutate business merchant credentials, trigger retail refunds, or alter retail settlement data.

---

## 8. Payment Continuity Strategy

When a provider is disabled globally, placed in maintenance, suspended for a business, or removed from a subscription plan:

1. **New Integrated Payment Requests:** Blocked server-side in `createPosPaymentIntent()` with explicit, structured error codes (`PROVIDER_GLOBALLY_DISABLED`, `INTEGRATION_SUSPENDED`, `PLAN_NOT_ENTITLED`).
2. **Manual Mode Fallback:** Cash, Static Merchant UPI QR, Bank Transfer, and standalone manual EDC card recording **continue working without interruption**.
3. **In-Flight / Previously Initiated Payments:** `refreshAndVerifyPaymentIntent()` and `POST /api/v1/pos/payments/webhooks/[provider]/[businessId]` **MUST continue verifying and reconciling** previously created intents so paid customer transactions are never lost or orphaned.
4. **Late Payment Confirmations:** Webhooks arriving after QR expiry or during suspension still update the existing intent with `latePayment: true` and audit metadata for reconciliation.
5. **Duplicate Payment Prevention During Fallback:** When a cashier falls back to manual payment while a dynamic QR intent is still `PENDING`, the UI must cancel the pending intent (or check its status first) and `recordAdditionalSalePayment()` continues enforcing reference deduplication and overpayment guards.
6. **Credential Preservation:** Suspending a business's merchant integration only sets `suspended: true` in `MERCHANT_PROVIDER_GOVERNANCE`—it **never** deletes encrypted merchant credentials, so reactivation is seamless.
7. **Historical Data:** Existing `sale_orders`, `sale_payments`, `sale_returns`, and invoices remain 100% intact.

---

## 9. UI Implementation Plan **[PROPOSED]**

- **Navigation Placement:** Add `/admin/merchant-payments` ("Merchant Payments") inside `ProtectedShell.jsx` under the **Platform Security & Monitoring** or **Finance** group, visually distinct from `/admin/gateways` (label `/admin/gateways` clearly as SaaS Billing Gateways if desired, without altering its functionality).
- **Tabbed Dashboard (`/admin/merchant-payments`):**
  1. **Overview** — Real KPI cards (Active Integrated Businesses, Manual-Only Businesses, Suspended Integrations, Active Providers, Recent Webhook Errors, Open Security Alerts). Zero synthetic metrics.
  2. **Providers** — Global toggle, maintenance mode flag, and honest implementation badge (`IMPLEMENTED`, `ADAPTER_READY_UNVERIFIED`, `HARDWARE_REQUIRED_UNVERIFIED`, `DEV_ONLY`).
  3. **Businesses** — Filterable table (mode, provider, env, status, suspended) with slide-over detail drawer showing branch overrides, terminal counts, and **Suspend / Reactivate Integration** action (requiring reason).
  4. **Branches & Terminals** — Read-only cross-tenant branch override & registered terminal status table.
  5. **Webhook & API Health** — Real `platform_api_metrics` latency/error summary, `RZP_WH:*` processing outcomes, and `platform_security_events` for signature/replay failures.
  6. **Audit Logs** — Pre-filtered view of `platform_audit_logs` for merchant payment actions with CSV export (reusing `formatAuditLogsCsv`).
- **Required UI States:** Explicit Loading skeletons, Empty states ("No businesses have configured integrated payments yet"), Error alerts with retry, and Unavailable/Unverified states for external metrics not yet collected.

---

## 10. Risks & Limitations

| Risk / Limitation | Impact | Mitigation |
| :--- | :--- | :--- |
| `platform_configs` JSON scanning at scale | Slower admin list queries beyond ~1,000 tenants | Use server-side pagination/caching initially; migrate to normalized tables in Phase 2. |
| `PAY_BIZ_IDX` capped at 200 intent IDs | Older intents omitted from business-level index | Migrate intents to a dedicated `pos_payment_intents` table before high-volume supermarket rollout. |
| Unverified partner adapters (`PHONEPE`, `PAYTM`, `PINELABS`) | Live provider health cannot be probed without merchant keys | Clearly badge them as Unverified / Hardware Required; never fabricate uptime percentages. |
| Webhook observability gap | POS webhook route is not yet wrapped in `withApiTelemetry()` | Add telemetry wrapper and `recordPlatformSecurityEvent()` for invalid signatures / replays. |
| Accidental disruption of in-flight payments | Blocking webhook/status check during suspension orphans paid orders | Enforce governance gates **only** on new intent creation, never on status verification or webhooks. |

---

## 11. Phased Implementation Roadmap

1. **Phase 1 — Policy & Security Foundation (Zero DB Migration)**
   - Add `MERCHANT_PROVIDER_GOVERNANCE` helper in `src/lib/admin/merchantPaymentGovernance.js` (read/write, secret-free).
   - Register `MERCHANT_INTEGRATED_PAYMENTS`, `DYNAMIC_UPI_QR`, `CARD_TERMINAL_INTEGRATION` in `DEFAULT_FEATURE_CATALOG` (`src/lib/admin/saasConfigService.js`).
   - Enforce the 6-gate evaluator on **new** intent creation in `createPosPaymentIntent()` while allowing in-flight verification & webhooks to continue.
   - Wrap `src/app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js` with `withApiTelemetry()` and log invalid signatures/replays via `recordPlatformSecurityEvent()`.
2. **Phase 2 — Super Admin APIs**
   - Add `/api/v1/admin/merchant-payments/{overview,providers,businesses,businesses/[businessId],businesses/[businessId]/governance,branches,health}`.
3. **Phase 3 — Super Admin UI**
   - Add `/admin/merchant-payments` page, `ProtectedShell.jsx` nav link, and modular client tabs reusing `AdminSharedUi.jsx`.
4. **Phase 4 — Scale-Out Schema Migration (Optional, Requires Approval)**
   - Promote `pos_payment_intents` and `merchant_webhook_events` to normalized PostgreSQL tables in `dataconnect/schema/schema.gql`.

---

## 12. Testing Requirements (For Future Implementation)

- **Authorization:** Verify non-Super-Admin roles receive `403` on all `/api/v1/admin/merchant-payments/*` endpoints.
- **Secret Isolation:** Assert responses never contain `keySecret`, `webhookSecret`, or `enc:v1:` ciphertext.
- **6-Gate Enforcement:** Test every gate independently (provider disabled globally, plan unentitled, business Manual Mode, invalid config, business suspended, invalid branch override).
- **Payment Continuity:** Suspend a business integration and confirm (a) new dynamic QR is blocked, (b) Cash & Static UPI QR still work, (c) previously initiated QR still verifies via webhook/polling, (d) encrypted credentials remain intact upon reactivation.
- **Telemetry & Security Events:** Send tampered webhook signature and stale timestamp; verify `401` response and persisted `platform_security_events` entry.
- **Regression:** Verify `/admin/gateways` (SaaS billing), `/dashboard/pos`, and existing unit tests remain unaffected.

---

## 13. Files Inspected & Supporting Evidence

- `dataconnect/dataconnect.yaml` (`schemaValidation: "STRICT"`)
- `dataconnect/schema/schema.gql` (`platform_configs`, `platform_audit_logs`, `platform_api_metrics`, `platform_error_logs`, `platform_security_events`, `subscription_plans`)
- `src/app/admin/gateways/page.jsx` & `src/app/api/v1/admin/gateways/route.js` (SaaS billing gateway only)
- `src/app/api/v1/admin/audit-logs/route.js` (enhanced audit log filtering & CSV export)
- `src/lib/admin/saasConfigService.js` (`DEFAULT_FEATURE_CATALOG`, `isPlatformFeatureEnabledForBusiness`)
- `src/lib/admin/platformConfigStore.js` (`getPlatformConfigRecord`, `upsertPlatformConfigRecord`, `withApiTelemetry`, `recordPlatformSecurityEvent`, `recordPlatformErrorLog`)
- `src/lib/admin/monitoringService.js` (`getSystemHealthMonitor`, `listEnhancedAuditLogs`, `formatAuditLogsCsv`)
- `src/lib/admin/financialService.js` (SaaS `subscriptionPayments`, `billingInvoices`, `subscriptionRefunds`)
- `src/lib/admin/service.js` (`BUSINESS_STATUSES`, `SUBSCRIPTION_STATUSES`, `assertSuperAdminSession`, `recordPlatformAudit`)
- `src/components/auth/ProtectedShell.jsx` (Super Admin navigation map & icons)
- `src/lib/payments/index.js` (domain separation policy)
- `src/lib/payments/webhookStore.js` (`claimWebhookEvent`, `RZP_WH:{sha256}`)
- `src/lib/payments/merchant/constants.js`
- `src/lib/payments/merchant/providers.js`
- `src/lib/payments/merchant/configStore.js`
- `src/lib/payments/merchant/intentService.js`
- `src/lib/payments/merchant/reconciliationService.js`
- `src/app/api/v1/pos/payments/webhooks/[provider]/[businessId]/route.js`
- `BUSINESS-PAYMENT-CONFIGURATION.md`
