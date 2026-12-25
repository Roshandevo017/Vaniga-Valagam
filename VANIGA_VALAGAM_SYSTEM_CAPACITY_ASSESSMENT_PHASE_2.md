# VANIGA VALAGAM — FRESH SYSTEM CAPACITY ASSESSMENT (PHASE 2)

**Assessment Date:** 25 December 2026  
**Repository Baseline:** `a984bc8` (plus 84 uncommitted working-tree entries observed via `git status --short`)  
**Assessment Mode:** Strictly Read-Only Codebase, Schema, and Authorized Cloud Control-Plane Audit  
**Historical Reference:** `Testinng/VANIGA_VALAGAM_SYSTEM_CAPACITY_ASSESSMENT.md` (Phase 1, 24 December 2026)

> [!IMPORTANT]
> **Evidence & Labeling Policy:** Every finding in this report is explicitly labeled as **VERIFIED** (directly observed in source code, schema, lockfile, or authorized CLI output), **ESTIMATED** (mathematically derived from explicit demand-model assumptions), **UNKNOWN** (inaccessible or unconfigured infrastructure/runtime telemetry), or **NOT TESTED** (no load tests, writes, or production traffic were executed).

---

## 1. Executive Summary

| Dimension | Phase 2 Finding | Status |
|---|---|---|
| **Verified Concurrent-User Capacity** | **0 users (None)** — No authorized load tests or production telemetry exist. | **NOT TESTED** |
| **Estimated Initial Staging Target** | **100 concurrent active users** (light, staggered small-business usage) is a plausible initial staging target, **conditional** on resolving single-worker state and hot-SKU contention. | **ESTIMATED** |
| **500 Concurrent Users** | Conditional only for small, distributed tenants; high risk of lock contention, report memory spikes, and cache churn. | **ESTIMATED** |
| **1,000+ Concurrent Users** | **Unsupported** by current architecture due to unbounded full-table GraphQL queries, in-memory JS filtering/pagination, process-local locks/rate-limits/storage, and unverified DB pool/runtime limits. | **ESTIMATED** |
| **5,000 – 50,000 Concurrent Users** | **Unsupported / High Risk** — Requires DB-level pagination & filtering, atomic `@transaction` inventory mutations, distributed Redis/rate-limiting, shared object storage, and verified Cloud SQL + compute autoscaling. | **ESTIMATED** |
| **Cloud Infrastructure Readiness** | Firebase project `vaiga-valagam` is **not on the Blaze plan** (`firebase apphosting:backends:list` failed requiring Blaze). Cloud SQL tier/pool/metrics and compute runtime host remain **UNKNOWN**. | **VERIFIED / UNKNOWN** |
| **Load-Testing Readiness** | **NOT READY** — No isolated staging Firebase project, Data Connect service, or Cloud SQL instance is provisioned; `.env.local` points to cloud service `vanigavalagam` (`NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false` or cloud-connected). | **VERIFIED** |

---

## 2. Current Architecture

### 2.1 Application & Runtime Stack (**VERIFIED**)
- **Framework:** Next.js `^15.3.0` (`package.json`), React `^19.1.0`, App Router (`src/app/`), Tailwind CSS v4.
- **Firebase SDKs:** `firebase` `^12.19.0` (client), `firebase-admin` `^14.5.1` (server), `@dataconnect/generated` (`file:src/dataconnect-generated`).
- **AI SDK:** `@google/genai` `^3.12.0` (`src/lib/ai/geminiClient.js`).
- **Middleware (`src/middleware.js:1-118`):**
  - Runs on all non-static routes (`matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]`).
  - Verifies `vv_session` HMAC-SHA256 cookie at the Edge (`verifySessionTokenEdge`) for `/admin` and `/dashboard`, enforcing RBAC (`canAccessPath`) and redirecting authenticated users away from auth pages.
  - Rewrites custom/subdomain storefront hosts (`resolveStorefrontHost`) to `/shop/[businessSlug]` or `/storefront-host`.
  - Does **not** verify `vv_customer_session` or `/api/*` routes (API routes enforce their own auth).
- **Data Access Layer (`src/lib/firebase/dataconnectAdmin.js:1-23`):**
  - Reuses singleton `getFirebaseAdminApp()` (`src/lib/firebase/admin.js:4-22`).
  - Executes parameterized GraphQL against Firebase Data Connect Admin (`executeAdminGraphql`), which translates GraphQL to Cloud SQL PostgreSQL (`vanigavalagam-fdc` / `fdcdb`).
  - **No explicit timeout, retry policy, circuit breaker, or application-level concurrency cap** exists in `executeAdminGraphql`.
- **Caching (`VERIFIED`):**
  - **Per-request React `cache()`:** `getRequestScopedAuthContext` & `getRequestScopedCustomerContext` (`src/lib/auth/session.js:211-233`), `getPublicShopBySlug` (`src/lib/shop/public-service.js:62`). Deduplicates within a single RSC render only; **not** shared across API route calls.
  - **Process-local `globalThis` caches:**
    - Auth context cache: `500` entries max, `30s` TTL (`src/lib/auth/store.js:11-57`).
    - AI intelligence cache: `60s` TTL (`src/lib/ai/intelligence.js:9-12`).
    - Nominatim geocode cache: `1,000` entries max, `24h` TTL + FIFO queue (`src/lib/shop/geocode.js`).
    - Email dedupe map: `1,000` entries max, `10m` TTL (`src/lib/email/service.js:26-34`).
  - **No shared/distributed cache (e.g., Redis/Memcached)** exists anywhere in the codebase.
- **Background Jobs & Storage (`VERIFIED`):**
  - **Cron:** `/api/v1/cron/subscription-reminders` + `scripts/run-subscription-scheduler.{mjs,ps1}`.
  - **File Storage:** Local filesystem `.storage/support-attachments/<businessId>/<uuid>.<ext>` (`src/lib/support/attachmentStorage.js:41-43`) used for both support attachments and storefront banners (`src/app/api/v1/shop/banners/upload/route.js`).

### 2.2 Architectural Changes vs. Historical Phase 1 Report (**VERIFIED**)
- Repository HEAD remains `a984bc8` (same commit as Phase 1), with 84 uncommitted working-tree entries (`git status --short`).
- API route count increased slightly from **216** (Phase 1) to **220** `route.*` files under `src/app/api/` (verified in this audit).
- Core architecture (Next.js App Router -> `executeAdminGraphql` -> Firebase Data Connect -> Cloud SQL PostgreSQL) is unchanged.

---

## 3. Repository Inventory

| Category | Count | Location / Notes | Status |
|---|---:|---|---|
| **Total `src/` files** | 767 | `src/app/`, `src/components/`, `src/lib/`, `src/data/`, `src/dataconnect-generated/` | **VERIFIED** |
| **API Route Handlers** | 220 | `src/app/api/v1/**/route.js` | **VERIFIED** |
| **Data Connect Schema Files** | 2 | `dataconnect/schema/schema.gql` (1,385 lines), `storefront.gql` (47 lines) | **VERIFIED** |
| **Database Tables (`@table`)** | 66 | Across `schema.gql` and `storefront.gql` | **VERIFIED** |
| **Database Indexes (`@index`)** | 97 | Across `schema.gql` and `storefront.gql` | **VERIFIED** |
| **Unique Constraints (`@unique`)** | 46 | Across `schema.gql` and `storefront.gql` | **VERIFIED** |
| **Foreign Keys (`@ref`)** | 133 | Across `schema.gql` and `storefront.gql` | **VERIFIED** |
| **Business Service Modules** | 20+ | Under `src/lib/` (`pos`, `purchase`, `inventory`, `product`, `dashboard`, `reports`, `accounting`, `gst`, `crm`, `hr`, `employee`, `khata`, `b2b`, `expense`, `loyalty`, `branch`, `business`, `notifications`, `ai`, `messaging`, `shop`, `support`) | **VERIFIED** |
| **Super Admin Service Modules** | 11 | Under `src/lib/admin/` (`service`, `billing`, `engagementService`, `financialService`, `intelligenceService`, `monitoringService`, `platformConfigStore`, `platformManagement`, `saasConfigService`, `support`, `pdf`) | **VERIFIED** |

---

## 4. Complete Module Assessment

### 4.1 Business Owner Modules (**VERIFIED**)

| Module / Submodule | File Path | GraphQL Ops / Action | Read/Write & Query Pattern | Concurrency & Performance Risks |
|---|---|---|---|---|
| **POS Billing & Returns** | `src/lib/pos/service.js` | Bootstrap: 3 (`Q_POS_BOOTSTRAP` 7 tables + offers + loyalty)<br>Sale (`N` lines): `5 + 3N` ops<br>Return (`N` lines): `4 + 2N` ops | Unbounded `saleOrders`, `products`, `inventoryItems`, `customers` by `businessId`. In-memory branch/search/status filtering & sort; no pagination. | **CRITICAL:** Process-local `withPosLock` (`:16-39`) fails across workers; `Q_FIND_SALE_BY_KEY` (`:1110-1113`) runs *outside* lock; no DB `@transaction` across order, items, stock deduction, loyalty, and khata. Sequential `for` loops for inventory lookup & stock updates. |
| **Purchases & Receiving** | `src/lib/purchase/service.js` | List: 1 (4 unbounded tables)<br>Create (`N` lines): `3 + N` + ITC + notif<br>Receive (`N` lines): `5 + 2N` | Unbounded `purchaseOrders`, `branches`, `suppliers`, `products` by `businessId`. In-memory filter/sort; no pagination. | **CRITICAL:** `withPurchaseLock` (`:15-38`) keyed by `po:${purchaseId}`, not SKU/branch, and separate from `__vvPosLocks`/`__vvInventoryLocks`. `M_INSERT_RECEIPT` commits before inventory loop without `@transaction`. |
| **Inventory & Transfers** | `src/lib/inventory/service.js` | Overview: 1 (3 unbounded tables)<br>Movements: 1 (unbounded `stockMovements`)<br>Transfer: 3–5 ops | In-memory filtering & `.slice()` pagination over **entire** `stockMovements` history (`:998-1029`). | **HIGH:** `processStockTransferAction` (`:923-946`) checks status *outside* `withInventoryLock`; `applyTransferCompletion` (`:743-858`) runs 3 separate mutations without `@transaction`. |
| **Products & Categories** | `src/lib/product/service.js` | List: 1 (3 unbounded tables) | Fetches all `products`, `productCategories`, `branches` by `businessId`, filters/sorts/slices in JS (`:763-837`). | **MEDIUM:** `findDuplicateProduct` (`:736-761`) check-then-insert race on SKU/barcode without lock. |
| **Dashboard & Reports** | `src/lib/dashboard/service.js`<br>`src/lib/reports/service.js` | 1 mega-query (`Q_ALL_REPORT_DATA`, `:10-149`) | Fetches **13 root collections** (`onlineShops` + 12 unbounded tables including `saleOrders`, `saleItems`, `salePayments`, `stockMovements`) by `businessId`. | **CRITICAL:** Zero DB-level date/branch/category filtering. Every dashboard load transfers & aggregates the entire historical dataset in Node.js heap. |
| **Accounting & Journals** | `src/lib/accounting/service.js` | Dashboard: 5+ ops (`GetAccountingSourceData` + journals `limit: 500` + 3 config reads) | Unbounded `saleOrders`, `purchaseOrders`, `expenses`, `suppliers`, `branches`. Journals capped at `500` (`:176-204`). | **HIGH:** Unlocked RMW on JSON blobs (`platformConfigStore`) for COA/periods/bank accounts; `reverseJournalEntry` (`:307-330`) breaks if >500 journals exist; no lock on `approveJournalEntry`. |
| **GST Compliance** | `src/lib/gst/gst-compliance-service.js` | Reports: 1 mega-query (7 unbounded tables) | Unbounded `saleOrders`, `saleItems`, `purchaseOrders`, `gstItcEntries`, `gstNotes`, `gstRegistrations`, `branches`. In-memory aggregation. | **HIGH:** `issueGstNote` (`:318-371`) uses `existing.length + 1` for `noteNumber` (duplicate race under concurrent returns); `queueComplianceSubmission` (`:595-641`) has check-then-insert race. |
| **CRM & Online History** | `src/lib/crm/service.js`<br>`src/lib/crm/online-history.js` | List: 1–2 GraphQL + batched `getAdminAuth().getUsers()` | Unbounded `customers` & `branches` (+ unbounded `ONLINE_SHOP` `saleOrders` if `onlineOnly`). JS filter/sort/slice. | **MEDIUM:** Unlocked `findDuplicateCustomer` + create race; `getCustomerPurchaseHistory` fetches all customer `saleOrders` unbounded. |
| **HR & Employees** | `src/lib/hr/service.js`<br>`src/lib/employee/service.js` | HR Dashboard: 5+ ops<br>Employee List: 2 ops | **Cross-tenant bug:** `listAuditByType` (`hr/service.js:68-88`) queries `platformAuditLogs(limit: 500)` **without `businessId`** in `where`, then filters in JS (other tenants' logs truncate data). | **HIGH:** Unlocked JSON RMW (`saveShift`, `saveSalaryStructure`), `generatePayroll` duplicate race, `updateEmployeeByMembershipId` (`:819-821`) deletes roles in sequential loop without `@transaction`. |
| **Khata (Credit Ledger)** | `src/lib/khata/service.js` | Overview: 3 ops<br>Reminders: `1 + N` sequential | **Cross-tenant scan:** `listAllBusinessKhataEntries` (`:231-277`) queries `platformAuditLogs(limit: 2000)` globally without `businessId`; `getKhataOverview` (`:1005-1097`) scans all `KHATA_ACCOUNT` `platformConfigs` globally. | **HIGH:** Global `limit: 2000` truncates tenant entries; `getCustomerKhataEntries` capped at `1000` (`ASC`), causing wrong FIFO balances for >1,000 entries; process-local `__vvKhataLocks`. |
| **B2B / Wholesale** | `src/lib/b2b/service.js` | Overview: 4+ ops<br>Order (`N` lines): `2 + N` sequential | Global `platformConfigs(category: "B2B_DEALER")` scan (`:127-135`), unbounded `products`/`customers`/`branches`. | **HIGH:** **Zero locks** in `b2b/service.js`; `ReserveB2bStock` / `ReleaseB2bStock` perform unlocked RMW on `inventoryItem.reservedQuantity`, racing with POS and online checkout. |
| **Expenses** | `src/lib/expense/service.js` | List: 1 (3 unbounded tables) | Unbounded `expenses`, `expenseCategories`, `branches` by `businessId`; in-memory filter/sort/aggregation; no pagination. | **MEDIUM:** No lock/CAS on `APPROVE`/`REJECT` status transitions (`:644-697`). |
| **Loyalty & Offers** | `src/lib/loyalty/service.js` | List: 1 (3 unbounded tables)<br>Sale: 1–2 sequential mutations | Unbounded `promotionalOffers`, `loyaltyTransactions`, `customers` by `businessId`. | **HIGH:** `applySaleLoyaltyTransactions` (`:689-720`) uses stale `customer.loyaltyPoints` snapshot read before `posLocks` (lost updates under concurrent sales). |
| **Branches & Business** | `src/lib/branch/service.js`<br>`src/lib/business/service.js` | List: 3 parallel ops<br>Detail: 3 parallel ops | Unbounded `branches` by `businessId` (typically small per tenant); in-memory filter/sort. | **LOW:** Low row volume per tenant, though lacks DB pagination. |
| **Notifications** | `src/lib/notifications/service.js` | List: 1 unbounded<br>Emit (`R` recipients): `1 + R` sequential | Unbounded `notifications` & `businessMemberships` reads; `markAllNotificationsRead` fires `Promise.all` of `N` individual mutations (`:435-443`). | **MEDIUM:** Sequential `M_INSERT_NOTIFICATION` loop on emit; process-local `__vvNotifEventDedup`. |
| **AI Assistant & Insights** | `src/lib/ai/assistant.js`<br>`src/lib/ai/intelligence.js` | Insights: 1 mega-query (`GetAiSourceData`, 8 tables) | Unbounded `products`, `inventoryItems`, `saleOrders`, `saleItems`, `purchaseOrders`, `purchaseItems` (`:55-82`), cached 60s in-process. | **HIGH:** Cache miss triggers heavy 8-table scan + Gemini API latency; process-local rate limit (`assistant.js:206-219`). |

### 4.2 Super Admin Modules (**VERIFIED**)
- **Platform Overview, Businesses, Users, Activity (`src/lib/admin/service.js`):**
  - `Q_PLATFORM_ALL` (`:31-195`) runs **unbounded full-table scans across 11 tables** (`businesses`, `branches`, `userProfiles`, `businessMemberships`, `userRoles`, `customers`, `businessSubscriptions`, `subscriptionPayments`, `subscriptionPlans`, `roleModulePermissions`, `platformAuditLogs`) on `listPlatformUsers` (`:1930-2127`) and `listPlatformActivity` (`:2528-2583`), returning both paginated slice and `allMatching` (2× payload).
  - `listPlatformBusinesses` (`:1026-1196`) caps queries at `ADMIN_LIST_LIMIT = 5000` (`:593`), causing silent truncation above 5,000 rows.
- **Billing & Financials (`src/lib/admin/billing.js`, `financialService.js`):**
  - `Q_BILLING_DATA` (`billing.js:214-246`) and `Q_FINANCIAL_BASE` (`financialService.js:19-83`) fetch unbounded `subscriptionPayments`, `businessSubscriptions`, `billingInvoices`, `subscriptionRefunds`.
- **Intelligence & Platform Management (`intelligenceService.js`, `platformManagement.js`, `saasConfigService.js`):**
  - `Q_INTEL_BASE` (`intelligenceService.js:4-18`) scans 10 tables unboundedly on every analytics call.
  - `Q_PLATFORM_MANAGEMENT_BASE` (`platformManagement.js:14-120`) scans 14 tables unboundedly for verifications, branches, tenants, onboarding, and health.
- **Monitoring, Support, Engagement (`monitoringService.js`, `support.js`, `engagementService.js`):**
  - `monitoringService.js` bounds most queries (`30–500`), but `getSystemHealthMonitor` (`:18-126`) calls `getAdminAuth().listUsers(1)` on every check.
  - `support.js` (`Q_ADMIN_TICKETS:156-176`, `Q_ACTIVE_BUSINESS_ANNOUNCEMENTS:1217-1250`) scans all tickets and announcements unboundedly; locks/idempotency are process-local (`:60-106`).
  - `engagementService.js` (`:10-40`) scans all `customers`, `businesses`, `branches` unboundedly.

### 4.3 Customer & Public Storefront Workflows (**VERIFIED**)
- **Storefront Bootstrap (`src/lib/shop/public-service.js:62-627`):**
  - `getPublicShopBySlug` makes `5+` GraphQL calls (`PublicShopBySlug`, subscription entitlement, `PublicShopProducts` limit 500, `PublicShopInventory` limit 1000 + `branches` limit 500, `PublicShopCategories`).
  - **Hidden Write/Latency in GET:** `resolveMissingBranchCoordinates` (`:319`, `branch-coordinates.js:201-245`) runs a sequential loop of up to 25 branches against Nominatim (`1.1s` throttle each, `15s` deadline) and executes `onlineShop_update` inside a public GET.
  - **Sitemap N+1 (`:650-747`):** Queries up to 500 `onlineShops`, then loops sequentially (`1 + 2N` GraphQL calls).
- **Online Checkout (`src/lib/shop/public-service.js:766-1016`, `src/lib/shop/checkout-commit.js:4-94`):**
  - `8–11` GraphQL calls total. `CheckoutInventorySnapshot` fetches **all** `inventoryItems` for the branch (unfiltered by cart product IDs).
  - Uses `@transaction` + optimistic concurrency control (`inventoryItem_updateMany` with `reservedQuantity: { eq: $before }`, `quantityOnHand: { eq: $stock }` and `@check(expr: "this == 1")`). Safe against overselling, **but** high contention on popular SKUs causes `409` retries.
  - Customer creation (`FindCustomerByPhone` + `CreateOnlineCustomer` at `public-service.js:977-1010`) is non-atomic (duplicate customer race).
- **Customer Reservations Polling (`src/components/shop/CustomerAccountPages.jsx:13,58-159`):**
  - Polls `GET /api/v1/public/shop/[slug]/reservations` every `15s` when `hasActiveReservations` is true and tab is visible. Each poll triggers `releaseExpiredReservations` + 3 policy queries + business-wide `listReservations` filtered in JS.
- **Confirmed Bug in Enquiries (`src/app/api/v1/public/shop/[businessSlug]/enquiries/route.js:12-15`):**
  - Checks `if (!shop?.businessId)` on `getPublicShopBySlug()` (which returns `{ ok, status, data: { shop, products } }`), so `shop?.businessId` is always `undefined` and the endpoint **always returns 404**.

---

## 5. API Capacity Analysis

### 5.1 Route Inventory Summary (**VERIFIED**)
Total API routes under `src/app/api/v1/`: **220**

| Domain | Route Count | Auth Mechanism | Rate Limiting |
|---|---:|---|---|
| Business Modules | 101 | `getServerSession()` / RBAC / branch scope | Only select routes (e.g., banner upload/shop) |
| Super Admin (`admin/*`) | 72 | `assertSuperAdminSession()` (10 routes use inline `role !== SUPER_ADMIN`, missing impersonation/permission checks) | None |
| Public Storefront (`public/*`) | 22 | 11 customer-auth (`getCustomerServerSession()`), 9 public, 2 mixed (`b2b`, `engagement`, `reservations` GET public / POST auth) | Only 3 routes (`checkout` 10/min, `cart-quote` 60/min, `coupon/validate` 30/min, `enquiries` 10/10min) |
| Auth (`auth/*`) | 8 | Session or public (`login`, `register`, `forgot-password`, `reset-password`) | `login` (5/15m), `register`/`forgot`/`reset` (5/15m) |
| Customer Auth (`customer-auth/*`) | 6 | `getCustomerServerSession()` or public | `login`, `register` (8/15m) |
| Support (`support/*`) | 4 | `getServerSession()` + tenant isolation | None |
| Cron / Webhooks / Health | 4 | `CRON_SECRET` / Razorpay HMAC / public | None |
| AI (`ai/*`) | 3 | Session-gated | In-memory `checkRateLimit` |

### 5.2 API Risk Classification (**VERIFIED**)

| Severity | Route / Pattern | Technical Cause |
|---|---|---|
| **CRITICAL** | `GET /api/v1/dashboard`, `GET /api/v1/reports` | Fetches 13 unbounded collections (`Q_ALL_REPORT_DATA`) and aggregates in Node.js heap on every call. |
| **CRITICAL** | `POST /api/v1/pos/sales`, `POST /api/v1/pos/sales/[id]/return` | `5 + 3N` sequential GraphQL calls, no DB `@transaction`, process-local lock, `idempotencyKey` checked outside lock. |
| **CRITICAL** | `POST /api/v1/purchases/[id]/receive` | Sequential `2N` inventory mutations without `@transaction`; lock keyed by `poId` instead of SKU, racing with POS. |
| **CRITICAL** | `GET /api/v1/admin/users`, `businesses`, `activity`, `intelligence`, `billing`, `financial-reports` | Full-table scans across 10–14 platform tables (`Q_PLATFORM_ALL`, `Q_INTEL_BASE`, `Q_PLATFORM_MANAGEMENT_BASE`) with JS pagination. |
| **CRITICAL** | `POST /api/v1/public/shop/[slug]/checkout` | Fetches entire branch `inventoryItems`, `8–11` GraphQL calls, OCC `409` contention on hot SKUs, duplicate customer race. |
| **HIGH** | `GET /api/v1/public/shop/[slug]` | `5+` GraphQL calls, `500`/`1000` silent catalog truncation, synchronous Nominatim geocoding + DB write on GET. |
| **HIGH** | `GET /api/v1/accounting`, `GET /api/v1/gst/reports` | Unbounded financial/order table scans + in-memory aggregation; unlocked RMW on JSON configs. |
| **HIGH** | `GET /api/v1/khata`, `GET /api/v1/hr` | Cross-tenant `platformAuditLogs` / `platformConfigs` scans (`limit: 2000` / `500`) filtered in JS (tenant truncation risk). |
| **HIGH** | `POST /api/v1/cron/subscription-reminders` | Unbounded scan of subscriptions + all `SUBSCRIPTION_REMINDER` audit logs; sequential Firebase + Mailtrap + DB loop. |
| **HIGH** | `POST /api/v1/support/attachments`, `POST /api/v1/shop/banners/upload` | Full 2 MiB `arrayBuffer()` heap buffering; local `.storage/` disk (breaks on multi-instance/serverless). |
| **HIGH** | `POST /api/v1/public/shop/[slug]/enquiries` | **Confirmed Bug:** Always returns 404 due to `shop?.businessId` check on wrapper object (`enquiries/route.js:12-15`). |
| **MEDIUM** | `GET /api/v1/products`, `inventory`, `customers`, `expenses`, `employees` | Unbounded per-business reads + JS `.slice()` pagination; tolerable for small tenants, degrades linearly with tenant history. |
| **MEDIUM** | `POST /api/v1/webhooks/razorpay`, `POST /api/v1/webhooks/whatsapp` | Razorpay stores dedup keys in single `PlatformConfig` JSON row (max 500, non-atomic RMW); WhatsApp scans 250 audit logs per status item. |
| **LOW** | `GET /api/v1/auth/session`, `GET /api/v1/customer-auth/session` | Customer session is stateless HMAC; Business session uses 30s in-memory cache (`500` entries). |

---

## 6. Database & Data Connect Assessment

- **Schema Inventory (`VERIFIED`):** `66 @table`, `97 @index`, `46 @unique`, `133 @ref` across `dataconnect/schema/schema.gql` and `storefront.gql`.
- **Schema Validation Mismatch (`VERIFIED`):** Local `dataconnect/dataconnect.yaml:10-11` specifies `schemaValidation: "COMPATIBLE"`, whereas Phase 1 verified live Data Connect validation is `STRICT`. Reconcile before any schema deployment.
- **Missing Composite Indexes (`VERIFIED`):** `SaleOrder` (`schema.gql:486-495`) has `@index` on `(businessId, branchId)`, `(businessId, status)`, `(businessId, customerId)`, `(businessId, transactionType)`, but **no `(businessId, soldAt)` or `(businessId, branchId, soldAt)` index**. Date-range queries cannot use index-only range scans without adding composite time indexes.
- **Transaction & Atomicity Matrix (`VERIFIED`):**

| Workflow | Transaction (`@transaction`) | Optimistic Check (`@check`) | Locking | Atomicity Verdict |
|---|---|---|---|---|
| **Online Checkout** (`checkout-commit.js`) | Yes (`CommitOnlineCheckout`) | Yes (`this == 1` on `reservedQuantity` & `quantityOnHand`) | None (OCC) | **Atomic** (retries/409 under contention) |
| **Storefront Settings/Domains** (`management.js`) | Yes (`platformAuditLog_insert`) | Yes (`updatedAt` OCC) | None (OCC) | **Atomic** |
| **POS Sale** (`pos/service.js`) | **No** (sequential `5+3N` calls) | **No** | Process-local `Map` | **Non-Atomic / Race-Prone** |
| **POS Return** (`pos/service.js`) | **No** | **No** | Process-local `Map` | **Non-Atomic / Partial Commit Risk** |
| **Purchase Receiving** (`purchase/service.js`) | **No** | **No** | Process-local `Map` (by `poId`) | **Non-Atomic / Lost-Update Risk** |
| **Stock Transfer** (`inventory/service.js`) | **No** (3 separate mutations) | **No** | Process-local `Map` (checked outside) | **Non-Atomic / Race-Prone** |
| **B2B Reservation** (`b2b/service.js`) | **No** | **No** | **None** | **Non-Atomic / Lost-Update Risk** |

- **Connection Management (`UNKNOWN`):** Application uses `firebase-admin/data-connect` (`executeAdminGraphql`), so PostgreSQL connection pooling is managed inside the Firebase Data Connect service. Cloud SQL `max_connections`, active/idle backend counts, pool wait times, and deadlock metrics are **UNKNOWN** due to Cloud SQL Admin / Monitoring access limitations.

---

## 7. Infrastructure & Cloud Audit

Read-only inspection was performed using `firebase` CLI (`C:\Users\ELCOT\AppData\Roaming\npm\firebase.ps1`). `gcloud` CLI is not installed in this environment.

| Resource | Check Performed | Result / Status | What Remains Unknown |
|---|---|---|---|
| **Firebase Project** | `firebase projects:list --json` | **VERIFIED:** `vaiga-valagam` (Project #`876448425690`, Display Name: `Vaniga Valagam`, State: `ACTIVE`). | Billing account & IAM policies. |
| **Data Connect** | `firebase dataconnect:services:list --project vaiga-valagam --json` | **VERIFIED:** Service `vanigavalagam`, region `us-east4`, Cloud SQL instance `vanigavalagam-fdc`, DB `fdcdb`, connector `example`, last schema update `2026-12-21T10:05:02Z`. | Data Connect internal connection pool size, throughput limits, latency SLA. |
| **Firebase Hosting** | `firebase hosting:sites:list --project vaiga-valagam --json` | **VERIFIED:** Site `vaiga-valagam` (`https://vaiga-valagam.web.app`). | Live release status / CDN hit ratio. |
| **Firebase App Hosting** | `firebase apphosting:backends:list --project vaiga-valagam --json` | **VERIFIED ERROR:** Requires Blaze (pay-as-you-go) plan (`firebaseapphosting.googleapis.com` cannot be enabled). | Where Next.js SSR/API is actually hosted in production (if deployed). |
| **Cloud Functions** | `firebase functions:list --project vaiga-valagam --json` | **VERIFIED ERROR:** `Failed to list functions for vaiga-valagam`. | Whether any functions exist. |
| **Cloud SQL / Monitoring / Cloud Run** | `gcloud` unavailable; no direct GCP console/API access | **UNKNOWN:** Not accessible in this environment. | vCPU, RAM, disk IOPS, `max_connections`, HA/replicas, autoscaling, CPU/memory/timeout limits, active sessions. |

---

## 8. Authentication & Session Capacity

### 8.1 Session & Login Architecture (**VERIFIED**)
- **Cookies:** Separate HTTP-only HMAC-SHA256 cookies: `vv_session` (business/admin) and `vv_customer_session` (customer), 8-hour TTL (`AUTH_CONFIG.sessionTtlSeconds = 28800`, `src/lib/auth/config.js:4`).
- **Client Refresh (`AuthProvider.jsx:15,175-199`):** Authenticated tabs poll `GET /api/v1/auth/session` every `300s` (5 min) when visible, and immediately upon returning to a hidden tab if `>= 300s` elapsed.
- **Business Session Resolution (`src/lib/auth/store.js:285-445`):**
  - Process-local `authContextCache` (`500` entries max, `30s` TTL, shared across `authUid:bizId`, `imp:authUid:bizId`, and `fb_verify:authUid` keys).
  - Cache miss executes: `findUserProfileByAuthUid` (1 GQL) + `getFirebaseEmailVerificationStatus` (1 Firebase Admin `getUser` call) + `Q_MEMBERSHIPS_BY_USER` (1 GQL) + `Q_ROLES_BY_MEMBERSHIP` (1 GQL) + `Q_BRANCHES_BY_BUSINESS` (1 GQL) + `Q_ROLE_MODULE_PERMS` (1 GQL) = **5 GraphQL + 1 Firebase Admin call**.
- **Customer Session (`src/lib/auth/session.js:322-385`):** `1` GraphQL (`findUserProfileByAuthUid`) + `1` Firebase Admin `getUser` (cached `30s` in `authContextCache`).
- **Login Rate Limit:** `5` failed attempts / `15` min per `ip:identifier` in process-local `Map` (`store.js:465-498`).

### 8.2 Estimated Simultaneous Login Burst Load (**ESTIMATED**)
Assuming a login wave arrives uniformly over a **60-second window** (each business login = 1 Firebase REST password sign-in + 2 Firebase Admin calls `verifyIdToken` & `getUser` + 5–6 Data Connect GraphQL calls + 1 `lastLoginAt` write):

| Simultaneous Logins (over 60s) | Login HTTP req/s | Firebase Auth Ops/s | Data Connect GQL Ops/s | Bottleneck Risk |
|---:|---:|---:|---:|---|
| **100** | 1.7 req/s | ~5.0 ops/s | ~10–12 ops/s | **Low** (cold cache miss burst manageable if DB pool >= 10). |
| **500** | 8.3 req/s | ~25.0 ops/s | ~50–58 ops/s | **Medium** (cache eviction at 500 entries causes immediate thrashing if >250 users share `fb_verify` + context keys). |
| **1,000** | 16.7 req/s | ~50.0 ops/s | ~100–117 ops/s | **High** (`500`-entry `authContextCache` thrashes; Firebase Admin `getUser` latency + 6 GQL/login saturates single worker). |
| **5,000** | 83.3 req/s | ~250.0 ops/s | ~500–583 ops/s | **Critical** (Exceeds unverified Firebase Auth/Data Connect burst quotas and single-process memory/event-loop capacity). |

---

## 9. Multi-Tenant Scalability

- **Tenant Isolation (`VERIFIED`):**
  - **Enforced:** Most business queries filter by `businessId` from the verified server session.
  - **Broken/Weak Isolation:**
    1. `hr/service.js:68-88` (`listAuditByType`): Queries `platformAuditLogs(limit: 500)` **without `businessId`**, filtering in JS. High-activity tenants push other tenants' HR records out of the 500-row window.
    2. `khata/service.js:231-277` (`listAllBusinessKhataEntries`): Queries `platformAuditLogs(limit: 2000)` globally, filtering in JS.
    3. `khata/service.js:1005-1097` & `b2b/service.js:127-135`: Query `platformConfigs` globally by category without `businessId`.
    4. `messaging/engine.js:438-497` (`listDeliveryLogs`): Scans `platformAuditLogs(limit: 500)` globally.

- **Scenario Evaluation (**ESTIMATED**):**

| Scenario | Distribution | Contention & Resource Impact |
|---|---|---|
| **A: 100 biz × 5 users (500 total)** | Distributed small tenants | Low per-SKU lock contention; `authContextCache` (500 entries) will **thrash** (`500` users × 2 keys = `1,000` keys > `500` max). |
| **B: 10 biz × 50 users (500 total)** | Medium tenants | Larger `saleOrders`/`products` per tenant; `Q_ALL_REPORT_DATA` payloads grow ~10× vs Scenario A. |
| **C: 5 biz × 200 users (1,000 total)** | Heavy tenants | High dashboard/report heap allocation; 5× more concurrent POS/inventory calls per tenant; `Q_PLATFORM_ALL` & `saleOrders` scans slow down. |
| **D: 1 large biz × 1,000 users** | Single whale tenant | **Worst-case scenario:** All 1,000 users hit the same `businessId` rows. Massive POS/checkout OCC `409` retries on popular SKUs, `Q_ALL_REPORT_DATA` OOM/timeout risk, and `500`/`1000` product/inventory truncation. |
| **E: Mixed concurrent POS + Inventory + Reporting** | Cross-workflow contention | Heavy `Q_ALL_REPORT_DATA` (13 tables) & `GetAiSourceData` (8 tables) full-table scans compete for Cloud SQL I/O and Data Connect connections with latency-sensitive POS (`5+3N` calls) and online checkout (`@transaction`), causing cascading timeouts and OCC retries. |

---

## 10. Concurrent-User Capacity Estimates

**Demand Model Assumptions (**ESTIMATED**, not measured throughput):**
- **Mean Model:** 1 active user generates `1` dynamic HTTP request every `20s` (`0.05 req/s`) + `1` session refresh every `300s` (`0.00333 req/s`) = `0.0533 req/s/user`.
- **Busy Model:** 1 active user generates `1` dynamic HTTP request every `5s` (`0.20 req/s`) + `1` session refresh every `300s` = `0.2033 req/s/user`.
- **GraphQL Fan-Out:** `2–5` Data Connect GraphQL calls per foreground request (conservative; POS = `5+3N`, Checkout = `8–11`, Dashboard = `1` mega-query of 13 tables).

| Concurrent Users | Mean HTTP req/s | Busy HTTP req/s | Est. Foreground GQL ops/s (Mean–Busy) | Refresh req/s | Outlook & Primary Bottleneck |
|---:|---:|---:|---:|---:|---|
| **100** | 5.3 | 20.3 | 10 – 100 | 0.33 | **Plausible (Conditional)** — Safe for light staggered use; fails on large-tenant reports or hot-SKU POS/checkout races. |
| **500** | 26.7 | 101.7 | 50 – 500 | 1.67 | **Low Confidence** — `500`-entry auth cache thrashes; sequential POS/purchase loops + report scans saturate single Node worker. |
| **1,000** | 53.3 | 203.3 | 100 – 1,000 | 3.33 | **Unsupported** — Multi-worker scaling required, which breaks process-local locks (`__vvPosLocks`), rate limits, and `.storage/`. |
| **5,000** | 266.7 | 1,016.7 | 500 – 5,000 | 16.67 | **Unsupported / High Risk** — Unbounded table scans (`Q_ALL_REPORT_DATA`, `Q_PLATFORM_ALL`) will OOM workers and saturate Cloud SQL I/O & connections. |
| **10,000** | 533.3 | 2,033.3 | 1,000 – 10,000 | 33.33 | **Unsupported** — Requires DB-level pagination, Redis caching/rate-limiting, async job queues, and read replicas. |
| **25,000** | 1,333.3 | 5,083.3 | 2,500 – 25,000 | 83.33 | **Unsupported** — Requires horizontal fleet autoscaling, CDN/edge caching for storefronts, and precomputed analytics. |
| **50,000** | 2,666.7 | 10,166.7 | 5,000 – 50,000 | 166.67 | **Unsupported** — Requires distributed architecture, tenant-isolated read/write paths, and proven multi-region/high-tier Cloud SQL capacity. |

---

## 11. Performance Bottleneck Register

### Confirmed Code Findings (**VERIFIED**)

| ID | Module | File Path & Lines | Function / Component | Current Implementation & Technical Problem | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| **BN-01** | Dashboard / Reports | `src/lib/reports/service.js:10-149,173-601` | `generateBusinessReports` (`Q_ALL_REPORT_DATA`) | Fetches 13 unbounded collections (`saleOrders`, `saleItems`, `stockMovements`, etc.) by `businessId` and filters/aggregates in JS. | **CRITICAL** | Push date, branch, and category filters into DB queries; precompute daily/monthly summary tables. |
| **BN-02** | POS | `src/lib/pos/service.js:16-39,1100-1527` | `createSaleOrder`, `withPosLock` | Process-local `Map` lock; `Q_FIND_SALE_BY_KEY` outside lock; `5+3N` sequential GraphQL calls with no `@transaction`. | **CRITICAL** | Consolidate into Data Connect `@transaction` with `@check(expr: "this == 1")` OCC; move idempotency check inside atomic boundary. |
| **BN-03** | Purchases | `src/lib/purchase/service.js:15-38,955-1102` | `receivePurchaseStock`, `withPurchaseLock` | Lock keyed by `poId` (not SKU), separate from POS/Inventory locks; `M_INSERT_RECEIPT` runs before sequential `2N` stock loop without `@transaction`. | **CRITICAL** | Use `@transaction` + OCC on `inventoryItem` across all stock writers (POS, Purchase, Inventory, B2B, Checkout). |
| **BN-04** | Super Admin | `src/lib/admin/service.js:31-195,1930-2127`<br>`intelligenceService.js:4-18`<br>`platformManagement.js:14-120` | `Q_PLATFORM_ALL`, `Q_INTEL_BASE`, `Q_PLATFORM_MANAGEMENT_BASE` | Unbounded full-table scans across 10–14 platform tables on every admin list/analytics call; JS pagination + duplicate `allMatching` payload. | **CRITICAL** | Implement DB-level `where`, `orderBy`, `limit`, `offset`/cursor pagination; remove `allMatching` from paginated responses. |
| **BN-05** | Online Checkout | `src/lib/shop/checkout-commit.js:6-94`<br>`src/lib/shop/public-service.js:766-1016` | `commitOnlineCheckout`, `processPublicCheckout` | Fetches all branch `inventoryItems` unfiltered; `8–11` GQL calls; non-atomic customer creation; OCC `409` on hot SKUs. | **CRITICAL** | Filter `inventoryItems` by `productId: { in: $ids }`; make customer lookup/create idempotent; add retry/backoff guidance. |
| **BN-06** | Public Storefront | `src/lib/shop/public-service.js:62-627`<br>`branch-coordinates.js:201-245` | `getPublicShopBySlug`, `resolveMissingBranchCoordinates` | Executes up to 25 sequential Nominatim geocodes (`1.1s` throttle) + `onlineShop_update` mutation inside a public GET; `500`/`1000` product/inventory cap. | **HIGH** | Move branch geocoding to branch save/update workflow; never mutate DB inside public GET; add cursor pagination for >500 products. |
| **BN-07** | Public Enquiries | `src/app/api/v1/public/shop/[businessSlug]/enquiries/route.js:12-15` | `POST` handler | Checks `if (!shop?.businessId)` on `{ ok, status, data: { shop } }` wrapper — **always returns 404**. | **HIGH** | Fix destructuring to `const result = await getPublicShopBySlug(businessSlug); const shop = result?.data?.shop;`. |
| **BN-08** | HR & Khata | `src/lib/hr/service.js:68-88`<br>`src/lib/khata/service.js:231-277,1005-1097` | `listAuditByType`, `listAllBusinessKhataEntries`, `getKhataOverview` | Queries `platformAuditLogs` (`limit: 500`/`2000`) and `platformConfigs` globally **without `businessId`**, filtering in JS (cross-tenant truncation). | **HIGH** | Scope all queries by `businessId` at the DB/GraphQL layer (e.g., `targetId: { eq: $businessId }` or dedicated tables). |
| **BN-09** | B2B & Loyalty | `src/lib/b2b/service.js:394-477`<br>`src/lib/loyalty/service.js:655-720` | `createQuotationOrOrder`, `applySaleLoyaltyTransactions` | B2B has zero locks on stock reservation; Loyalty uses stale pre-lock `customer.loyaltyPoints` snapshot. | **HIGH** | Use atomic relative/OCC updates or `@transaction` for stock & loyalty points. |
| **BN-10** | Cron & Messaging | `src/lib/subscription/reminders.js:6-54,429-605`<br>`src/lib/messaging/engine.js:438-497,619-694` | `runSubscriptionReminderJob`, `processWhatsAppWebhookPayload` | Unbounded audit log scans + sequential Firebase/Mailtrap/DB loops; WhatsApp webhook scans 250 audit logs per status update. | **HIGH** | Index/dedicate reminder & dispatch tables; process batches with bounded concurrency (`p-limit`) and distributed lock. |
| **BN-11** | File Storage | `src/lib/support/attachmentStorage.js:41-43,223-245`<br>`src/app/api/v1/shop/banners/upload/route.js` | `getSupportAttachmentStorage` | Buffers 2 MiB files in heap (`arrayBuffer()`, `fs.readFile`) and writes to local `.storage/` disk. | **HIGH** | Migrate to Cloud Storage (GCS) with signed upload/download URLs. |
| **BN-12** | Rate Limiting & Auth Cache | `src/lib/auth/rateLimit.js:8-34`<br>`src/app/api/v1/public/shop/[businessSlug]/checkout/route.js:5-29`<br>`src/lib/auth/store.js:11-57` | `buckets`, `checkoutRateBuckets`, `authContextCache` | Process-local `Map`s without TTL sweep (rate-limit maps grow unboundedly); `500`-entry auth cache thrashes above ~250 users. | **HIGH** | Back rate limits and auth context cache with Redis; add TTL eviction to local fallback maps. |
| **BN-13** | External Timeouts & Webhooks | `src/lib/payments/providers/razorpayProvider.js:114-216`<br>`src/lib/payments/webhookStore.js:5-53`<br>`src/lib/messaging/providers/{whatsapp,sms}.js` | `createOrder`, `fetchPaymentStatus`, `webhookStore` | Missing `AbortController` timeouts on Razorpay/WhatsApp/SMS `fetch()`; Razorpay webhook dedup uses single `PlatformConfig` JSON row (max 500, non-atomic RMW). | **MEDIUM** | Add `10–15s` `AbortController` timeouts on all external HTTP calls; store webhook event IDs in a dedicated indexed table. |
| **BN-14** | Admin Auth Guards | `src/app/api/v1/admin/{accounting,messaging,email/test,ai,b2b,hr,khata,loyalty,partners,pickup}/route.js` | Inline role checks | Checks `session.user?.role !== USER_ROLES.SUPER_ADMIN` directly instead of `assertSuperAdminSession(session)`, bypassing explicit impersonation/permission checks. | **MEDIUM** | Standardize all 72 admin routes on `assertSuperAdminSession(session)`. |

### Potential Runtime Risks (**ESTIMATED / UNKNOWN**)
- **PR-01 (Cloud SQL Pool Exhaustion):** Under bursty multi-user traffic, unbounded `executeAdminGraphql` concurrency may exhaust Data Connect's underlying PostgreSQL connection pool (**UNKNOWN** pool size).
- **PR-02 (Event-Loop & GC Stalls):** Concurrent `Q_ALL_REPORT_DATA` or `Q_PLATFORM_ALL` JSON parsing and in-memory aggregation can spike V8 heap and block the Node.js event loop.
- **PR-03 (Fire-and-Forget Telemetry Drop):** `withApiTelemetry` (`platformConfigStore.js:291-329`) and post-checkout notifications (`checkout-commit.js:36-91`) run un-awaited promises that may be terminated early in serverless runtimes.

---

## 12. Optimization Roadmap (Recommendations Only — Not Implemented)

### Phase A — Immediate (Low-Risk, High-Impact)
1. Fix `enquiries/route.js:12-15` 404 bug (`result?.data?.shop`).
2. Remove `resolveMissingBranchCoordinates` from `getPublicShopBySlug` GET path; trigger geocoding only on branch create/update.
3. Add `AbortController` timeouts (`10–15s`) to `razorpayProvider.js`, `whatsapp.js`, `sms.js`, and `executeAdminGraphql`.
4. Standardize all 72 `/api/v1/admin/*` routes on `assertSuperAdminSession(session)` and add TTL cleanup to `rateLimit.js` / `checkoutRateBuckets`.
5. Remove duplicate `allMatching` arrays from paginated admin responses (`service.js`, `billing.js`).

### Phase B — Backend Optimization
1. Push `where` (date range, `businessId`, `branchId`, `status`), `orderBy`, `limit`, and `offset` into GraphQL queries for Products, Inventory, Movements, Customers, Expenses, Sales, Purchases, and all Admin lists.
2. Scope `hr/service.js:listAuditByType` and `khata/service.js:listAllBusinessKhataEntries` by `businessId` at the DB layer.
3. Filter `CheckoutInventorySnapshot` (`checkout-commit.js:6`) by cart `productIds` instead of fetching the entire branch inventory.
4. Replace `Q_ALL_REPORT_DATA` (13 tables) with targeted, date-bounded summary queries or precomputed daily rollup tables.

### Phase C — Database & Infrastructure
1. Reconcile `dataconnect/dataconnect.yaml` (`COMPATIBLE` vs live `STRICT`), and add composite indexes (e.g., `(businessId, soldAt)`, `(businessId, branchId, soldAt)` on `SaleOrder`) after `EXPLAIN ANALYZE` verification in staging.
2. Convert POS sale, POS return, Purchase receiving, Stock transfer, and B2B reservation into Data Connect `@transaction` + `@check(expr: "this == 1")` OCC mutations (matching `commitOnlineCheckout`), eliminating process-local `Map` locks.
3. Move file uploads (`.storage/`) to Google Cloud Storage (GCS) with signed URLs.
4. Introduce Redis (Memorystore) for distributed rate limiting, auth context caching, and idempotency/cron locks.
5. Upgrade Firebase project / provision dedicated staging Cloud SQL + compute runtime with documented CPU, RAM, `max_connections`, and autoscaling limits.

### Phase D — High-Scale Architecture (5,000 – 50,000 Users)
1. Offload report exports, cron reminders, AI insights, and WhatsApp/SMS/email delivery to durable background queues (Cloud Tasks / Pub/Sub + worker service).
2. Implement tenant-aware CDN/Redis caching for public storefronts (`/shop/[slug]`) with webhook/mutation invalidation.
3. Separate OLTP (POS/Checkout) from OLAP (Dashboard/Reports/Super Admin Intelligence) via Cloud SQL read replicas or pre-aggregated materialized views.
4. Enforce per-tenant rate budgets and payload caps to prevent "noisy neighbor" whale tenants from degrading shared infrastructure.

---

## 13. Load-Testing Readiness

### 13.1 Isolation Prerequisites (**VERIFIED: NOT READY**)
Before executing any load test, the following must be provisioned (none exist today):
- [ ] Separate staging Firebase project (never `vaiga-valagam`)
- [ ] Separate Data Connect service & Cloud SQL PostgreSQL instance matching target production tier
- [ ] Isolated GCS bucket for media/attachments (never local `.storage/`)
- [ ] Synthetic tenants (small, medium, and history-heavy), synthetic customers/employees, and deliberately hot SKUs
- [ ] Sandbox/stubbed Razorpay (`MOCK`/`RAZORPAY_TEST`), Mailtrap/stub email, stubbed WhatsApp/SMS, and stubbed Nominatim/Gemini
- [ ] Monitoring dashboards (p50/p95/p99 latency, 4xx/5xx/429 rates, Node heap/GC/event-loop lag, Cloud SQL connections/CPU/IOPS/locks)
- [ ] Cloud billing spend caps and an emergency traffic kill switch

### 13.2 Proposed Gradual Ramp Strategy (Future Execution Only)
**Stages:** `1 → 10 → 25 → 100 → 500 → 1,000 → 5,000 → 10,000 → 25,000 → 50,000` concurrent users.  
**Gate Criteria (must pass before advancing to next stage):**
- p95 latency: `< 1.0s` for interactive reads/catalog, `< 2.0s` for POS/checkout commits.
- Unexpected 5xx error rate: `< 0.5%`.
- Data correctness: Zero negative stock, zero duplicate invoices/idempotency commits, zero cross-tenant leakage.
- Resource headroom: Sustained CPU and Cloud SQL connection occupancy `< 70%`, stable Node.js heap (no unbounded growth).

---

## 14. Historical Report Comparison (Phase 1 vs. Phase 2)

| Phase 1 Historical Finding | Phase 2 Classification | Current Code & Infrastructure Evidence |
|---|---|---|
| **No concurrent-user tier demonstrated; 100 light users plausible first target** | **STILL VALID** | **VERIFIED:** No load tests exist; same codebase baseline (`a984bc8`) with 220 API routes. |
| **Live Data Connect `STRICT` vs local `COMPATIBLE` YAML** | **STILL VALID** | **VERIFIED:** `dataconnect/dataconnect.yaml:10-11` still specifies `COMPATIBLE`. |
| **Cloud SQL / Monitoring / App Hosting inaccessible or disabled** | **STILL VALID (EXPANDED)** | **VERIFIED:** `firebase apphosting:backends:list` confirmed project `vaiga-valagam` is not on the Blaze plan; Cloud SQL/Monitoring remain inaccessible. |
| **POS & Purchase lack encompassing `@transaction`; process-local locks** | **STILL VALID** | **VERIFIED:** `pos/service.js:16-39,1100-1527` and `purchase/service.js:15-38,955-1102` still use process-local `Map` locks and sequential mutations. |
| **Online Checkout uses `@transaction` + `@check(expr: "this == 1")`** | **STILL VALID** | **VERIFIED:** `shop/checkout-commit.js:24-31` still uses `@transaction` + OCC `@check`. |
| **Dashboard/Reports `Q_ALL_REPORT_DATA` fetches 13 root collections** | **STILL VALID** | **VERIFIED:** `reports/service.js:10-149` still fetches 13 collections with `businessId` only. |
| **216 API routes under `src/app/api`** | **CHANGED** | **VERIFIED:** Counted **220** `route.*` files under `src/app/api/v1/` (4 additional routes present in current workspace). |
| **Storefront `getPublicShopBySlug` runs Nominatim geocoding on GET** | **STILL VALID (NEWLY DETAILED)** | **VERIFIED:** `public-service.js:319` -> `branch-coordinates.js:201-245` runs up to 25 sequential geocodes + DB mutation in GET. |
| **Customer reservation polling every 15s** | **STILL VALID (REFINED)** | **VERIFIED:** `CustomerAccountPages.jsx:13,58-159` polls every `15s` only when active reservations exist and tab is visible, triggering `releaseExpiredReservations` + business-wide `listReservations`. |
| **New Phase 2 Findings not in Phase 1** | **NEW** | **VERIFIED:** `enquiries/route.js:12-15` 404 bug; cross-tenant `platformAuditLogs`/`platformConfigs` scans in `hr/service.js` and `khata/service.js`; `B2B` zero-lock stock reservation; `Loyalty` stale snapshot race; Razorpay/WhatsApp/SMS missing `fetch()` timeouts; 10 admin routes bypassing `assertSuperAdminSession`. |

---

## 15. Evidence & Source References

- **Config & Runtime:** `package.json`, `next.config.mjs`, `firebase.json`, `.firebaserc`, `.env.example`, `src/middleware.js`
- **Firebase & Data Connect:** `src/lib/firebase/{admin,dataconnectAdmin}.js`, `dataconnect/{dataconnect.yaml,example/connector.yaml}`, `dataconnect/schema/{schema,storefront}.gql`
- **Auth & Rate Limiting:** `src/lib/auth/{config,session,store,rateLimit}.js`, `src/app/api/v1/auth/login/route.js`, `src/app/api/v1/customer-auth/{login,register,session}/route.js`, `src/components/providers/AuthProvider.jsx`
- **Business Services:** `src/lib/{pos,purchase,inventory,product,dashboard,reports,accounting,crm,hr,employee,khata,b2b,expense,loyalty,branch,business,notifications}/service.js`, `src/lib/gst/gst-compliance-service.js`, `src/lib/ai/{assistant,intelligence,geminiClient}.js`
- **Storefront & Customer:** `src/lib/shop/{public-service,checkout-commit,management,geocode,branch-coordinates}.js`, `src/components/shop/CustomerAccountPages.jsx`, `src/app/api/v1/public/shop/[businessSlug]/{checkout,enquiries,reservations,coupon/validate}/route.js`
- **Super Admin, Cron & External:** `src/lib/admin/{service,billing,engagementService,financialService,intelligenceService,monitoringService,platformConfigStore,platformManagement,saasConfigService,support}.js`, `src/lib/subscription/reminders.js`, `src/lib/support/attachmentStorage.js`, `src/lib/email/{config,service,providers/mailtrapSandbox}.js`, `src/lib/payments/{config,webhookStore,providers/razorpayProvider}.js`, `src/lib/messaging/{engine,configStore,providers/whatsapp,providers/sms}.js`

---

## 16. Unknowns & Access Limitations

1. **Compute Runtime & Hosting (`UNKNOWN`):** No `apphosting.yaml`, `Dockerfile`, or `vercel.json` in repo; Firebase App Hosting API is disabled (project not on Blaze plan). Exact production host, vCPU, RAM, worker count, request timeout, and autoscaling policy are unknown.
2. **Cloud SQL PostgreSQL Internals (`UNKNOWN`):** `gcloud` unavailable and Cloud SQL Admin / Monitoring metrics inaccessible. Engine version, tier, vCPU, RAM, IOPS, `max_connections`, Data Connect pool size, active sessions, and query execution plans (`EXPLAIN ANALYZE`) are unknown.
3. **Production Telemetry & Quotas (`UNKNOWN`):** No p50/p95/p99 latencies, error rates, dataset row counts per tenant, or live external provider quotas (Firebase Auth, Gemini, Razorpay, WhatsApp, SMS) were available.

---

## 17. Final Capacity Assessment

- **Verified Capacity:** **None (0 concurrent users)** — Read-only assessment; no load tests executed.
- **Estimated Initial Staging Target:** **100 concurrent active users** for light, staggered small-business workloads, subject to fixing the `enquiries` 404 bug, removing geocoding from public GETs, and validating Cloud SQL pool headroom in an isolated staging environment.
- **Production Sign-Off:** **NOT RECOMMENDED** for **500–50,000 concurrent users** until Phase A–C optimizations (especially DB-level pagination/filtering, `@transaction` + OCC for POS/Purchases/B2B/Inventory, Redis-backed rate limits/caching, GCS file storage, and Blaze-plan / Cloud SQL telemetry) are implemented and validated through staged load testing.
