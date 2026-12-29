# VANIGA VALAGAM – CUSTOMER STOREFRONT UI/UX AUDIT REPORT

**Date:** 2026-12-29  
**Scope:** Customer-facing storefront website (`src/app/shop/[businessSlug]/**`, `src/app/customer/**`, `src/components/shop/**`, `src/components/storefront/**`)  
**Mode:** Inspection-only (no source code, backend logic, or database structures modified)

> [!NOTE]
> **Live Browser Audit Status:** Browser automation (`browser` subagent) attempted to connect to `http://localhost:8080` (dev server started on port 8080), but Chrome remote debugging was unavailable on this machine (`DevToolsActivePort` ENOENT). Therefore, all findings in this report are verified directly from static code inspection of the storefront routes, components, and styles. Responsive/visual runtime rendering in a live Chrome viewport was not executed.

---

## 1. Executive Summary

The Vaniga Valagam customer storefront currently exposes **Add to Cart**, **Buy Now / Checkout**, **Delivery / Shipping Quote**, and **Customer Orders** UI across multiple customer-facing components, even though the `/cart` and `/checkout` page routes themselves redirect back to `/shop/[businessSlug]`.

Key takeaways:
- **Prohibited Commerce UI Exposure (Critical):** `RetailShell.jsx`, `RetailProduct.jsx`, `PublicProductDetailClient.jsx`, `ProductCompareClient.jsx`, `CustomerAccountPages.jsx`, and `StorefrontFooter.jsx` still render cart drawers, "Add to Cart" / "Buy Now" buttons, "Check delivery" forms, "My Orders" drawers/tabs, and "Shipping Policy" links.
- **Preservation Readiness:** `cart/Content.jsx` and `checkout/Content.jsx` already exist alongside redirecting `page.jsx` files, making a centralized feature-flag approach (`NEXT_PUBLIC_ENABLE_STOREFRONT_COMMERCE` or `shop.features.commerceEnabled`) clean and non-destructive.
- **UX & Accessibility:** Core storefront pages are well-structured, but there are minor accessibility and UX gaps (e.g., decorative/empty `alt=""` on store logo in `CustomerAuthPages.jsx`, broken/dead-end cart & checkout links in `RetailShell.jsx` and `RetailProduct.jsx` that redirect back to `/shop/[businessSlug]` without user feedback).

---

## 2. Complete Storefront Route Inventory

### Public & Discovery Routes
- `/` (`src/app/page.jsx`) — Platform landing / discovery
- `/contact` (`src/app/contact/page.jsx`) — Platform contact
- `/partner` (`src/app/partner/page.jsx`) — Partner page
- `/privacy-policy` (`src/app/privacy-policy/page.jsx`) — Privacy policy
- `/terms` (`src/app/terms/page.jsx`) — Terms of service

### Customer Auth & Account Routes (Global)
- `/customer/login` (`src/app/customer/login/page.jsx`)
- `/customer/register` (`src/app/customer/register/page.jsx`)
- `/customer/forgot-password` (`src/app/customer/forgot-password/page.jsx`)
- `/customer/account` (`src/app/customer/account/page.jsx`)

### Shop Storefront Routes (`/shop/[businessSlug]`)
- `/shop/[businessSlug]` (`src/app/shop/[businessSlug]/page.jsx`) — Storefront home
- `/shop/[businessSlug]/product/[productId]` (`src/app/shop/[businessSlug]/product/[productId]/page.jsx`) — Product detail
- `/shop/[businessSlug]/compare` (`src/app/shop/[businessSlug]/compare/page.jsx`) — Product comparison
- `/shop/[businessSlug]/contact` (`src/app/shop/[businessSlug]/contact/page.jsx`) — Store contact
- `/shop/[businessSlug]/wholesale` (`src/app/shop/[businessSlug]/wholesale/page.jsx`) — B2B / Wholesale storefront
- `/shop/[businessSlug]/pages/[pageSlug]` (`src/app/shop/[businessSlug]/pages/[pageSlug]/page.jsx`) — Custom informational pages
- `/shop/[businessSlug]/cart` (`src/app/shop/[businessSlug]/cart/page.jsx`) — **Redirects** to `/shop/[businessSlug]` (`Content.jsx` preserved)
- `/shop/[businessSlug]/checkout` (`src/app/shop/[businessSlug]/checkout/page.jsx`) — **Redirects** to `/shop/[businessSlug]` (`Content.jsx` preserved)

### Shop Customer Account Routes (`/shop/[businessSlug]/account`)
- `/shop/[businessSlug]/account` (`src/app/shop/[businessSlug]/account/page.jsx`)
- `/shop/[businessSlug]/account/login` (`src/app/shop/[businessSlug]/account/login/page.jsx`)
- `/shop/[businessSlug]/account/register` (`src/app/shop/[businessSlug]/account/register/page.jsx`)
- `/shop/[businessSlug]/account/forgot-password` (`src/app/shop/[businessSlug]/account/forgot-password/page.jsx`)
- `/shop/[businessSlug]/account/orders` (`src/app/shop/[businessSlug]/account/orders/page.jsx`) — **Exposes Orders UI**
- `/shop/[businessSlug]/account/addresses` (`src/app/shop/[businessSlug]/account/addresses/page.jsx`) — **Exposes Delivery Address UI**
- `/shop/[businessSlug]/account/reservations` (`src/app/shop/[businessSlug]/account/reservations/page.jsx`)
- `/shop/[businessSlug]/account/returns` (`src/app/shop/[businessSlug]/account/returns/page.jsx`) — **Exposes Delivered Orders / Returns UI**
- `/shop/[businessSlug]/account/notifications` (`src/app/shop/[businessSlug]/account/notifications/page.jsx`)

---

## 3. Visual Issues

| Issue | Route | File / Component | Actual Problem | Expected Behavior | Recommended Solution | Severity |
|---|---|---|---|---|---|---|
| Dead-end commerce buttons | `/shop/[businessSlug]`, `/product/[productId]` | `src/components/shop/RetailShell.jsx`, `RetailProduct.jsx` | Cart drawer (`CartDrawerBody`) and "View Full Cart" / "Checkout →" buttons are rendered, but `/cart` and `/checkout` redirect back to `/shop/[businessSlug]`. | Storefront should not display non-functional commerce buttons. | Gate cart/checkout UI behind a feature flag. | High |
| Store logo empty alt | `/customer/login`, `/shop/[businessSlug]/account/login` | `src/components/shop/CustomerAuthPages.jsx` (L564) | `<img src={storeMeta.logoUrl} alt="" />` uses an empty alt attribute. | Meaningful alt text for store branding. | Set `alt={storeMeta.shopName || "Store logo"}`. | Low |

---

## 4. UX Issues

| Issue | Route | File / Component | Actual Problem | Expected Behavior | Recommended Solution | Severity |
|---|---|---|---|---|---|---|
| Confusing redirect on Cart/Checkout click | `/shop/[businessSlug]` | `src/components/shop/RetailShell.jsx` (L1215-1219), `RetailProduct.jsx` (L243-250) | Clicking "View Full Cart", "View cart", or "Buy Now" navigates to `/cart` or `/checkout`, which silently redirects to `/shop/[businessSlug]`. | Users should not be shown actions that loop them back to the homepage. | Hide Cart, Buy Now, and Checkout triggers when commerce is disabled. | Critical |
| Unnecessary delivery/shipping prompts | `/shop/[businessSlug]/product/[productId]` | `src/components/shop/PublicProductDetailClient.jsx` (L26-75, L348-358) | "Check delivery" pincode form and shipping quote lookup are shown when `shop.shipping.isShippingEnabled` is true. | Delivery/shipping UI must not appear on the current storefront. | Gate `<Delivery />` behind the storefront commerce feature flag. | High |

---

## 5. Responsive Issues

*Note: Live Chrome viewport testing (desktop 1440px, tablet 768px, mobile 375px) could not be executed because Chrome remote debugging (`DevToolsActivePort`) was not active.*

Code-level observation:
- `MobileFilterDrawer.jsx` and `BranchSelectionDrawer.jsx` are implemented for mobile filtering and branch selection.
- **Recommendation:** Once Chrome remote debugging is enabled, run a visual pass on `375x812` and `768x1024` to verify `ProductCompareClient.jsx` table/grid overflow and `RetailShell.jsx` header action wrapping.

---

## 6. Functional Issues

| Issue | Route | File / Component | Actual Problem | Expected Behavior | Recommended Solution | Severity |
|---|---|---|---|---|---|---|
| Cart state & stock warnings still active | `/shop/[businessSlug]` | `src/components/shop/RetailShell.jsx` (L282-305) | `usePublicCart()` runs branch-switch stock checks and shows cart item warnings even though checkout is disabled. | No cart state warnings should surface to customers. | Guard cart context effects with the commerce feature flag. | Medium |
| Direct access to `/account/orders` | `/shop/[businessSlug]/account/orders` | `src/app/shop/[businessSlug]/account/orders/page.jsx` | Route directly renders `<CustomerAccountView section="orders" />`. | Customer Orders should not be accessible on the storefront. | Redirect `/account/orders` to `/account` when commerce is disabled. | High |

---

## 7. Accessibility Issues

| Issue | Route | File / Component | Actual Problem | Expected Behavior | Recommended Solution | Severity |
|---|---|---|---|---|---|---|
| Empty alt text on store logo | `/customer/login`, `/shop/[businessSlug]/account/login` | `src/components/shop/CustomerAuthPages.jsx` (L564) | `<img src={storeMeta.logoUrl} alt="" />` | Screen readers should announce the store name. | Use `alt={storeMeta.shopName || "Store logo"}`. | Low |

---

## 8. Add to Cart / Delivery / Orders / Checkout Exposure Report

Every customer-facing location where prohibited commerce features are currently displayed:

1. **Add to Cart & Buy Now:**
   - `src/components/shop/RetailProduct.jsx` (L9, L184, L227-269): `Add to Cart` button, `Buy Now` button, `View cart ({count})`, `Update option for {count} in cart`, and `Stepper` quantity controls.
   - `src/components/shop/ProductCompareClient.jsx` (L21, L166-171): `Add to Cart` button on comparison cards.
2. **Cart Drawer & Header/Nav:**
   - `src/components/shop/RetailShell.jsx` (L31, L282-305, L564, L746, L806, L1124-1219): `CartDrawerBody`, `cartItemCount` badge, `View Full Cart` link, `Checkout →` link, and GST/shipping summary text.
3. **Delivery & Shipping:**
   - `src/components/shop/PublicProductDetailClient.jsx` (L26-75, L348-358): `Delivery` component ("Check delivery" pincode form calling `/shipping-quote`).
   - `src/components/shop/RetailShell.jsx` (L1078-1104): Delivery fee and "Pay on delivery" / estimated delivery text.
   - `src/components/shop/discovery/StorefrontFooter.jsx` (L55, L594): `Shipping Policy` link.
   - `src/components/shop/CustomerAccountPages.jsx` (L375, L549, L666, L986-1248): "Delivery Address" tab and checkout speed-up copy.
4. **Customer Orders & Returns:**
   - `src/components/shop/RetailShell.jsx` (L655-705, L978-979): `My Orders` drawer and navigation link to `/account/orders`.
   - `src/components/shop/CustomerAccountPages.jsx` (L228-248, L639-646, L705-718, L949-960): `My Orders` tab, order list, and eligible delivered orders in Returns.
   - `src/app/shop/[businessSlug]/account/orders/page.jsx`: Direct route rendering Orders view.

---

## 9. Future Feature Preservation Strategy

Do **not** delete any existing commerce code, APIs, or database models. Instead:

1. **Centralized Feature Flag:**
   Create a single helper (e.g., `src/lib/shop/features.js`):
   ```js
   export const STOREFRONT_FEATURES = {
     commerceEnabled: process.env.NEXT_PUBLIC_ENABLE_STOREFRONT_COMMERCE === "true",
   };
   ```
   (Default `false` in `.env` / production until ready to launch online ordering.)
2. **UI Gating:**
   Wrap Cart, Add to Cart, Buy Now, Checkout, Delivery/Shipping, and My Orders UI blocks in `STOREFRONT_FEATURES.commerceEnabled && (...)`.
3. **Route-Level Protection:**
   Keep `src/app/shop/[businessSlug]/cart/page.jsx` and `checkout/page.jsx` redirecting when `!STOREFRONT_FEATURES.commerceEnabled`, and add the same guard to `account/orders/page.jsx`.
4. **Backend & DB:**
   Leave all `/api/v1/public/shop/[businessSlug]/...` endpoints, `PublicCartContext.jsx`, and `cart/Content.jsx` / `checkout/Content.jsx` intact.

---

## 10. Recommended Improvements

1. Replace "Add to Cart" / "Buy Now" on product cards and detail pages with **Reserve at Store** (`ReserveAtStorePanel.jsx`, already implemented) and **Share on WhatsApp** / **Enquire** actions.
2. Replace "Delivery Address" in `CustomerAccountPages.jsx` with **Saved Address** / **Profile Details** when commerce is disabled.
3. Remove `Shipping Policy` from `StorefrontFooter.jsx` when commerce is disabled.

---

## 11. Priority-Based Implementation Plan

- **P0 (Immediate):** Add `STOREFRONT_FEATURES.commerceEnabled` flag and gate `RetailShell.jsx` (Cart drawer, My Orders, Delivery strip), `RetailProduct.jsx` (Add to Cart, Buy Now), `PublicProductDetailClient.jsx` (Delivery check), and `ProductCompareClient.jsx` (Add to Cart).
- **P1 (Short-term):** Gate `CustomerAccountPages.jsx` (My Orders tab, Delivery Address copy), `account/orders/page.jsx` redirect, and `StorefrontFooter.jsx` (Shipping Policy link).
- **P2 (Polish & Verification):** Fix `alt` text in `CustomerAuthPages.jsx`, then run a live Chrome DevTools responsive & accessibility audit across `1440px`, `768px`, and `375px` viewports.
