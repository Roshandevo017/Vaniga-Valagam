# VANIGA VALAGAM — BUSINESS MODULE & STOREFRONT LOADING PERFORMANCE AUDIT

**Audit Type:** Read-Only Frontend & Full-Stack Loading Performance Audit  
**Target Codebase:** `d:\vaniga valagam` (Next.js `15.5.29` / `15.3.0`, React `19.1.0`, Tailwind CSS `4.1.0`, Firebase Data Connect)  
**Scope:** All 26 Business Owner modules (including submodules), Public Storefront routes & workflows, Next.js App Router architecture, and verified baseline measurements.  
**Constraints Respected:** Read-only inspection; no code, schema, data, or Firebase configuration modified; no features removed; database billing/free-tier quotas excluded.

---

## 1. Executive Summary

Vaniga Valagam has strong foundational patterns in several areas—such as `React.cache` on `getPublicShopBySlug` (`src/lib/shop/public-service.js:65`), `next/dynamic` lazy loading for 13 tabs in `ShopManagementClient.jsx` (`src/components/shop/ShopManagementClient.jsx:24-78`), `BranchMap` lazy loading (`src/components/shop/BranchAvailabilitySection.jsx:23-30`), and `useLatestRequest` abort guards in newer modules.

However, **loading performance across both the Business Owner application and the Public Storefront is heavily bottlenecked** by four systemic architectural issues:

1. **Bloated Root Client Bundle (`855.7 KB` JS + `177.2 KB` CSS on every route):**
   - `LanguageProvider.jsx` (`src/components/providers/LanguageProvider.jsx:12-21`) statically imports **all 10 locale JSON files** (`~348 KB` raw JSON, e.g., `ta.json` 74 KB, `ml.json` 59 KB, `te.json` 57 KB, `kn.json` 55 KB, `hi.json` 50 KB, `en.json` 40 KB) into `RootLayout`.
   - `RootLayout` (`src/app/layout.jsx:1-63, 121`) loads **6 font families** (`@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`, `Manrope`, `Geist`, `Geist_Mono`, and 4 weights of `Noto Sans Malayalam` totaling `1.72 MB` in `.next/static/media`) and mounts `<FloatingAiChatbot />` globally (pulling `framer-motion`, chat UI, and `lucide-react` into every route, including public storefronts and login).
2. **Zero SSR Data Hydration Across All 26 Business Modules (`1.04 MB – 1.58 MB` JS + Client Waterfalls):**
   - Every `src/app/dashboard/**/page.jsx` performs only `getServerSession()` + `canAccessPath()` on the server and renders a `"use client"` monolith with **zero initial data props**.
   - Users must download `1.04 MB – 1.58 MB` of JS, hydrate React, and *then* fire `useEffect` API calls—often delayed an extra **200ms** by mount `setTimeout` debounces (POS, Products, Inventory, Purchases, Suppliers, Branches, Employees, Customers, Expenses).
3. **Eager `recharts` & Monolithic Client Bundles:**
   - `src/components/ui/Charts.jsx:4-21` statically imports `recharts` without `next/dynamic`. Any route importing `Charts.jsx`—including `/dashboard`, `/dashboard/workspace`, `/dashboard/reports`, and **all 13 `/dashboard/gst/*` routes**—jumps to **`1,580.6 KB – 1,583.8 KB` JS** (`+540 KB` over the `1,041.7 KB` dashboard shell).
4. **Uncached `force-dynamic` Storefront & Full-Catalog RSC Serialization (`1,101 KB` JS + `243.4 KB` CSS):**
   - `src/app/shop/[businessSlug]/layout.jsx:3` sets `export const dynamic = "force-dynamic"`, disabling ISR/caching on all storefront routes.
   - `StoreFrame.jsx:120-160` serializes the **entire business product catalog** into `Discovery.jsx` (`1,433 lines`, statically importing `framer-motion` and `firebase/auth`) on **every** storefront route—even `/cart`, `/checkout`, `/contact`, and `/pages/[pageSlug]`.
   - Storefront product/category/banner images use raw `<img>` tags (`RetailContext.jsx:52`, `Discovery.jsx:62`, `CustomerAuthPages.jsx:564`) instead of `next/image`, bypassing Next.js AVIF/WebP optimization configured in `next.config.mjs:4-6`.

---

## 2. Performance Measurement Baseline

### 2.1 Production Bundle Sizes (Verified from `.next/app-build-manifest.json` & `.next/static`)

| Route / Segment | Uncompressed JS (KB) | Uncompressed CSS (KB) | JS/CSS Chunks | Notes |
|---|---:|---:|---:|---|
| `/layout` (RootLayout, all routes) | **855.7** | **177.2** | 11 | 10 locale JSONs + `FloatingAiChatbot` + `framer-motion` + `@fontsource` |
| `/page` (Landing Page) | **918.2** | 0 (+177.2 root) | 12 | Landing sections + root bundle |
| `/login/page` | **971.6** | 0 (+177.2 root) | 13 | Auth + Firebase Auth + root bundle |
| `/dashboard/layout` | **1,041.7** | **5.7** (+177.2 root) | 16 | `ProtectedShell.jsx` (1,326 lines) + `CommandPalette` + `WorkspaceSwitcher` |
| `/dashboard/reports/page` | **1,583.8** | 5.7 (+177.2 root) | 18 | Includes static `recharts` via `Charts.jsx` |
| `/dashboard/gst/*` (all 13 routes) | **1,582.0** | 5.7 (+177.2 root) | 19 | Includes static `recharts` on every GST subroute |
| `/dashboard/page` & `/dashboard/workspace/page` | **1,580.6** | 5.7 (+177.2 root) | 19 | `MainDashboardClient` + static `recharts` |
| `/dashboard/pos/page` | **1,127.2** | 5.7 (+177.2 root) | 17 | `PosTerminalClient` (1,636 lines) + `PosReservationVerifyModal` (618 lines) |
| `/dashboard/offers/page` | **1,125.3** | 5.7 (+177.2 root) | 16 | `OffersLoyaltyClient` (1,077 lines) + static `StoreOffersTab`/`StoreCouponsTab`/`RewardsHubTab` |
| `/dashboard/business/page` | **1,084.1** | 5.7 (+177.2 root) | 16 | `BusinessManagementClient` (1,341 lines) |
| `/dashboard/products/page` | **1,082.7** | 5.7 (+177.2 root) | 17 | `ProductManagementClient` (886 lines) |
| `/dashboard/subscription/page` | **1,081.0** | 5.7 (+177.2 root) | 17 | `SubscriptionClient` (909 lines) |
| `/dashboard/shop/page` | **743.8** | 0 (+177.2 root) | 8 | Uses `next/dynamic` for 13 sub-tabs (smaller initial route chunk) |
| `/shop/[businessSlug]/page` | **1,101.0** | **66.2** (+177.2 root) | 17 | `Discovery.jsx` (1,433 lines) + `framer-motion` + `firebase/auth` |
| `/shop/[businessSlug]/product/[productId]/page` | **1,101.0** | **66.2** (+177.2 root) | 17 | Same `StoreFrame` + `Discovery` shell + full catalog |
| `/shop/[businessSlug]/account/*` (9 routes) | **1,136.9 – 1,143.0** | **66.2** (+177.2 root) | 18–20 | Includes `PickupQrCode` (`qrcode`) + `CustomerAccountPages` (1,355 lines) |

**Largest Static Chunks in `.next/static/chunks`:**
- `3642-b213c64ae96847b8.js`: **504.6 KB**
- `9434-90146d933bfd09a9.js`: **312.1 KB**
- `framework-5991737ec854c1b5.js`: **213.9 KB**
- `1255-d8a1861c775d9bcc.js`: **170.6 KB**
- `4bd1b696-100b9d70ed4e49c1.js`: **169.0 KB**
- `d0deef33.59194872e4111dca.js`: **145.0 KB**
- `6306-0ec2e57746355220.js`: **140.0 KB**
- Total static font/media assets in `.next/static/media`: **1.72 MB**

### 2.2 Live Server & Browser Measurements (`next start -p 8080`)

| Metric / Route | Measured Value | Method / Notes |
|---|---:|---|
| **TTFB** `/` | **240.0 ms** | `curl.exe` against `next start -p 8080` (`200 OK`, `122,484 B` HTML) |
| **TTFB** `/login` | **21.9 ms** | `curl.exe` (`200 OK`, `12,282 B` HTML) |
| **TTFB** `/customer/login` | **22.9 ms** | `curl.exe` (`200 OK`, `12,751 B` HTML) |
| **TTFB** `/dashboard` (unauth redirect) | **5.4 ms** | `curl.exe` (`307 Temporary Redirect`, `47 B`) |
| **TTFB** `/sitemap.xml` | **3,780.4 ms** | `curl.exe` (`200 OK`, `256 B` — Data Connect timeout/fallback) |
| **FCP** (First Contentful Paint) | **NOT MEASURED** | Chrome DevTools remote debugging unavailable (`DevToolsActivePort` ENOENT) |
| **LCP** (Largest Contentful Paint) | **NOT MEASURED** | Chrome DevTools remote debugging unavailable |
| **INP** (Interaction to Next Paint) | **NOT MEASURED** | Chrome DevTools remote debugging unavailable |
| **CLS** (Cumulative Layout Shift) | **NOT MEASURED** | Chrome DevTools remote debugging unavailable |
| **Network Requests (Browser)** | **NOT MEASURED** | Chrome DevTools remote debugging unavailable |
| **API Response Durations (Auth)** | **NOT MEASURED** | Requires authenticated session + active Data Connect |
| **Route Navigation Duration** | **NOT MEASURED** | Chrome DevTools remote debugging unavailable |

---

## 3. Global & Next.js 15 App Router Architecture Findings

| Area | File & Lines | Bottleneck / Observation | Severity |
|---|---|---|---|
| **Locale Bundle Bloat** | `src/components/providers/LanguageProvider.jsx:12-21` | Statically imports all 10 `locales/*.json` (~348 KB) into `RootLayout`, parsed on every page load regardless of active language. | **P0** |
| **Global AI Chatbot** | `src/app/layout.jsx:121`, `src/components/ai/FloatingAiChatbot.jsx:1-524` | Mounted in `RootLayout`; pulls `framer-motion` and chat components into landing, login, and storefront routes even when closed or hidden (`HIDDEN_PATH_PREFIXES`). | **P0** |
| **Redundant Font Loading** | `src/app/layout.jsx:1-63` | Loads 6 font families (`@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`, `Manrope`, `Geist`, `Geist_Mono`, `notoMalayalam` 4 weights = 1.72 MB media). | **P1** |
| **Redundant `ProtectedShell` & `getServerSession`** | `src/app/dashboard/layout.jsx:6-17` + 23 `src/app/dashboard/*/page.jsx` | `layout.jsx` wraps `{children}` in `<ProtectedShell>`, and 23 subpages also wrap in `<ProtectedShell>` (mitigated by `ProtectedShellContext` at `ProtectedShell.jsx:503`, but still triggers `useLayoutEffect` header registration and 24 redundant `getServerSession()` calls—cached per-request via `React.cache`). | **P2** |
| **Monolithic Dashboard Shell** | `src/components/auth/ProtectedShell.jsx:1-1326` | 1,326-line client shell importing 60+ `lucide-react` icons, `framer-motion`, `firebase/auth`, `CommandPalette`, and `WorkspaceSwitcher` (`1,041.7 KB` JS for `/dashboard/layout`). | **P1** |
| **Middleware Matcher Scope** | `src/middleware.js:114-118` | Runs on `/api/*` and all non-static routes (though skips token verification for `/api` at line 20-25, it still executes host resolution/prefix checks on every API call). | **P3** |
| **Static `Recharts` Wrapper** | `src/components/ui/Charts.jsx:4-21` | Statically imports all of `recharts` (`AreaChart`, `BarChart`, `LineChart`, `PieChart`), adding `~540 KB` uncompressed JS to Dashboard, Workspace, Reports, and all 13 GST routes. | **P0** |
| **Global Auth Fetch Wrapper** | `src/components/providers/AuthProvider.jsx:130-160` | Monkey-patches `window.fetch` when authenticated; low overhead per request, but clones every 403 response to parse JSON. | **P3** |

---

## 4. Business Owner Application — Module-by-Module Findings (All 26 Modules)

### Module 1: Main Dashboard (`/dashboard`)
- **Files:** `src/app/dashboard/page.jsx` (25L), `src/components/dashboard/MainDashboardClient.jsx` (645L), `src/app/api/v1/dashboard/route.js` (33L), `src/lib/dashboard/service.js` (138L)
- **Initial API & Waterfalls:** 1 `GET /api/v1/dashboard` via `useEffect` (`MainDashboardClient.jsx:104-106`), **plus potential double-fetch on mount** if `authSession` branch scope settles after mount (`60-65`). Backend calls `generateBusinessReports` (`src/lib/reports/service.js:12-119`) which executes `Q_ALL_REPORT_DATA`—loading **all** branches, products, customers, suppliers, sales, purchases, and expenses without DB pagination or date pushdown.
- **Rendering & Bundles:** Zero SSR data; static `recharts` import (`11-16`, `1,580.6 KB` JS).
- **Re-renders & Tables:** `salesChartData`, `branchChartData`, `productChartData` (`171-186`) unmemoized; top products table capped at 8 rows (`service.js:55`). Has `ChartSkeleton` + `InlineLoadingBar`.

### Module 2: Business Settings (`/dashboard/business`)
- **Files:** `src/app/dashboard/business/page.jsx` (25L), `src/components/business/BusinessManagementClient.jsx` (1,341L)
- **Initial API & Waterfalls:** **Client waterfall**: fetches `GET /api/v1/businesses/current` (`276-304`), and only after loading finishes mounts lazy `<StorePaymentsTab />` (`1338`) which fires `GET /api/v1/shop/payments` (`StorePaymentsTab.jsx:57-60`). GST save (`1104-1114`) fires an extra `GET /api/v1/businesses/gst-registrations` even though `POST`/`PATCH` returns the record.
- **Rendering & Bundles:** Zero SSR data; `1,341`-line monolith; statically imports `PhoneInput` (`9`) and inline `INDIAN_STATES`/`INDIAN_CITIES` arrays (`79-211`). `StorePaymentsTab` properly uses `next/dynamic` (`11-18`).
- **Re-renders:** `useMemo` imported (`4`) but unused; `city` and `state` `<select>` options (93 + 36 items) duplicated twice (`579-616`, `777-814`) and re-mapped on every keystroke.

### Module 3: Branch Management & Detail (`/dashboard/branch`, `/dashboard/branch/[branchId]`)
- **Files:** `src/app/dashboard/branch/page.jsx` (25L), `src/components/branch/BranchManagementClient.jsx` (484L), `src/components/branch/BranchDetailClient.jsx` (178L), `src/components/branch/BranchFormFields.jsx` (407L)
- **Initial API & Waterfalls:** `BranchManagementClient.jsx:82-87` delays initial `GET /api/v1/branches` by **200ms** `setTimeout`. `BranchDetailClient.jsx:23-51` fires 1 `GET /api/v1/branches/${branchId}` without abort/timeout handling.
- **Bundles & Tables:** `BranchFormFields` (407L) statically imported even when modal is closed. No pagination on branches list/grid (`255-419`). Uses `CardSkeleton`.

### Module 4: Employees (`/dashboard/employees`)
- **Files:** `src/app/dashboard/employees/page.jsx` (27L), `src/components/employee/EmployeeManagementClient.jsx` (726L)
- **Initial API & Waterfalls:** Initial `GET /api/v1/employees` delayed by **200ms** `setTimeout` (`153-158`).
- **Bundles & Tables:** `PhoneInput` statically imported (`11`) despite only being used in modal (`559-567`). **No pagination** (`GET /api/v1/employees/route.js:31-46` returns all employees; `350-427` renders all rows). Has `TableSkeleton`; mobile uses horizontal scroll table only.

### Module 5: HR & Payroll (`/dashboard/hr`)
- **Files:** `src/app/dashboard/hr/page.jsx` (22L), `src/components/hr/HrDashboardClient.jsx` (302L), `src/lib/hr/service.js` (567L)
- **Initial API & Waterfalls:** 1 `GET /api/v1/hr` on mount (`23-44`), no abort guard. Backend awaits `checkHrEntitlement` sequentially before `getHrDashboardOverview` (`hr/route.js:22-24`) and queries up to 500 records per audit type (`service.js:63-80`).
- **Tables & Mobile:** **No pagination** across all 5 tabs (`127-291`). Unmemoized filters (`75-76`). `flex` applied directly on `<td>` in Drawer tab (`259-269`) can break mobile table layout.

### Module 6: Workspace (`/dashboard/workspace`)
- **Files:** `src/app/dashboard/workspace/page.jsx` (25L)
- **Findings:** Thin wrapper rendering `<MainDashboardClient />` (`22`). Inherits all Module 1 bottlenecks (`1,580.6 KB` JS, static `recharts`, `Q_ALL_REPORT_DATA`, potential double-fetch).

### Module 7: POS Terminal (`/dashboard/pos`)
- **Files:** `src/app/dashboard/pos/page.jsx` (25L), `src/components/pos/PosTerminalClient.jsx` (1,636L), `PosGstInvoiceView.jsx` (274L), `PosReservationVerifyModal.jsx` (618L)
- **Initial API & Waterfalls:**
  - **200ms artificial delay** on initial `GET /api/v1/sales` (`195-200`).
  - Changing `salesQuery`/`salesStatusFilter` re-fetches the **entire** `/api/v1/sales` payload (products, customers, stock, offers) instead of only sales.
  - **Sequential offer validation waterfall:** `419-468` runs `await fetch('/api/v1/offers/validate')` inside a `for...of` loop on every cart change.
- **Bundles, Images & Tables:** `PosTerminalClient.jsx` is **1,636 lines**; statically imports `PosReservationVerifyModal` (618L, `31`). **No pagination** on products (`715-726`, unmemoized client filter on every render, no search debounce) or sales (`1432-1541`). Raw `<img>` tags used (`852-860`, `PosGstInvoiceView.jsx:69-74`).

### Module 8: Products & Detail (`/dashboard/products`, `/dashboard/products/[productId]`)
- **Files:** `src/app/dashboard/products/page.jsx` (27L), `ProductManagementClient.jsx` (886L), `ProductDetailClient.jsx` (226L)
- **Initial API & Waterfalls:** **200ms delay** on initial `GET /api/v1/products` (`103-108`). Detail page (`27-56`) uses `Promise.all` with `GET /api/v1/products?pageSize=1` just to fetch categories/branches.
- **Bundles, Images & Tables:** `ProductFormFields` (579L) statically imported (`12-16`). Products tab has server pagination (`pageSize=10`), but Categories tab (`253-264`) has no pagination and filters on every render. Raw `<img>` at `375-382`. `TableSkeleton` shown even in grid view (`352-353`).

### Module 9: Inventory (`/dashboard/inventory`)
- **Files:** `src/app/dashboard/inventory/page.jsx` (27L), `InventoryManagementClient.jsx` (1,046L)
- **Initial API & Waterfalls:** **200ms delay** on initial `GET /api/v1/inventory` (`143-148`). Transfers (`106-116`) and History (`118-141`) tabs lack `useLatestRequest` abort guards and loading skeletons.
- **Tables & Re-renders:** Overview (`468-553`) and Transfers (`563-633`) have **no pagination**. Typing in `rowQuantities` (`514-526`) re-renders the entire 1,046-line component. `InlineLoadingBar` imported (`8`) but unused.

### Module 10: Purchases & Detail (`/dashboard/purchases`, `/dashboard/purchases/[purchaseId]`)
- **Files:** `src/app/dashboard/purchases/page.jsx` (27L), `PurchaseManagementClient.jsx` (647L), `PurchaseDetailClient.jsx` (504L)
- **Initial API & Waterfalls:** **200ms delay** on initial `GET /api/v1/purchases` (`82-87`), which also returns all branches, suppliers, and products on every filter change.
- **Tables & Re-renders:** **No pagination** on `orders` table (`333-410`). `previewTotals` (`152-169`) recomputes on every render even when Create modal is closed.

### Module 11: Suppliers & Detail (`/dashboard/suppliers`, `/dashboard/suppliers/[supplierId]`)
- **Files:** `src/app/dashboard/suppliers/page.jsx` (27L), `SupplierManagementClient.jsx` (440L), `SupplierDetailClient.jsx` (233L)
- **Initial API & Waterfalls:** **200ms delay** on initial `POST /api/v1/suppliers/search` (`91-96`). Detail page fetches `GET /api/v1/suppliers?pageSize=1` in `Promise.all` for branch dropdowns (`49-52`).
- **Tables:** Has server-side pagination (`pageSize: 10`, `67`, `347-371`) and `TableSkeleton`. `SupplierFormFields` (243L) statically imported.

### Module 12: Pickup (`/dashboard/pickup`)
- **Files:** `src/app/dashboard/pickup/page.jsx` (25L), `PickupDashboardClient.jsx` (388L)
- **Initial API:** Single `GET /api/v1/pickup` on mount (`37-53`).
- **Tables & Search:** **No pagination & no search debounce**: `filtered` (`111-118`) filters all reservations client-side on every keystroke and renders all rows (`178-250`).

### Module 13: Customers & Detail (`/dashboard/customers`, `/dashboard/customers/[customerId]`)
- **Files:** `src/app/dashboard/customers/page.jsx` (27L), `CustomerManagementClient.jsx` (502L), `CustomerDetailClient.jsx` (395L)
- **Initial API:** **200ms delay** on initial `POST /api/v1/customers/search` (`96-101`). Detail page fetches `GET /api/v1/customers?pageSize=1` in `Promise.all` for branches (`46-49`).
- **Bundles & Tables:** `CustomerFormFields` (277L) statically imported (`11-16`). List has server pagination (`pageSize: 10`); detail `purchaseHistory`/`activityHistory` (`316-373`) unpaginated with inline `.filter()`/`.reduce()` (`296-303`).

### Module 14: Khata (`/dashboard/khata`)
- **Files:** `src/app/dashboard/khata/page.jsx` (25L), `KhataDashboardClient.jsx` (838L)
- **Initial API:** 1 `GET /api/v1/khata` (`41-55`); drawer fetches `GET /api/v1/khata/accounts/${customerId}` (`61-81`).
- **Tables & Bundles:** **838-line monolith**; **no pagination and no search debounce** (`263-272`, `364-414`); drawer renders all `detail.entries` (`756-805`).

### Module 15: B2B (`/dashboard/b2b`)
- **Files:** `src/app/dashboard/b2b/page.jsx` (22L), `B2bDashboardClient.jsx` (284L)
- **Initial API (DUPLICATE FETCH BUG):** `load` (`23-41`) has `[dealerForm.customerId, ruleForm.scopeValue]` in `useCallback` deps (`41`) and mutates both inside `load` (`30-35`), firing **2x `GET /api/v1/b2b` on mount**.
- **Tables:** **No pagination or search** across all 4 tabs (`146-274`).

### Module 16: Offers & Loyalty (+ Detail) (`/dashboard/offers`, `/dashboard/offers/[offerId]`)
- **Files:** `src/app/dashboard/offers/page.jsx` (27L), `OffersLoyaltyClient.jsx` (1,077L), `RewardsHubTab.jsx` (321L), `OfferDetailClient.jsx` (174L)
- **Initial API (DUPLICATE FETCH BUG + UNDEBOUNCED SEARCH):**
  - `OffersLoyaltyClient.jsx:79-135` fires `Promise.all([/api/v1/offers, /api/v1/loyalty])` on mount, **and** includes `adjustForm.customerId` in `useCallback` deps (`135`) while setting it at `118-127` -> **4 API calls on mount**.
  - `RewardsHubTab.jsx:27-44` has the same `walletForm.customerId` `useCallback` bug -> **2x `/api/v1/loyalty/rewards`** when tab opens.
  - **No search debounce:** every keystroke in `search` (`49, 135`) fires both `/offers` and `/loyalty`.
- **Bundles & Tables:** `1,077`-line file statically imports `StoreOffersTab`, `StoreCouponsTab`, `RewardsHubTab` (`10-12`). No pagination on any table.

### Module 17: Notifications (+ Detail) (`/dashboard/notifications`, `/dashboard/notifications/[notificationId]`)
- **Files:** `src/app/dashboard/notifications/page.jsx` (31L), `NotificationsClient.jsx` (415L), `MessagingEngineTab.jsx` (1,095L), `NotificationDetailClient.jsx` (173L)
- **Initial API & Waterfalls:** `NotificationsClient.jsx:69-108` fires `Promise.all([/notifications, /notifications/preferences])`; **no search debounce** (`61, 108`). `NotificationDetailClient.jsx:17-48` has a **sequential waterfall** (`GET` -> `PATCH` mark-as-read). `MessagingEngineTab.jsx:117-136` has **no search debounce** on `logFilters.q`.
- **Full-Page Reload:** `NotificationsClient.jsx:239` uses `window.location.assign("/dashboard/shop")` instead of `router.push`.
- **Bundles:** `NotificationsClient` uses `next/dynamic` (`10-17`), but `MessagingEngineTab.jsx` is `1,095` lines with 6 subtabs. No pagination on lists/logs.

### Module 18: Support (+ Detail) (`/dashboard/support`, `/dashboard/support/[ticketId]`)
- **Files:** `src/app/dashboard/support/page.jsx` (33L), `BusinessSupportClient.jsx` (919L), `BusinessSupportTicketDetailClient.jsx` (439L)
- **Initial API:** `BusinessSupportClient.jsx:140-198` delays initial `GET /api/v1/support/tickets` by **180ms** `setTimeout`.
- **Bundles & Tables:** `919`-line component statically imports `helpCenterData.js` (`11-14`). List has server pagination (`pageSize = 10`) and `useLatestRequest`.

### Module 19: Subscription (`/dashboard/subscription`)
- **Files:** `src/app/dashboard/subscription/page.jsx` (31L), `SubscriptionClient.jsx` (909L), `SubscriptionInvoiceView.jsx` (389L)
- **Initial API:** 1 `GET /api/v1/subscription` (`54-72`). Razorpay script (`20-35`) is properly lazy-loaded on demand. Calls `refreshSession()` + `router.refresh()` after payment (`99, 211, 290`).
- **Bundles & Tables:** `SubscriptionInvoiceView` (389L) statically imported (`10`). No pagination on `history`/`payments` tables (`586-687`).

### Module 20: Expenses (+ Detail) (`/dashboard/expenses`, `/dashboard/expenses/[expenseId]`)
- **Files:** `src/app/dashboard/expenses/page.jsx` (27L), `ExpenseManagementClient.jsx` (788L), `ExpenseDetailClient.jsx` (186L)
- **Initial API:** **200ms delay** on initial `GET /api/v1/expenses` (`104-109`).
- **Bundles & Tables:** `788`-line component; **no pagination** (`433`). Has `TableSkeleton` and 200ms search debounce.

### Module 21: Reports & Analytics (`/dashboard/reports`)
- **Files:** `src/app/dashboard/reports/page.jsx` (27L), `ReportsAnalyticsClient.jsx` (762L), `src/components/ui/Charts.jsx` (362L)
- **Initial API:** 1 `GET /api/v1/reports` (`91-119`), **potential double-fetch** on mount if `authSession` branch syncs (`70-77`). Filter changes have no debounce.
- **Bundles & Tables:** **Static `recharts` import** (`6-12`, `1,583.8 KB` JS). All 6 tabs inline. `trendChartData`, `paymentDonutData`, etc. (`174-200`) unmemoized. **No pagination** on `byProduct`, `byBranch`, `currentStock`, `bySupplier` (`568-681`).

### Module 22: GST Hub (+ 12 Subroutes: `einvoice`, `eway-bill`, `hsn-sac`, `itc`, `place-of-supply`, `purchase-register`, `reconciliation`, `registrations`, `reports`, `returns`, `sales-register`, `tax-rates`)
- **Files:** `src/app/dashboard/gst/_pageHelper.jsx` (21L), `src/app/dashboard/gst/*/page.jsx` (13 routes), `src/components/gst/GstHubClient.jsx` (784L)
- **Navigation & API Over-fetching:** Sub-tabs use `<Link>` across 13 separate routes (`11-25, 275-289`). Every route transition re-mounts `GstHubClient` and **re-fetches all 3 endpoints in `Promise.all`** (`/api/v1/gst/reports`, `/api/v1/gst/hsn-rates`, `/api/v1/gst/compliance` at `74-78`), even on subroutes that don't use HSN or compliance data.
- **Bundles & Tables:** **Static `recharts` import** (`9`) across **all 13 routes** (`1,582.0 KB` JS each), even though charts only render on `overview` and `reports` (`394`). `rateList`, `itcEntries`, `complianceRecords` (`554, 656, 759`) unpaginated.

### Module 23: Accounting (`/dashboard/accounting`)
- **Files:** `src/app/dashboard/accounting/page.jsx` (22L), `AccountingDashboardClient.jsx` (378L)
- **Initial API:** 1 `GET /api/v1/accounting` (`28-42`), no `AbortController`.
- **Tables:** Compact 378L component, no heavy chart libs; **no pagination** on Trial Balance, Journals, COA, or Periods (`149, 227, 275, 341`).

### Module 24: AI Insights (`/dashboard/ai-insights`)
- **Files:** `src/app/dashboard/ai-insights/page.jsx` (22L), `AiInsightsClient.jsx` (225L)
- **Initial API & Tables:** 1 `GET /api/v1/ai/intelligence` (`29-43`). No pagination on `recs` or `chatHistory` (`123, 156`).

### Module 25: AI Content Studio (`/dashboard/ai-content`)
- **Files:** `src/app/dashboard/ai-content/page.jsx` (22L), `AiContentClient.jsx` (166L)
- **Initial API (DUPLICATE FETCH BUG):** `load` (`23-39`) has `[form.productId]` in `useCallback` deps and sets `form.productId` inside `load`, triggering **2x `GET /api/v1/ai/content` on initial mount**.

### Module 26: Online Shop Management (`/dashboard/shop` + 14 Tabs)
- **Files:** `src/app/dashboard/shop/page.jsx` (23L), `ShopManagementClient.jsx` (1,416L), 14 `Store*Tab.jsx` files
- **Initial API & Tab Switching:** Fetches `GET /api/v1/shop` on mount (`199-245`). `13` tabs are lazy-loaded via `next/dynamic` (`24-78`), keeping initial JS smaller (`743.8 KB`). However, switching tabs unmounts/remounts them with **no client cache**, re-fetching on every visit:
  - `StorefrontDashboardTab.jsx:126-154`: **Potential duplicate fetch** (`setBranchId` from response re-triggers `useEffect`).
  - `StoreSeoTab.jsx:59-61`: Re-fetches `/api/v1/shop/categories` already loaded by `ShopManagementClient`.
  - `StoreCategoriesTab`, `StoreProductsTab`, `StoreEnquiriesTab`, `StoreShippingTab`, `StorePaymentsTab`, `StoreOperationsTab`, `StoreReturnsTab`, `StoreCouponsTab`, `StoreOffersTab`, `StoreNotificationsTab` all re-fetch on every tab mount.
- **Bundles & Tables:** Monolithic tab files (`StoreDesignTab.jsx` 1,530+L, `ShopManagementClient.jsx` 1,416L, `StoreBannersTab.jsx` 1,130+L, `StoreProductsTab.jsx` 832+L). Raw `<img>` tags in `ShopManagementClient`, `StoreBannersTab`, `StoreCategoriesTab`, `StoreDesignTab`, `StoreProductsTab`. No pagination on `filteredOrders` (`1369-1399`) or `StoreProductsTab`.

---

## 5. Public Storefront — Route-by-Route Findings

| Storefront Route / Workflow | Source Files & Lines | Key Bottlenecks |
|---|---|---|
| **Layout & Caching** | `src/app/shop/[businessSlug]/layout.jsx:3` | `export const dynamic = "force-dynamic"` disables Next.js ISR/Full Route Cache across all storefront pages. |
| **Storefront Shell & Catalog** | `src/components/shop/StoreFrame.jsx:47-160`, `src/components/shop/discovery/Discovery.jsx:1-1433` | Serializes **all** published products into RSC payload on every storefront route (`/`, `/product/[id]`, `/cart`, `/checkout`, `/contact`, `/pages/*`, `/account/*`). `Discovery.jsx` (1,433L) statically imports `framer-motion` and `firebase/auth` (`1,101 KB` JS + `243.4 KB` CSS). |
| **Homepage & Branding/Banners** | `src/app/shop/[businessSlug]/page.jsx`, `Discovery.jsx`, `BannerCarousel.jsx` | Hero/banner images use raw `<img>` without `next/image` or `fetchPriority="high"`, risking degraded LCP. |
| **Categories & Product Listings** | `src/components/shop/PublicStorefrontClient.jsx:119-160`, `Discovery.jsx` | Client-side filtering/faceting over full serialized catalog; large catalogs increase RSC HTML/JSON payload and hydration time. |
| **Product Details** | `src/app/shop/[businessSlug]/product/[productId]/page.jsx:46-71`, `PublicProductDetailClient.jsx:88-160` | Loads full `StoreFrame` + entire store catalog even on single-product pages. `BranchAvailabilitySection.jsx:23-30` properly lazy-loads `BranchMap` (`leaflet`). |
| **Product Images** | `RetailContext.jsx:50-63`, `Discovery.jsx:58-70`, `CustomerAuthPages.jsx:564` | Raw `<img>` tags instead of `next/image`, bypassing AVIF/WebP (`next.config.mjs:4-6`) and lacking explicit `width`/`height` attributes (CLS risk). |
| **Search** | `PublicStorefrontClient.jsx`, `Discovery.jsx` | Client-side in-memory filtering; fast for small catalogs, degrades for large catalogs due to full-catalog serialization. |
| **Cart** | `src/app/shop/[businessSlug]/cart/Content.jsx:41-108` | Fires `POST /api/v1/public/shop/[slug]/cart-quote` after hydration, while still wrapped in `StoreFrame` (carrying full catalog + `Discovery` bundle). |
| **Checkout** | `src/app/shop/[businessSlug]/checkout/Content.jsx:22-91, 108-150` | Client-side auth redirect (`22-26`), then sequential/debounced `addresses` + `cart-quote` fetches. |
| **Customer Login / Register** | `src/components/shop/CustomerAuthPages.jsx:1-598` | `1,143 KB` JS when inside `StoreFrame`; pulls `firebase/auth` + `lucide-react` + root `FloatingAiChatbot`. |
| **Enquiries & Contact** | `src/components/shop/StoreContactClient.jsx:1-185` | Lightweight form, but wrapped in `StoreFrame` (`1,101 KB` JS + full catalog). |
| **Customer Account & Pickups** | `src/components/shop/CustomerAccountPages.jsx:1-1355`, `PickupQrCode.jsx:4` | `1,136.9 KB` JS; statically imports `PickupQrCode` (`qrcode`) and `firebase/auth`. Polls reservations every 15s (`13`). |
| **B2B Wholesale Storefront** | `src/app/shop/[businessSlug]/wholesale/page.jsx`, `B2bStorefrontClient.jsx:1-84` | Client-only `useEffect` fetch to `/api/v1/public/shop/[slug]/b2b` (`13-22`) with plain text loading state. |
| **Custom Pages** | `src/app/shop/[businessSlug]/pages/[pageSlug]/page.jsx:40-92` | Wrapped in `StoreFrame`, serializing full product catalog for static text pages. |
| **Mobile Storefront** | `Discovery.jsx`, `MobileFilterDrawer.jsx` | `1.1 MB` JS + `243 KB` CSS + `100+` KB root layout imposes heavy parse/compile cost on mobile CPUs. |

---

## 6. Top 20 Prioritized Bottlenecks

### P0 — Critical User-Facing Loading Problems

1. **Static Import of All 10 Locale JSONs in RootLayout**
   - **Module/Route:** Global (`RootLayout` — all 26 Business Modules + all Storefront routes)
   - **File & Lines:** `src/components/providers/LanguageProvider.jsx:12-21`
   - **Root Cause:** All 10 `locales/*.json` files (`~348 KB` total) are statically imported into the root client bundle.
   - **User Impact:** Every visitor downloads, parses, and retains 9 unused languages in JS memory on first load.
   - **Recommended Solution:** Load only `en.json` as fallback and dynamically `import(\`../../../locales/\${lang}.json\`)` on demand when `language !== "en"`.
   - **Expected Improvement:** `~300 KB` reduction in root uncompressed JS bundle (`-35%` of `/layout` JS).
   - **Risk:** Low (brief fallback to English during async locale chunk fetch if non-English).
   - **Verification:** Inspect `.next/app-build-manifest.json` `/layout` JS size and verify Network tab only loads active locale chunk.

2. **Eager `recharts` Bundle on Dashboard, Workspace, Reports, and All 13 GST Routes**
   - **Module/Route:** `/dashboard`, `/dashboard/workspace`, `/dashboard/reports`, `/dashboard/gst/*` (13 routes)
   - **File & Lines:** `src/components/ui/Charts.jsx:4-21`, `src/components/dashboard/MainDashboardClient.jsx:11-16`, `src/components/reports/ReportsAnalyticsClient.jsx:6-12`, `src/components/gst/GstHubClient.jsx:9`
   - **Root Cause:** `Charts.jsx` statically imports `recharts`, adding `~540 KB` JS to every route that imports it—even 11 GST subroutes that render zero charts.
   - **User Impact:** `1.58 MB` JS download/parse before interactive dashboard, reports, or GST tables appear.
   - **Recommended Solution:** Wrap chart components in `next/dynamic(..., { ssr: false, loading: () => <ChartSkeleton /> })` inside `Charts.jsx` or split chart wrappers into dynamically loaded files.
   - **Expected Improvement:** `~500–540 KB` JS reduction on initial route load (especially all 11 non-chart GST routes).
   - **Risk:** Low (charts already defer rendering until `useChartMounted()` in `Charts.jsx:33-39`).
   - **Verification:** Check `.next/app-build-manifest.json` for `/dashboard/gst/itc/page` and `/dashboard/page` JS sizes.

3. **Zero SSR Data Hydration Across All 26 Business Owner Modules**
   - **Module/Route:** All `/dashboard/*` routes
   - **File & Lines:** `src/app/dashboard/page.jsx:7-24` and all 25 sibling `src/app/dashboard/*/page.jsx` files
   - **Root Cause:** Server Components only call `getServerSession()` + `canAccessPath()` and pass zero data props, forcing a full client-side waterfall (`HTML -> JS -> Hydrate -> useEffect fetch -> Render`).
   - **User Impact:** Slow perceived load time and prolonged skeleton screens on every module navigation.
   - **Recommended Solution:** Prefetch initial module data in Server Components (or React Server Components with `<Suspense>`) and pass `initialData` props to Client Components.
   - **Expected Improvement:** Eliminates 1 full client-server round-trip (`200–800 ms+` saved per route load).
   - **Risk:** Medium (requires aligning server service calls with client state shape and branch scope).
   - **Verification:** Measure LCP and Network waterfall timing on `/dashboard` and `/dashboard/pos`.

4. **`StoreFrame` Serializes Full Product Catalog & Pulls `framer-motion`/`firebase/auth` on Every Storefront Route**
   - **Module/Route:** All `/shop/[businessSlug]/*` routes
   - **File & Lines:** `src/components/shop/StoreFrame.jsx:120-160`, `src/components/shop/discovery/Discovery.jsx:4-5, 1-1433`
   - **Root Cause:** `StoreFrame` passes the entire `products` array to `Discovery` on every route (including `/product/[id]`, `/cart`, `/checkout`, `/contact`, `/pages/*`), and `Discovery.jsx` statically imports `framer-motion` and `firebase/auth`.
   - **User Impact:** `1,101 KB` JS + large RSC payload on mobile storefronts, slowing hydration and TTI.
   - **Recommended Solution:** Separate lightweight `StoreShell` (header/footer/cart context) for `/cart`, `/checkout`, `/contact`, `/pages/*`, and `/product/[id]`; lazy-load `firebase/auth` only on sign-out/auth actions and `framer-motion` only where animated.
   - **Expected Improvement:** `300–450 KB` JS reduction + smaller RSC payloads on non-catalog storefront routes.
   - **Risk:** Medium (refactoring `StoreFrame` / `Discovery` boundary).
   - **Verification:** Measure `/shop/[slug]/cart` and `/shop/[slug]/product/[id]` JS chunk sizes and RSC payload bytes.

5. **`force-dynamic` Disables All Caching on Public Storefront Routes**
   - **Module/Route:** `/shop/[businessSlug]/*`
   - **File & Lines:** `src/app/shop/[businessSlug]/layout.jsx:3`
   - **Root Cause:** `export const dynamic = "force-dynamic"` forces full Data Connect GraphQL execution on every storefront request.
   - **User Impact:** Higher TTFB and server latency for anonymous shoppers browsing public catalogs.
   - **Recommended Solution:** Remove `force-dynamic` from public storefront pages (keep shopper-specific `account`/wishlist client-fetched or streamed) and use `revalidate` / `unstable_cache` with tag invalidation on shop updates.
   - **Expected Improvement:** Sub-50ms TTFB for cached storefront HTML vs uncached DB queries.
   - **Risk:** Medium (must separate per-request `getCustomerServerSession()` from cacheable shop/product shell).
   - **Verification:** Compare `curl` TTFB on `/shop/[slug]` before and after caching.

6. **Global `<FloatingAiChatbot />` Mounted in `RootLayout`**
   - **Module/Route:** Global (`RootLayout`)
   - **File & Lines:** `src/app/layout.jsx:121`, `src/components/ai/FloatingAiChatbot.jsx:1-524`
   - **Root Cause:** Statically imported in `RootLayout`, bundling chatbot UI, history panel, and `framer-motion` into every route (even `/login`, `/register`, and `/` where it returns `null`!).
   - **User Impact:** Unnecessary JS download and hydration on public landing and auth pages.
   - **Recommended Solution:** Lazy-load `FloatingAiChatbot` with `next/dynamic(..., { ssr: false })` only inside layouts/routes where it is actually enabled.
   - **Expected Improvement:** `~60–120 KB` JS saved on landing/auth routes.
   - **Risk:** Low.
   - **Verification:** Check `/page` and `/login/page` JS chunks in `.next/app-build-manifest.json`.

---

### P1 — Major Performance Bottlenecks

7. **Artificial 200ms Initial Mount Delay Across 9 Business Modules**
   - **Module/Route:** POS, Products, Inventory, Purchases, Suppliers, Branches, Employees, Customers, Expenses, Support (180ms)
   - **File & Lines:** `PosTerminalClient.jsx:195-200`, `ProductManagementClient.jsx:103-108`, `InventoryManagementClient.jsx:143-148`, `PurchaseManagementClient.jsx:82-87`, `SupplierManagementClient.jsx:91-96`, `BranchManagementClient.jsx:82-87`, `EmployeeManagementClient.jsx:153-158`, `CustomerManagementClient.jsx:96-101`, `ExpenseManagementClient.jsx:104-109`, `BusinessSupportClient.jsx:193-198`
   - **Root Cause:** `useEffect` wraps the initial mount fetch inside `setTimeout(..., 200)` intended only for search-input debouncing.
   - **User Impact:** Guaranteed +200ms idle wait before the first API request even starts on every module visit.
   - **Recommended Solution:** Track `hasMountedRef` or separate initial fetch from search-debounce `useEffect` so initial mount fires immediately (0ms delay).
   - **Expected Improvement:** `-200 ms` on initial data load across 10 modules.
   - **Risk:** Very Low.
   - **Verification:** Inspect Network tab request start timestamp relative to mount.

8. **Duplicate Initial API Requests Bugs (`useCallback` Dependency Loops)**
   - **Module/Route:** Offers & Loyalty, Rewards Hub, AI Content Studio, B2B
   - **File & Lines:** `OffersLoyaltyClient.jsx:79-135`, `RewardsHubTab.jsx:27-44`, `AiContentClient.jsx:23-41`, `B2bDashboardClient.jsx:23-43`
   - **Root Cause:** `load` / `loadData` includes form state (e.g., `adjustForm.customerId`, `walletForm.customerId`, `form.productId`, `dealerForm.customerId`) in `useCallback` dependencies and mutates that exact state inside the callback, causing `useEffect` to fire twice on mount.
   - **User Impact:** 2x redundant API calls, wasted bandwidth, and UI flicker on mount.
   - **Recommended Solution:** Use functional state updates (`setForm(prev => prev.productId ? prev : ...)`) and remove form state from `load` dependencies.
   - **Expected Improvement:** `-50%` initial API requests on these 4 views.
   - **Risk:** Very Low.
   - **Verification:** Count network requests in DevTools on initial mount of `/dashboard/offers`, `/dashboard/ai-content`, `/dashboard/b2b`.

9. **Unbounded Report Query (`Q_ALL_REPORT_DATA`) on Main Dashboard & Workspace**
   - **Module/Route:** `/dashboard`, `/dashboard/workspace`, `/dashboard/reports`
   - **File & Lines:** `src/lib/dashboard/service.js:33-138`, `src/lib/reports/service.js:12-119`
   - **Root Cause:** `getMainDashboardData` calls `generateBusinessReports` which fetches all branches, products, customers, suppliers, sales, items, payments, purchases, and expenses in one unpaginated GraphQL query before filtering in JS.
   - **User Impact:** API latency scales linearly with total historical business records.
   - **Recommended Solution:** Push date-range and branch filters into GraphQL `where` clauses and add lightweight summary/aggregation endpoints for the main dashboard.
   - **Expected Improvement:** `40–70%` faster `/api/v1/dashboard` response for mature businesses.
   - **Risk:** Medium (requires Data Connect query/index alignment).
   - **Verification:** Measure `/api/v1/dashboard` response duration with seeded multi-month data.

10. **GST Hub Re-fetches All 3 APIs on Every Subroute Navigation**
    - **Module/Route:** `/dashboard/gst/*` (13 routes)
    - **File & Lines:** `src/components/gst/GstHubClient.jsx:11-25, 74-78, 104-106, 275-289`
    - **Root Cause:** Each of the 13 GST subroutes mounts a fresh `GstHubClient` and fires `Promise.all([/reports, /hsn-rates, /compliance])`, even when a subroute only needs one of them.
    - **User Impact:** 3 redundant API calls and full-page skeleton flash on every GST tab click.
    - **Recommended Solution:** Lift GST data/filter state into `src/app/dashboard/gst/layout.jsx` (or use client-side section switching / SWR cache) and fetch only section-required endpoints.
    - **Expected Improvement:** Eliminates 2–3 API calls per GST sub-tab switch.
    - **Risk:** Low–Medium.
    - **Verification:** Monitor Network tab while switching between `/dashboard/gst/returns`, `/dashboard/gst/itc`, and `/dashboard/gst/einvoice`.

11. **Raw `<img>` Tags Instead of `next/image` on Storefront & Business Catalogs**
    - **Module/Route:** Public Storefront (`/shop/[slug]/*`), POS, Products, Shop Management
    - **File & Lines:** `RetailContext.jsx:50-63`, `Discovery.jsx:58-70`, `CustomerAuthPages.jsx:564`, `PosTerminalClient.jsx:852-860`, `ProductManagementClient.jsx:375-382`, `StoreBannersTab.jsx:624, 684, 979, 1108`, `StoreProductsTab.jsx:491, 541, 714`
    - **Root Cause:** Uses raw `<img>` tags without `next/image`, bypassing AVIF/WebP optimization (`next.config.mjs:4-6`) and responsive `sizes`.
    - **User Impact:** Larger image payloads on mobile and potential CLS if dimensions aren't reserved.
    - **Recommended Solution:** Replace product/banner `<img>` tags with `next/image` (with `sizes`, `priority` on hero/LCP image, and `remotePatterns` configured in `next.config.mjs`).
    - **Expected Improvement:** `30–60%` smaller image transfer size and improved LCP/CLS.
    - **Risk:** Low (requires configuring `images.remotePatterns` in `next.config.mjs` for external/Firebase image hosts).
    - **Verification:** Inspect image Content-Type (`image/avif` or `image/webp`) and transfer bytes in Network tab.

12. **6 Font Families Loaded Globally in `RootLayout` (`1.72 MB` Media)**
    - **Module/Route:** Global (`RootLayout`)
    - **File & Lines:** `src/app/layout.jsx:1-63`
    - **Root Cause:** Imports `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`, `Manrope`, `Geist`, `Geist_Mono`, and 4 weights of `Noto Sans Malayalam`.
    - **User Impact:** Extra font CSS/woff2 requests and font-swap overhead on initial load.
    - **Recommended Solution:** Consolidate to the active design-system fonts (e.g., `Manrope` + `Geist_Mono`, removing duplicate `@fontsource` or unused `Geist` if redundant) and load `Noto Sans Malayalam` only when `language === "ml"`.
    - **Expected Improvement:** Fewer font requests and reduced CSS size (`177.2 KB` root CSS).
    - **Risk:** Low (verify typography tokens in `tokens.css` / `globals.css`).
    - **Verification:** Check `.next/static/media` count and Network font waterfall.

13. **Sequential Offer Validation Waterfall in POS Cart**
    - **Module/Route:** `/dashboard/pos`
    - **File & Lines:** `src/components/pos/PosTerminalClient.jsx:419-468`
    - **Root Cause:** Iterates `appliedOffers` with `await fetch('/api/v1/offers/validate')` sequentially inside a `for...of` loop on every cart/qty change.
    - **User Impact:** Sluggish cart updates when multiple offers are applied.
    - **Recommended Solution:** Replace sequential loop with `Promise.all` or a batch `/api/v1/offers/validate` payload.
    - **Expected Improvement:** Linearly faster multi-offer validation (`N` round-trips -> `1` round-trip).
    - **Risk:** Low.
    - **Verification:** Measure offer validation network timing with 3+ offers in POS cart.

14. **Missing Pagination on High-Volume Business Tables**
    - **Module/Route:** POS (products & sales), Inventory (overview & transfers), Purchases, Pickup, Khata, B2B, Offers, Notifications, Employees, Expenses, Reports, GST, Accounting, Shop Orders/Products
    - **File & Lines:** `PosTerminalClient.jsx:715-726, 1432-1541`, `InventoryManagementClient.jsx:468-633`, `PurchaseManagementClient.jsx:333-410`, `PickupDashboardClient.jsx:178-250`, `KhataDashboardClient.jsx:364-414`, `ExpenseManagementClient.jsx:433`, `ShopManagementClient.jsx:1369-1399`
    - **Root Cause:** Full datasets are fetched and rendered in the DOM without server-side pagination or windowing.
    - **User Impact:** Slow API responses, high DOM node count, and janky typing/filtering as business data grows.
    - **Recommended Solution:** Standardize server-side pagination (`page`, `pageSize`) as already implemented in `Customers`, `Suppliers`, and `Support`.
    - **Expected Improvement:** Bounded DOM size and constant-time table rendering.
    - **Risk:** Medium (requires API pagination support where missing).
    - **Verification:** Test table render time and DOM node count with 500+ records.

---

### P2 — Moderate Improvements

15. **Missing Search Debounce in High-Frequency Views**
    - **Module/Route:** Offers/Loyalty, Notifications, Messaging Logs, Pickup, Khata, POS Product Search, Shop Orders
    - **File & Lines:** `OffersLoyaltyClient.jsx:49, 135`, `NotificationsClient.jsx:61, 108`, `MessagingEngineTab.jsx:117-136`, `PickupDashboardClient.jsx:111-118`, `KhataDashboardClient.jsx:263-272`, `PosTerminalClient.jsx:715-726`, `ShopManagementClient.jsx:532-544`
    - **Root Cause:** Search inputs trigger immediate API calls (Offers, Notifications) or synchronous `.filter()` across all rows on every keystroke.
    - **User Impact:** Network spam and input lag (INP degradation) while typing.
    - **Recommended Solution:** Add 200–250ms debounce for API searches and `useDeferredValue` / `useMemo` for client-side filtering.
    - **Expected Improvement:** Eliminates redundant intermediate API calls and improves typing responsiveness.
    - **Risk:** Very Low.
    - **Verification:** Type 10 characters rapidly and verify only 1 API call / smooth frame rate.

16. **Client Waterfall in Business Settings (`businesses/current` -> `StorePaymentsTab`)**
    - **Module/Route:** `/dashboard/business`
    - **File & Lines:** `src/components/business/BusinessManagementClient.jsx:276-304, 1338`, `src/components/shop/StorePaymentsTab.jsx:57-60`
    - **Root Cause:** `StorePaymentsTab` only mounts after `BusinessManagementClient` finishes loading, then fires `GET /api/v1/shop/payments`.
    - **User Impact:** Delayed rendering of the Payments section at the bottom of Business Settings.
    - **Recommended Solution:** Prefetch on server or fetch `shop/payments` in parallel with `businesses/current`.
    - **Expected Improvement:** Saves 1 sequential round-trip.
    - **Risk:** Low.
    - **Verification:** Check Network waterfall on `/dashboard/business`.

17. **Static Imports of Heavy Modals & Tabs**
    - **Module/Route:** POS, Offers, Subscription, Products, Branches, Customers, Suppliers
    - **File & Lines:** `PosTerminalClient.jsx:31` (`PosReservationVerifyModal` 618L), `OffersLoyaltyClient.jsx:10-12` (`StoreOffersTab`, `StoreCouponsTab`, `RewardsHubTab`), `SubscriptionClient.jsx:10` (`SubscriptionInvoiceView` 389L), `ProductManagementClient.jsx:12-16` (`ProductFormFields` 579L), `BranchManagementClient.jsx:13-17` (`BranchFormFields` 407L)
    - **Root Cause:** Modals and inactive tabs are statically imported instead of using `next/dynamic`.
    - **User Impact:** Larger initial JS chunks for features only used conditionally.
    - **Recommended Solution:** Convert conditional modals and inactive tabs to `next/dynamic(() => import(...))`.
    - **Expected Improvement:** `20–60 KB` JS reduction per module.
    - **Risk:** Very Low.
    - **Verification:** Inspect route chunk sizes in `.next/app-build-manifest.json`.

18. **Double-Fetch Risk on `authSession` Branch Sync & `StorefrontDashboardTab`**
    - **Module/Route:** `/dashboard`, `/dashboard/workspace`, `/dashboard/reports`, `/dashboard/shop` (Dashboard tab)
    - **File & Lines:** `MainDashboardClient.jsx:60-65`, `ReportsAnalyticsClient.jsx:70-77`, `StorefrontDashboardTab.jsx:142-154`
    - **Root Cause:** `branchId` state updates asynchronously when `authSession` settles or API returns `filters.branchId`, re-triggering the fetch `useEffect`.
    - **User Impact:** Occasional double-fetch on mount for single-branch users.
    - **Recommended Solution:** Guard initial fetch until `authSession` is initialized or avoid mutating `branchId` state from the response if it only reflects the server default.
    - **Expected Improvement:** Eliminates duplicate initial GETs.
    - **Risk:** Low.
    - **Verification:** Log in as a single-branch manager and check Network tab on `/dashboard`.

---

### P3 — Minor Optimizations

19. **Full-Page Navigation via `window.location.assign` & Sequential Read Receipt in Notifications**
    - **Module/Route:** `/dashboard/notifications`, `/dashboard/notifications/[notificationId]`
    - **File & Lines:** `NotificationsClient.jsx:239`, `NotificationDetailClient.jsx:17-48`
    - **Root Cause:** Uses `window.location.assign("/dashboard/shop")` (full browser reload) instead of `router.push`, and awaits `PATCH` after `GET` completes.
    - **User Impact:** Unnecessary full reload when navigating to Shop from Notifications.
    - **Recommended Solution:** Use `router.push("/dashboard/shop")` and fire `PATCH` without blocking detail render.
    - **Expected Improvement:** Instant client-side route transition.
    - **Risk:** Very Low.
    - **Verification:** Click navigation link in Notifications and verify no full document reload.

20. **Unmemoized Chart/List Transforms & Missing Abort Guards in Secondary Modules**
    - **Module/Route:** Main Dashboard, Reports, HR, Accounting, Branch Detail, Purchase Detail
    - **File & Lines:** `MainDashboardClient.jsx:171-186`, `ReportsAnalyticsClient.jsx:174-200`, `HrDashboardClient.jsx:23-42, 75-76`, `AccountingDashboardClient.jsx:28-42`, `BranchDetailClient.jsx:23`
    - **Root Cause:** `.map()`/`.filter()` transforms run on every render without `useMemo`, and `HrDashboardClient`/`AccountingDashboardClient`/`BranchDetailClient` use raw `fetch` instead of `fetchJsonWithTimeout` + `useLatestRequest`.
    - **User Impact:** Minor extra CPU work on re-renders and potential stale-response race conditions.
    - **Recommended Solution:** Wrap transforms in `useMemo` and standardize on `fetchJsonWithTimeout` + `useLatestRequest`.
    - **Expected Improvement:** Cleaner frame times and race-condition safety.
    - **Risk:** Very Low.
    - **Verification:** React DevTools Profiler render timings.

---

## 7. Prioritized Optimization Roadmap

| Phase | Target Items | Key Actions | Expected Outcome |
|---|---|---|---|
| **Phase 1: Quick Wins (P0/P1 Bundle & Bug Fixes)** | #1, #2, #6, #7, #8, #13, #19 | Dynamic-load `locales/*.json`, `Charts.jsx` (`recharts`), and `FloatingAiChatbot`; remove 200ms initial mount delays; fix `useCallback` duplicate-fetch bugs; parallelize POS offer validation; replace `window.location.assign`. | `-800+ KB` root/dashboard JS, `-200 ms` mount delay, zero duplicate mount fetches. |
| **Phase 2: Storefront & Media Speed (P0/P1)** | #4, #5, #11, #12 | Split `StoreFrame`/`Discovery` so non-catalog routes don't serialize full product arrays; enable ISR/revalidation on public storefront pages; migrate `<img>` to `next/image` (AVIF/WebP); prune/lazy-load unused fonts. | Sub-100ms cached storefront TTFB, `-300+ KB` storefront JS, faster mobile LCP/CLS. |
| **Phase 3: SSR Hydration & Data Scaling (P0/P1)** | #3, #9, #10, #14 | Add Server Component data prefetching (`<Suspense>`) for core dashboard routes (`/dashboard`, `/pos`, `/products`, `/inventory`); push date/branch filters into `Q_ALL_REPORT_DATA`; lift GST Hub shared state to `layout.jsx`; paginate remaining tables. | Eliminates client data waterfalls and keeps API/DOM cost flat at scale. |
| **Phase 4: Polish & Guardrails (P2/P3)** | #15, #16, #17, #18, #20 | Add search debouncing, lazy-load modals/tabs, fix `authSession` branch sync double-fetches, memoize chart transforms, and standardize `useLatestRequest`. | Smooth INP (<200ms) and consistent responsiveness across all 26 modules. |

---

## 8. Regression Testing Strategy

1. **Bundle Size Budget Gate (CI / Pre-Release):**
   - Parse `.next/app-build-manifest.json` after every `npm run build` and enforce thresholds:
     - `/layout` JS ≤ `450 KB` uncompressed (down from `855.7 KB`).
     - `/shop/[businessSlug]/page` JS ≤ `550 KB` uncompressed (down from `1,101.0 KB`).
     - Non-chart `/dashboard/*` routes ≤ `850 KB` uncompressed (down from `1,041–1,582 KB`).
2. **Automated Lighthouse / Web Vitals CI:**
   - Run Lighthouse CI (mobile preset) against `next start` for `/`, `/login`, `/shop/[slug]`, `/shop/[slug]/product/[id]`, and `/dashboard`:
     - **FCP** ≤ `1.8s`, **LCP** ≤ `2.5s`, **CLS** ≤ `0.1`, **INP** ≤ `200ms`, **TTFB** ≤ `300ms` (cached storefront) / ≤ `600ms` (authenticated dashboard).
3. **API Request Count & Waterfall Assertions (Playwright):**
   - Assert initial mount of `/dashboard/offers`, `/dashboard/ai-content`, `/dashboard/b2b`, and `/dashboard/gst/*` fires **zero duplicate identical GETs** and **zero 200ms artificial delays** before first API call.
4. **Functional Parity Verification:**
   - Verify all 10 languages switch cleanly after dynamic locale loading, Recharts tooltips/legends render after `next/dynamic`, Razorpay/mock checkout and pickup QR codes work after `StoreFrame` splitting, and RBAC/branch-scoping remains intact after SSR prefetching.
