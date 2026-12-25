# VANIGA VALAGAM — PHASE 1 CLOSURE & FRESH GARDEN STOREFRONT PERFORMANCE REPORT

**Browser:** Microsoft Edge `Edg/159.0.4402.78` (via Edge DevTools Protocol / CDP)  
**Target Server:** `http://localhost:8080` (`next start -p 8080`)  
**Verified Storefront:** `http://localhost:8080/shop/fresh-garden-vegetables`  
**Previous Reports:** `VANIGA_VALAGAM_PERFORMANCE_PHASE_1_REPORT.md`, `VANIGA_VALAGAM_PHASE_1_EDGE_REGRESSION_REPORT.md`

---

## 1. Final Classification

**PARTIALLY VERIFIED**

- **Storefront Optimization & Verification (`fresh-garden-vegetables`):** **PASS** — Storefront home, product listing (`16` products), categories (`6`), search (`Tomato` → `1` match), product detail (`/product/0345704209114dd5aaa362dac42a6ef6`), cart/checkout redirects, contact, and customer login all loaded with **0 console errors** and **0 failed requests**. Uncompressed `/shop/[businessSlug]/page` JS dropped from `828.3 KB` to **`617.4 KB`** (`-210.9 KB` / `-25.5%`; `-43.9%` vs original `1,101.2 KB` audit baseline), and `next build` First Load JS dropped from `261 kB` to **`194 kB`**.
- **Part B Remaining Phase 1 Tests:**
  - **Main Dashboard (`/dashboard`) Skeleton:** **PASS** — Completed in `4,035 ms` (`skeletons: 0`, `textLen: 1,175`); not stuck, simply awaiting Data Connect `/api/v1/dashboard` (`5` API calls).
  - **GST Tax Rates (`/dashboard/gst/tax-rates`):** **PASS** — Completed in `809 ms` (`textLen: 1,243`, `skeletons: 0`).
  - **Recharts Actual Rendering:** **BLOCKED** — `skeletons: 0` on `/dashboard`, `/dashboard/workspace`, `/dashboard/reports`, `/dashboard/gst`, `/dashboard/gst/reports`, with 0 errors, but `svg.recharts-surface` count = `0` because the test business has no chartable transaction data (empty states displayed).
  - **RewardsHubTab:** **BLOCKED** — `"Wallet, Tiers & Gift Cards"` tab button was not present/rendered in DOM within 10s on `/dashboard/offers` in the Edge session.

---

## 2. Correct Storefront Verification (`fresh-garden-vegetables`)

- **URL:** `http://localhost:8080/shop/fresh-garden-vegetables`
- **Title & Branding:** `Fresh Garden Vegetables | Storefront` (`"Farm-Fresh Daily Vegetables • Direct from Local Tamil Nadu Farmers • Free Delivery Above ₹299"`)
- **Catalog & Categories:** `16` published products rendered, `6` category controls, product images from `images.unsplash.com`, **0 console errors**, **0 failed requests**.
- **Search:** Typing `Tomato` into `input[type="search"]` filtered `16` products down to `1` matching product.

---

## 3. Before / After Storefront Performance Measurements

### 3.1 Build Bundle Sizes (`.next/app-build-manifest.json` & `next build`)

| Route | Phase 1 Pre-Storefront Opt (KB) | After Storefront Opt (KB) | Delta | `next build` First Load JS |
|---|---:|---:|---:|---:|
| `/shop/[businessSlug]/page` | 828.3 | **617.4** | **-210.9 KB (-25.5%)** | 261 kB → **194 kB** |
| `/shop/[businessSlug]/product/[productId]/page` | 828.3 | **617.4** | **-210.9 KB (-25.5%)** | 261 kB → **194 kB** |
| `/shop/[businessSlug]/contact/page` | — | — | — | **196 kB** |

### 3.2 Live Edge Measurements (`http://localhost:8080/shop/fresh-garden-vegetables`)

| Route | Metric | Before Optimization | After Optimization |
|---|---|---:|---:|
| **Store Home** (`/shop/fresh-garden-vegetables`) | TTFB | 312 ms | 354 ms |
| | JS Transferred | 2,687.2 KB | **237.7 KB** |
| | CSS Transferred | 43.7 KB | **39.9 KB** |
| | FCP / LCP | 1,360 ms / 1,612 ms | `null` (post-nav cached/observer) |
| | API Count / Failed | 0 / 0 | 0 / 0 |
| **Product Detail** (`/product/0345704209114dd5aaa362dac42a6ef6`) | TTFB / JS Transferred | — | **25 ms / 297.8 KB** |
| **Cart** (`/cart` → redirects to Store Home) | TTFB / JS Transferred | 353 ms / 2,687.2 KB | **17 ms / 233.9 KB** |
| **Checkout** (`/checkout` → redirects to Store Home) | TTFB / JS Transferred | 292 ms / 4,037.0 KB | **22 ms / 233.9 KB** |
| **Contact** (`/contact`) | TTFB / JS Transferred | 298 ms / 4,045.8 KB | **24 ms / 235.6 KB** |
| **Customer Login** (`/account/login`) | TTFB / JS Transferred | 6,633 ms / 4,119.7 KB | **21 ms / 293.3 KB** |

---

## 4. Files Modified & Exact Optimizations Implemented

1. **`next.config.mjs`**: Added `images.remotePatterns: [{ protocol: "https", hostname: "**" }]` while preserving `formats: ["image/avif", "image/webp"]`.
2. **`src/components/shop/StoreFrame.jsx`**:
   - Skipped `getGlobalPickupPolicy()`, `getBusinessPickupSettings()`, and `checkPickupEntitlement()` calls on non-catalog routes (`!home && !detail`).
   - Passed `products = []` on non-catalog routes (`/contact`, `/pages/*`, `/account/*`) and filtered `products` to only the single active product (`p.id === detail`) on `/product/[productId]`, eliminating full-catalog RSC serialization outside Store Home.
   - Preserved `force-dynamic`, `shopper()` per-request auth/wishlist, and live price/stock freshness.
3. **`src/components/shop/discovery/Discovery.jsx`**:
   - Removed static `framer-motion` import (`AnimatePresence`, `MotionConfig`, `motion`) and replaced with CSS transitions (`transition-opacity`, `hover:-translate-y-0.5`).
   - Converted static `firebase/auth` (`signOut`, `getCustomerFirebaseAuth`) imports to dynamic `import()` inside `handleLogout()`.
   - Lazy-loaded `LogoutConfirmationDialog`, `Nearby`, and `ReserveAtStorePanel` via `next/dynamic(..., { ssr: false })` and gated `LogoutConfirmationDialog` on `logoutOpen`.
   - Replaced raw product `<img>` tags in `photo(p, eager)` with `next/image` (`fill`, responsive `sizes`, `priority={eager}`) for `https://` and `/` URLs.

---

## 5. Part B Remaining Phase 1 Test Results

| Test | Route | Status | Evidence |
|---|---|---|---|
| **Main Dashboard Skeleton** | `/dashboard` | **PASS** | Settled in `4,035 ms` (`textLen: 1,175`, `skeletons: 0`, `5` API calls, `0` console/network errors). Previous 2.6s/8s check simply caught `/api/v1/dashboard` (`Q_ALL_REPORT_DATA`) in flight. |
| **GST Tax Rates** | `/dashboard/gst/tax-rates` | **PASS** | Settled in `809 ms` (`textLen: 1,243`, `skeletons: 0`, `0` console/network errors). |
| **Recharts Actual Rendering** | `/dashboard`, `/workspace`, `/reports`, `/gst`, `/gst/reports` | **BLOCKED** | All 5 routes cleared skeletons (`skeletons: 0`) with 0 errors, but `svg.recharts-surface` = `0` due to empty transaction data in the test business. |
| **RewardsHubTab** | `/dashboard/offers` | **BLOCKED** | `"Wallet, Tiers & Gift Cards"` tab button was not present/rendered in DOM within 10s in the Edge session. |

---

## 6. Storefront Route-by-Route Results

| Route | Status | Text Len | Images | Console Errors | Failed Requests |
|---|---|---:|---:|---:|---:|
| `/shop/fresh-garden-vegetables` | **PASS** | 4,839 | 19 DOM imgs | 0 | 0 |
| `/shop/fresh-garden-vegetables/product/0345704209114dd5aaa362dac42a6ef6` | **PASS** | 1,842 | 3 DOM imgs | 0 | 0 |
| `/shop/fresh-garden-vegetables/cart` | **PASS** (redirect) | 4,839 | 19 | 0 | 0 |
| `/shop/fresh-garden-vegetables/checkout` | **PASS** (redirect) | 4,839 | 19 | 0 | 0 |
| `/shop/fresh-garden-vegetables/contact` | **PASS** | 1,766 | 2 | 0 | 0 |
| `/shop/fresh-garden-vegetables/account/login` | **PASS** | 1,501 | 3 | 0 | 0 |
| Custom Pages (`/pages/*`) | **BLOCKED** | — | — | — | — (no custom page links published on `fresh-garden-vegetables`) |

---

## 7. Lint, Build, Console & Regression Summary

- **`npm run lint`:** Exited `0` (0 errors).
- **`npm run build`:** Exited `0` (compiled in `30.0s`, 0 errors).
- **Console Errors & Failed Requests:** `0` across all tested storefront and dashboard routes.
- **Regressions Introduced:** None observed.
- **Recommendation:** Storefront optimizations are verified and production-built; only `Recharts` SVG rendering (needs seeded sales data), `RewardsHubTab` live click, and custom pages (none published on `fresh-garden-vegetables`) remain unexecuted/blocked. Ready for user review before Phase 2.
