# VANIGA VALAGAM — PERFORMANCE OPTIMIZATION PHASE 1 REPORT

**Target Codebase:** `d:\vaniga valagam` (Next.js `15.5.29` / `15.3.0`, React `19.1.0`, Tailwind CSS `4.1.0`)  
**Baseline Reference:** `VANIGA_VALAGAM_BUSINESS_STOREFRONT_LOADING_PERFORMANCE_AUDIT.md`  
**Scope:** Phase 1 client bundle reduction, lazy loading, duplicate API request fixes, and removal of artificial initial mount delays across Business Owner, Auth, Landing, and Public Storefront routes.

---

## 1. Files Modified & Created

### Created
1. `src/components/ai/FloatingAiChatbotLoader.jsx` — Route-aware lightweight client loader using `next/dynamic(..., { ssr: false })` so `FloatingAiChatbot` is only loaded on supported routes (`/admin/*`, `/dashboard/*`, `/shop/[slug]/*`, `/storefront-host`).
2. `src/components/ui/ChartsImpl.jsx` — Contains the `recharts`-dependent chart components (`RevenueAreaChart`, `MultiSeriesBarChart`, `TrendLineChart`, `HorizontalMetricBarChart`, `CategoryDonutChart`).

### Modified
1. `src/components/providers/LanguageProvider.jsx` — Replaced static imports of 9 non-English locale JSON files (`ta`, `hi`, `ml`, `te`, `kn`, `mr`, `bn`, `gu`, `ar`) with dynamic `import(...)` loaders (`loadLocaleDictionary`) and in-memory caching, keeping `en.json` as the synchronous fallback.
2. `src/app/layout.jsx` — Replaced static `<FloatingAiChatbot />` import/mount with `<FloatingAiChatbotLoader />`.
3. `src/components/ui/Charts.jsx` — Kept `CHART_PALETTE` and `ChartCard` lightweight (zero `recharts` dependency) and re-exported all 5 chart components via `next/dynamic(..., { ssr: false, loading: () => <ChartLoadingPlaceholder /> })`.
4. `src/components/offers/OffersLoyaltyClient.jsx` — Removed `adjustForm.customerId` from `loadData` `useCallback` dependencies and used functional state update.
5. `src/components/offers/RewardsHubTab.jsx` — Removed `walletForm.customerId` from `load` `useCallback` dependencies and used functional state update.
6. `src/components/ai/AiContentClient.jsx` — Removed `form.productId` from `load` `useCallback` dependencies and used functional state update.
7. `src/components/b2b/B2bDashboardClient.jsx` — Removed `dealerForm.customerId` and `ruleForm.scopeValue` from `load` `useCallback` dependencies and used functional state updates.
8. `src/components/pos/PosTerminalClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
9. `src/components/product/ProductManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
10. `src/components/inventory/InventoryManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
11. `src/components/purchase/PurchaseManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
12. `src/components/supplier/SupplierManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
13. `src/components/branch/BranchManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
14. `src/components/employee/EmployeeManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
15. `src/components/crm/CustomerManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
16. `src/components/expense/ExpenseManagementClient.jsx` — Removed 200ms initial mount `setTimeout` via `hasMountedRef`, preserving 200ms search/filter debouncing.
17. `src/components/support/BusinessSupportClient.jsx` — Removed 180ms initial mount `setTimeout` via `hasMountedRef`, preserving 180ms search/filter debouncing.

---

## 2. Changes Implemented

### 2.1 Language Provider Lazy Locale Loading
- `en.json` remains statically imported as the synchronous default/fallback dictionary so initial SSR and client hydration always render with `DEFAULT_LANGUAGE` (`"en"`) and avoid hydration mismatches.
- Non-English locales (`ta`, `hi`, `ml`, `te`, `kn`, `mr`, `bn`, `gu`, `ar`) are loaded on demand via dynamic `import()` when restored from `localStorage`, switched via `setLanguage`, or updated via cross-tab `storage` events.
- `loadedLocaleCache` and `pendingLocaleLoads` deduplicate concurrent/repeated locale fetches. All `t`, `translateMessage`, `translateStatus`, `translateRole`, and `Intl` formatters continue to fall back to `en` until the requested locale chunk resolves.

### 2.2 Global Chatbot Dynamic & Route-Aware Loading
- Created `FloatingAiChatbotLoader.jsx` which inspects `usePathname()` and returns `null` on unsupported routes (`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/customer/*`, `/dataconnect-check`).
- On supported routes (`/admin/*`, `/dashboard/*`, `/shop/[slug]/*`, `/storefront-host`), `FloatingAiChatbot` is loaded asynchronously via `next/dynamic(..., { ssr: false })`, keeping the chatbot UI, history panel, and its `framer-motion` animations out of the root `/layout` bundle and completely unloaded on landing/auth pages.

### 2.3 Recharts Dynamic Imports
- Split `recharts` imports out of `src/components/ui/Charts.jsx` into `src/components/ui/ChartsImpl.jsx`.
- `ChartCard` and `CHART_PALETTE` remain lightweight in `Charts.jsx`, while `RevenueAreaChart`, `MultiSeriesBarChart`, `TrendLineChart`, `HorizontalMetricBarChart`, and `CategoryDonutChart` are wrapped in `next/dynamic(..., { ssr: false })` with `<ChartLoadingPlaceholder />` (`Skeleton`).
- Non-chart GST subroutes (`/dashboard/gst/itc`, `/dashboard/gst/returns`, etc.) no longer bundle `recharts` at all when charts are not rendered, and chart-rendering routes (`/dashboard`, `/dashboard/workspace`, `/dashboard/reports`, `/dashboard/gst`, `/dashboard/gst/reports`, `/admin/*`) load `recharts` asynchronously.

### 2.4 Duplicate API Request Fixes
- Fixed `useCallback` dependency feedback loops in `OffersLoyaltyClient.jsx`, `RewardsHubTab.jsx`, `AiContentClient.jsx`, and `B2bDashboardClient.jsx` where initial-mount fetches populated default form IDs (`adjustForm.customerId`, `walletForm.customerId`, `form.productId`, `dealerForm.customerId`, `ruleForm.scopeValue`) that were also listed in `useCallback` dependencies, causing `useEffect` to re-trigger a second initial fetch.
- Replaced those checks with functional state updates (`prev => prev.field ? prev : ...`) and removed the form-state fields from the `useCallback` dependency arrays while preserving search/filter/refresh behavior.

### 2.5 Removal of Artificial Initial Fetch Delays
- In all 10 reported modules (`PosTerminalClient`, `ProductManagementClient`, `InventoryManagementClient`, `PurchaseManagementClient`, `SupplierManagementClient`, `BranchManagementClient`, `EmployeeManagementClient`, `CustomerManagementClient`, `ExpenseManagementClient`, `BusinessSupportClient`), added `hasMountedRef` so the initial mount fetch executes immediately (0ms delay) instead of waiting 180–200ms inside `setTimeout`.
- Subsequent filter, search, and pagination changes continue to use the existing 180–200ms debounce timer.

---

## 3. Before / After Route Bundle Sizes

Measured directly from `.next/app-build-manifest.json` (uncompressed JS and CSS sizes per route entry):

| Route / Segment | Before JS (KB) | After JS (KB) | Delta JS | Before CSS (KB) | After CSS (KB) |
|---|---:|---:|---:|---:|---:|
| `/layout` (RootLayout, all routes) | 855.7 | **415.3** | **-440.4 KB (-51.5%)** | 177.2 | 177.2 |
| `/page` (Landing Page) | 918.2 | **645.4** | **-272.8 KB (-29.7%)** | 0.0 | 0.0 |
| `/login/page` | 971.6 | **699.0** | **-272.6 KB (-28.1%)** | 0.0 | 0.0 |
| `/customer/login/page` | 978.3 | **705.5** | **-272.8 KB (-27.9%)** | 0.0 | 0.0 |
| `/dashboard/layout` | 1,041.7 | **768.8** | **-272.9 KB (-26.2%)** | 5.7 | 5.7 |
| `/dashboard/page` | 1,580.6 | **802.5** | **-778.1 KB (-49.2%)** | 5.7 | 5.7 |
| `/dashboard/workspace/page` | 1,580.6 | **802.5** | **-778.1 KB (-49.2%)** | 5.7 | 5.7 |
| `/dashboard/reports/page` | 1,583.8 | **805.7** | **-778.1 KB (-49.1%)** | 5.7 | 5.7 |
| `/dashboard/gst/page` | 1,582.0 | **803.9** | **-778.1 KB (-49.2%)** | 5.7 | 5.7 |
| `/dashboard/gst/itc/page` | 1,582.0 | **803.9** | **-778.1 KB (-49.2%)** | 5.7 | 5.7 |
| `/dashboard/gst/returns/page` | 1,582.0 | **803.9** | **-778.1 KB (-49.2%)** | 5.7 | 5.7 |
| `/dashboard/pos/page` | 1,127.2 | **854.4** | **-272.8 KB (-24.2%)** | 5.7 | 5.7 |
| `/dashboard/offers/page` | 1,125.3 | **852.4** | **-272.9 KB (-24.3%)** | 5.7 | 5.7 |
| `/dashboard/b2b/page` | 1,062.6 | **789.6** | **-273.0 KB (-25.7%)** | 5.7 | 5.7 |
| `/dashboard/ai-content/page` | 1,053.5 | **780.6** | **-272.9 KB (-25.9%)** | 5.7 | 5.7 |
| `/dashboard/shop/page` | 743.8 | **471.0** | **-272.8 KB (-36.7%)** | 0.0 | 0.0 |
| `/shop/[businessSlug]/page` | 1,101.2 | **828.3** | **-272.9 KB (-24.8%)** | 66.2 | 66.2 |
| `/shop/[businessSlug]/cart/page` | 346.5 | 346.9 | +0.4 KB (+0.1%) | 0.0 | 0.0 |
| `/shop/[businessSlug]/product/[productId]/page` | 1,101.2 | **828.3** | **-272.9 KB (-24.8%)** | 66.2 | 66.2 |
| `/shop/[businessSlug]/account/page` | 1,137.1 | **864.2** | **-272.9 KB (-24.0%)** | 66.2 | 66.2 |

*Note: `First Load JS shared by all` reported by `next build` is `104 kB`.*

---

## 4. Build & Lint Results

- **`npm run lint` (`next lint`):** Exited with code `0` (0 errors; only pre-existing warnings in unrelated files).
- **`npm run build` (`next build`):** Exited with code `0`. Compiled successfully in `32.8s`, passed linting and type validity checks, and generated all static and dynamic routes.
- **TypeScript (`tsconfig.json`):** Not applicable (`tsconfig.json` is not present; project uses JavaScript/JSX with `jsconfig.json`).

---

## 5. Regression Test Results

### Verified (via `next start -p 8080` + `curl.exe`)
- `/` (`GET`): `HTTP 200`, TTFB `189.9 ms`, HTML `122,109 B` (baseline was `240.0 ms`, `122,484 B`).
- `/login` (`GET`): `HTTP 200`, TTFB `32.1 ms`, HTML `11,872 B`.
- `/customer/login` (`GET`): `HTTP 200`, TTFB `32.2 ms`, HTML `12,344 B`.
- `/dashboard` (`GET`, unauthenticated): `HTTP 307` redirect preserved, TTFB `7.7 ms`, `47 B`.

### Not Verified in Live Browser / Authenticated Session
- **Live Browser Checks (Language Switching, Chatbot Drawer Interaction, Dashboard/GST Chart Rendering, Network Duplicate-Request Inspection):** Not executed because Chrome DevTools remote debugging is unavailable in this environment (`DevToolsActivePort` ENOENT at `C:\Users\ELCOT\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`), and no authenticated Business Owner session was available for `/dashboard/*` routes.

---

## 6. Remaining Bottlenecks (Out of Phase 1 Scope)

1. **Zero SSR Data Hydration on `/dashboard/*`:** All 26 Business Owner modules still fetch initial data client-side via `useEffect` after hydration.
2. **Public Storefront `force-dynamic` & Full-Catalog `StoreFrame` Serialization:** `src/app/shop/[businessSlug]/layout.jsx` uses `force-dynamic` and `StoreFrame` serializes the full catalog into `Discovery.jsx` (`1,433` lines, static `framer-motion` + `firebase/auth`).
3. **Global Fonts (`177.2 KB` Root CSS / `1.72 MB` Media):** `src/app/layout.jsx` still imports 6 font families including 4 weights of `Noto Sans Malayalam`.
4. **Monolithic `ProtectedShell.jsx` (`1,326` lines):** Contributes to the `768.8 KB` `/dashboard/layout` JS bundle.
5. **Unbounded Report Query (`Q_ALL_REPORT_DATA`) & GST Hub Per-Route Refetching:** Backend report queries lack date/branch pushdown, and GST Hub subroutes re-fetch all 3 endpoints on navigation.
6. **Raw `<img>` Tags & POS Sequential Offer Validation:** Storefront and business catalog images bypass `next/image`, and POS offer validation runs sequentially in a `for...of` loop.

---

## 7. Optimizations Not Implemented & Why

- **`MotionProvider` removal from `RootLayout`:** Left intact in `src/app/layout.jsx` because `ProtectedShell`, `AuthShell`, landing sections, and `Discovery` rely on `MotionConfig reducedMotion="user"` for accessibility. Removing it from `RootLayout` without refactoring downstream `framer-motion` consumers risks breaking reduced-motion behavior.
- **Phase 2+ Architectural Changes (SSR hydration, `StoreFrame` split, font consolidation, `next/image` migration):** Deferred per Phase 1 scope to avoid risky layout/auth/storefront regressions.
