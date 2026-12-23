# VANIGA VALAGAM — REAL-TIME BUSINESS QA MASTER REPORT
## Prompt 0: Complete Business Owner & Business Staff Module & Sub-Module Discovery

> **Mode:** READ-ONLY Discovery Only (No source code modified, no accounts created, no DB writes, no tests executed)
> **Discovery Date:** 2026-12-23
> **Workspace:** `d:\vaniga valagam`
> **Stack:** Next.js 15.3 (App Router) · React 19 · Tailwind CSS v4 · Firebase Auth · Firebase Data Connect (PostgreSQL / GraphQL) · Gemini AI (`@google/genai`) · Razorpay / Mock Payments · Leaflet · Recharts

---

## 1. Project Discovery Summary

| Metric | Count |
|---|---|
| Total Business Owner Modules (`BUSINESS_OWNER` nav items) | **26** |
| Total Business Admin Modules (`BUSINESS_ADMIN` nav items) | **26** |
| Total Branch Manager Modules (`BRANCH_MANAGER` nav items) | **23** |
| Total Business Staff Modules (Max Staff Role: `SALES_STAFF` / `EMPLOYEE`) | **10** (9 for `CASHIER`*) |
| Total Unique Sub-Modules (pages, nested tabs, detail views, shell) | **94** |
| Total Cataloged Operations | **214** |
| Total Individual QA Prompts Required | **94** (`P2-001` to `P2-094`) |
| Total Internal Business API Route Files (excl. admin, public, customer-auth) | **115** |
| Total Dashboard Route Files (`src/app/dashboard/**/page.jsx`) | **46** |
| Total Data Connect Tables (core schema + storefront schema) | **64** (61 + 3) |

*\*Note on Staff Support access:* `CASHIER`, `SALES_STAFF`, and `EMPLOYEE` are listed in `roles` for `/dashboard/support` in `src/lib/auth/rbac.js`, but `ROLE_DEFAULT_PERMISSIONS` does **not** grant them `support:read`. Therefore, by default, `CASHIER` sees **9** nav modules and `SALES_STAFF`/`EMPLOYEE` see **10** nav modules unless explicitly granted `support:read` via the Role Module Permission matrix.

---

## 2. Strict Testing Scope

### INCLUDED
- Business Owner dashboard (`/dashboard`) and all Business Owner modules/sub-modules.
- Business Admin (`BUSINESS_ADMIN`) and Branch Manager (`BRANCH_MANAGER`) accessible business modules/sub-modules.
- Business Staff dashboard (`/dashboard/workspace`) and all Staff-accessible modules/sub-modules (`CASHIER`, `SALES_STAFF`, `EMPLOYEE`).
- All nested routes, dynamic `[id]` detail pages, tab views, drawers, modals, and operation screens under `src/app/dashboard/**` and `src/components/**` (business scope).
- Internal APIs under `/api/v1/**` (excluding `/api/v1/admin/**`, `/api/v1/public/**`, and `/api/v1/customer-auth/**`).
- Backend services in `src/lib/**` (excluding `src/lib/admin/**` and public storefront helpers) and associated Data Connect PostgreSQL entities.
- Shared protected shell (`ProtectedShell.jsx`), command palette, workspace/branch switcher, header notification bell, announcement banners, and floating AI chatbot (`FloatingAiChatbot.jsx`).

### COMPLETELY EXCLUDED (Not Inspected for QA Inventory)
- Super Admin dashboard and all Super Admin modules (`/admin/**`, `/api/v1/admin/**`, `src/components/admin/**`).
- Customer-facing public storefront (`/shop/[businessSlug]/**`, `/storefront-host/**`, `src/components/storefront/**`, public `src/components/shop/Public*`, `Retail*`, `Cart*`, `Checkout*`).
- Public storefront APIs (`/api/v1/public/**`, `/api/v1/customer-auth/**`).
- Public marketing/legal pages (`/`, `/about`, `/partner`, `/privacy-policy`, `/terms`, `/dataconnect-check`).

---

## 3. Discovery Findings & Architecture Observations

1. **Navigation Grouping Gap (`ProtectedShell.jsx`):**
   - `src/lib/auth/rbac.js` defines **26** dashboard entries in `NAVIGATION_ITEMS`.
   - `NAV_GROUPS` in `src/components/auth/ProtectedShell.jsx` explicitly places **19** of those hrefs into named sidebar groups (*Retail & Operations*, *Online Store*, *Catalog & Inventory*, *Finance & Analytics*, *Administration*).
   - The remaining **7** routes (`/dashboard/hr`, `/dashboard/b2b`, `/dashboard/khata`, `/dashboard/pickup`, `/dashboard/accounting`, `/dashboard/ai-insights`, `/dashboard/ai-content`) fall through into the fallback `"Workspace"` sidebar group without dedicated entries in `NAV_ICON_MAP` or `HREF_LABEL_KEYS`.
2. **Feature-Flag Gating (`PlatformConfig`):**
   - Six newer business suites persist their state in `platform_configs` (`PlatformConfig` table) via `platformConfigStore.js` and are gated by `isPlatformFeatureEnabledForBusiness`:
     - `ADVANCED_ACCOUNTING_ERP` (`/dashboard/accounting`)
     - `HR_PAYROLL_SUITE` (`/dashboard/hr`)
     - `B2B_WHOLESALE_PORTAL` (`/dashboard/b2b`)
     - `KHATA_LEDGER` (`/dashboard/khata`)
     - `STORE_PICKUP_RESERVATION` (`/dashboard/pickup`)
     - `LOYALTY_WALLET_SUITE` (`/dashboard/offers` → Rewards Hub tab)
   - Online Shop (`/dashboard/shop`) is gated by subscription entitlement `ONLINE_SHOP`.
3. **Permission Mismatch on Staff Support Route:**
   - `/dashboard/support` includes `CASHIER`, `SALES_STAFF`, and `EMPLOYEE` in `allowedRoles`, but omits `support:read` from their `ROLE_DEFAULT_PERMISSIONS`, hiding the module by default.
4. **Embedded Cross-Module Tabs:**
   - `OffersLoyaltyClient.jsx` embeds `StoreOffersTab`, `StoreCouponsTab`, and `RewardsHubTab`.
   - `NotificationsClient.jsx` embeds `StoreNotificationsTab` and `MessagingEngineTab`.
   - `PosTerminalClient.jsx` embeds `PosGstInvoiceView` and `PosReservationVerifyModal` (calling `/api/v1/pickup/actions` and `/api/v1/khata/accounts/[customerId]`).
5. **Preserved Existing File:**
   - An older report `VANIGA_VALAGAM_MASTER_BUSINESS_QA_REPORT.md` exists in the workspace root and was intentionally preserved untouched.

---

## 4. Complete Module Inventory (26 Business Modules)

| Module ID | Module | Route | Owner | Admin | Branch Mgr | Cashier | Sales/Emp | Key Dependencies |
|---|---|---|---|---|---|---|---|---|
| MOD-01 | Business Dashboard | `/dashboard` | Yes | Yes | No* | No | No | Sales, Purchases, Expenses, Inventory, CRM, Branches |
| MOD-02 | Staff Workspace & Shell | `/dashboard/workspace` | Yes | Yes | Yes | Yes | Yes | Auth Session, RBAC, Branches, Notifications, AI Chat |
| MOD-03 | POS & Sales | `/dashboard/pos` | Yes | Yes | Yes | Yes | Yes | Products, Inventory, CRM, Offers, Loyalty, Khata, Pickup, GST |
| MOD-04 | Customer CRM | `/dashboard/customers` | Yes | Yes | Yes | Yes | Yes | Branches, Sales, Online Orders, Loyalty |
| MOD-05 | Digital Khata | `/dashboard/khata` | Yes | Yes | Yes | Yes | Yes | CRM, POS, Feature Flag (`KHATA_LEDGER`) |
| MOD-06 | Store Pickup & Reservations | `/dashboard/pickup` | Yes | Yes | Yes | Yes | Yes | Inventory, POS, Branches, Feature Flag (`STORE_PICKUP_RESERVATION`) |
| MOD-07 | Product Management | `/dashboard/products` | Yes | Yes | Yes | Yes | Yes | Branches, GST/HSN, Inventory |
| MOD-08 | Inventory Management | `/dashboard/inventory` | Yes | Yes | Yes | Yes | Yes | Products, Branches, Purchases, POS |
| MOD-09 | Supplier Management | `/dashboard/suppliers` | Yes | Yes | Yes | No | No | Branches, Purchases |
| MOD-10 | Purchase Management | `/dashboard/purchases` | Yes | Yes | Yes | No | No | Suppliers, Products, Inventory, GST ITC |
| MOD-11 | B2B Wholesale | `/dashboard/b2b` | Yes | Yes | Yes | No | No | Products, CRM, PDF Gen, Feature Flag (`B2B_WHOLESALE_PORTAL`) |
| MOD-12 | Online Shop Management | `/dashboard/shop` | Yes | Yes | Yes | No | Yes | Products, Categories, Inventory, Orders, Subscription (`ONLINE_SHOP`) |
| MOD-13 | Offers & Loyalty | `/dashboard/offers` | Yes | Yes | Yes | No | No | Products, Categories, CRM, POS, Online Shop, `LOYALTY_WALLET_SUITE` |
| MOD-14 | Expense Management | `/dashboard/expenses` | Yes | Yes | Yes | No | No | Branches, User Profiles |
| MOD-15 | GST & Compliance | `/dashboard/gst` | Yes | Yes | Yes | No | No | Business, Branches, Products, POS, Purchases, ITC |
| MOD-16 | Accounting & ERP | `/dashboard/accounting` | Yes | Yes | Yes | No | No | Sales, Purchases, Expenses, Feature Flag (`ADVANCED_ACCOUNTING_ERP`) |
| MOD-17 | Reports & Analytics | `/dashboard/reports` | Yes | Yes | Yes | No | No | Sales, Purchases, Inventory, Expenses, Online Shop |
| MOD-18 | AI Intelligence | `/dashboard/ai-insights` | Yes | Yes | Yes | No | No | Gemini AI, Sales, Inventory, CRM |
| MOD-19 | AI Content Studio | `/dashboard/ai-content` | Yes | Yes | Yes | No | No | Gemini AI, Products |
| MOD-20 | Business Management | `/dashboard/business` | Yes | Yes** | No | No | No | Business Profile, GST Registrations |
| MOD-21 | Branch Management | `/dashboard/branch` | Yes | Yes | Yes | No | No | Business, Geocoding, GST Registrations, Subscription Quotas |
| MOD-22 | Employee Management | `/dashboard/employees` | Yes | Yes | Yes | No | No | Branches, Roles, Subscription Quotas |
| MOD-23 | HR, Attendance & Payroll | `/dashboard/hr` | Yes | Yes | Yes | Yes | Yes | Employees, Branches, POS Cash Drawer, Feature Flag (`HR_PAYROLL_SUITE`) |
| MOD-24 | Notifications & Messaging | `/dashboard/notifications` | Yes | Yes | Yes | Yes | Yes | Store Notifications, WhatsApp/SMS Engine, User Preferences |
| MOD-25 | Subscription & Billing | `/dashboard/subscription` | Yes | Yes** | No | No | No | Razorpay/Mock Payments, Subscription Plans, Invoices |
| MOD-26 | Business Support | `/dashboard/support` | Yes | Yes | Yes | Def. No*** | Def. No*** | Support Attachments, Support Tickets |

*\*`BRANCH_MANAGER` default route is `/dashboard/branch`; `/dashboard` is restricted to `BUSINESS_OWNER` and `BUSINESS_ADMIN`.*
*\*\*`BUSINESS_ADMIN` has read access (`business:read`, `subscription:read`) but lacks `business:write` and `subscription:manage`.*
*\*\*\*Requires `support:read` permission (not in default Staff permission set).*

---

## 5. Complete Sub-Module Inventory (94 Unique Sub-Modules)

| Module ID | Module | Sub-module ID | Sub-module | Owner Access | Staff Access | Route | Operations | APIs | Database Entities | Dependencies |
|---|---|---|---|---|---|---|---|---|---|---|
| MOD-01 | Business Dashboard | SUB-001 | Business Dashboard Overview | Full | None | `/dashboard` | View KPIs, date presets, branch/category filter, refresh, quick Open POS | `GET /api/v1/dashboard` | `SaleOrder`, `PurchaseOrder`, `Expense`, `InventoryItem`, `Customer`, `Branch`, `ProductCategory` | MOD-03, MOD-04, MOD-08, MOD-10, MOD-14 |
| MOD-02 | Staff Workspace & Shell | SUB-002 | Staff Workspace Dashboard | Full | Full (branch-scoped) | `/dashboard/workspace` | View role-scoped KPIs, date presets, refresh | `GET /api/v1/dashboard` | `SaleOrder`, `InventoryItem`, `Customer`, `Branch` | MOD-03, MOD-04, MOD-08 |
| MOD-02 | Staff Workspace & Shell | SUB-003 | Protected Shell & Global Navigation | Full | Full (role-filtered) | All `/dashboard/*` | Navigate sidebar, Command Palette (`Ctrl+K`), switch workspace/branch, bell notifications, language prefs, banners, AI chatbot, logout | `POST /api/v1/auth/logout`, `POST /api/v1/auth/switch-branch`, `GET /api/v1/workspace`, `POST /api/v1/workspace/switch`, `GET /api/v1/announcements/active`, `POST /api/v1/announcements/[announcementId]/dismiss`, `GET/POST/DELETE /api/v1/ai/chat`, `GET /api/v1/notifications` | `UserSessionRecord`, `BusinessMembership`, `PlatformAnnouncement`, `AnnouncementDismissal`, `Notification`, `AiConversation`, `AiMessage` | Auth, RBAC, MOD-24 |
| MOD-03 | POS & Sales | SUB-004 | POS Billing Terminal | Full | Full (assigned branch) | `/dashboard/pos` (`pos` tab) | Product search/add, cart qty/discount, quote calculation, offer validate, loyalty redeem, split payment (Cash/Card/UPI/Bank/Khata), pickup verify modal, complete sale, GST invoice view | `POST /api/v1/pos/quote`, `POST /api/v1/sales`, `POST /api/v1/offers/validate`, `GET /api/v1/khata/accounts/[customerId]`, `POST /api/v1/pickup/actions` | `SaleOrder`, `SaleItem`, `SalePayment`, `InventoryItem`, `StockMovement`, `Customer`, `LoyaltyTransaction`, `PlatformConfig` | MOD-04, MOD-05, MOD-06, MOD-07, MOD-08, MOD-13, MOD-15 |
| MOD-03 | POS & Sales | SUB-005 | Sales History & Returns | Full | View / Branch Mgr+ Refund | `/dashboard/pos` (`sales` tab) | List/search sales, view invoice, download/print GST invoice, process sales return & refund | `GET /api/v1/sales`, `GET/PATCH /api/v1/sales/[saleId]`, `GET /api/v1/sales/[saleId]/invoice`, `POST /api/v1/sales/[saleId]/returns` | `SaleOrder`, `SaleItem`, `SaleReturn`, `SalePayment`, `StockMovement`, `GstNote` | MOD-08, MOD-15 |
| MOD-04 | Customer CRM | SUB-006 | Customer Directory | Full | Full (create/edit, no delete) | `/dashboard/customers` | List, search, filter (segment/branch/status), create, edit, deactivate customer | `GET/POST /api/v1/customers`, `GET/PATCH /api/v1/customers/[customerId]` | `Customer`, `Branch` | MOD-21 |
| MOD-04 | Customer CRM | SUB-007 | Customer Detail & History | Full | Full (branch-scoped) | `/dashboard/customers/[customerId]` | View profile, loyalty tier/points, POS & online order history, edit customer | `GET/PATCH /api/v1/customers/[customerId]` | `Customer`, `SaleOrder`, `SaleItem`, `LoyaltyTransaction` | MOD-03, MOD-12, MOD-13 |
| MOD-05 | Digital Khata | SUB-008 | Digital Khata Ledger & Credit | Full | View / Record Payment | `/dashboard/khata` | View overview, search accounts, update credit limit, record payment/adjustment, reverse entry, download statement, reminder scan, settings | `GET/PATCH /api/v1/khata`, `GET/PATCH /api/v1/khata/accounts/[customerId]`, `GET /api/v1/khata/accounts/[customerId]/statement`, `POST /api/v1/khata/transactions` | `PlatformConfig` (Khata store), `Customer`, `PlatformAuditLog` | MOD-03, MOD-04 |
| MOD-06 | Store Pickup | SUB-009 | Store Pickup Reservation Queue | Full | Full (branch-scoped) | `/dashboard/pickup` | View queue, filter status, verify code/OTP, transition status, cancel, convert to POS sale, update pickup policy | `GET/PATCH /api/v1/pickup`, `POST /api/v1/pickup/actions` | `PlatformConfig` (Pickup store), `InventoryItem`, `SaleOrder`, `PlatformAuditLog` | MOD-03, MOD-08, MOD-21 |
| MOD-07 | Product Management | SUB-010 | Product Catalog | Full | View (`inventory:read`) | `/dashboard/products` (`products` tab) | List, search, filter, create simple/variant product, edit, HSN/tax config, deactivate/reactivate | `GET/POST /api/v1/products`, `GET/PATCH /api/v1/products/[productId]` | `Product`, `ProductCategory`, `Branch` | MOD-15, MOD-21 |
| MOD-07 | Product Management | SUB-011 | Product Categories | Full | View (`inventory:read`) | `/dashboard/products` (`categories` tab) | List, create, edit, activate/deactivate categories | `GET/POST /api/v1/products/categories`, `PATCH /api/v1/products/categories/[categoryId]` | `ProductCategory` | MOD-07 |
| MOD-07 | Product Management | SUB-012 | Product Detail Page | Full | View (`inventory:read`) | `/dashboard/products/[productId]` | View specs, pricing, tax info, stock summary, edit | `GET/PATCH /api/v1/products/[productId]` | `Product`, `InventoryItem`, `ProductCategory` | MOD-08 |
| MOD-08 | Inventory Management | SUB-013 | Stock Overview & Adjustments | Full | View (`inventory:read`) | `/dashboard/inventory` (`overview` tab) | List branch stock, low-stock filter, search, manual stock adjustment (add/remove/set) | `GET /api/v1/inventory`, `POST /api/v1/inventory/adjustments` | `InventoryItem`, `StockMovement`, `Product`, `Branch` | MOD-07, MOD-21 |
| MOD-08 | Inventory Management | SUB-014 | Inter-Branch Stock Transfers | Full | View (`inventory:read`) | `/dashboard/inventory` (`transfers` tab) | List transfers, create transfer request, confirm/cancel transfer | `GET/POST /api/v1/inventory/transfers`, `PATCH /api/v1/inventory/transfers/[transferId]` | `StockTransfer`, `InventoryItem`, `StockMovement`, `Branch` | MOD-07, MOD-21 |
| MOD-08 | Inventory Management | SUB-015 | Stock Movement History | Full | View (`inventory:read`) | `/dashboard/inventory` (`history` tab) | View audit trail, filter by branch/product/type | `GET /api/v1/inventory/history` | `StockMovement`, `Product`, `Branch`, `UserProfile` | MOD-07, MOD-08 |
| MOD-09 | Supplier Management | SUB-016 | Supplier Directory | Full | None | `/dashboard/suppliers` | List, search, create, edit, deactivate supplier | `GET/POST /api/v1/suppliers`, `GET/PATCH /api/v1/suppliers/[supplierId]` | `Supplier`, `Branch` | MOD-21 |
| MOD-09 | Supplier Management | SUB-017 | Supplier Detail Page | Full | None | `/dashboard/suppliers/[supplierId]` | View profile, outstanding amount, purchase history, edit | `GET/PATCH /api/v1/suppliers/[supplierId]` | `Supplier`, `PurchaseOrder` | MOD-10 |
| MOD-10 | Purchase Management | SUB-018 | Purchase Orders List & Create | Full | None | `/dashboard/purchases` | List, search, filter POs, create draft PO with line items & GST | `GET/POST /api/v1/purchases` | `PurchaseOrder`, `PurchaseItem`, `Supplier`, `Product` | MOD-07, MOD-09, MOD-21 |
| MOD-10 | Purchase Management | SUB-019 | Purchase Detail, Receive & Pay | Full | None | `/dashboard/purchases/[purchaseId]` | View PO, approve/update status, receive stock (idempotent), record supplier payment | `GET/PATCH /api/v1/purchases/[purchaseId]`, `POST /api/v1/purchases/[purchaseId]/receive`, `POST /api/v1/purchases/[purchaseId]/payments` | `PurchaseOrder`, `PurchaseItem`, `PurchaseReceipt`, `SupplierPayment`, `InventoryItem`, `StockMovement`, `GstItcEntry` | MOD-08, MOD-09, MOD-15 |
| MOD-11 | B2B Wholesale | SUB-020 | B2B Dealers | Full | None | `/dashboard/b2b` (`DEALERS` tab) | List, create/update dealer accounts, credit terms | `GET/POST /api/v1/b2b` | `PlatformConfig` (B2B store), `Customer` | MOD-04 |
| MOD-11 | B2B Wholesale | SUB-021 | B2B MOQ & Wholesale Pricing | Full | None | `/dashboard/b2b` (`PRICING` tab) | List, create/update MOQ & tiered pricing rules | `GET/POST /api/v1/b2b` | `PlatformConfig` (B2B store), `Product` | MOD-07 |
| MOD-11 | B2B Wholesale | SUB-022 | B2B Quotations & PDF | Full | None | `/dashboard/b2b` (`QUOTATIONS` tab) | Create quotation, update status, download quotation PDF | `GET/POST /api/v1/b2b`, `GET /api/v1/b2b/quotations/[quotationId]/pdf` | `PlatformConfig` (B2B store), `Product`, `Customer` | MOD-07, MOD-11 |
| MOD-11 | B2B Wholesale | SUB-023 | B2B Bulk Orders | Full | None | `/dashboard/b2b` (`ORDERS` tab) | Create bulk order, update fulfillment/order status | `GET/POST /api/v1/b2b` | `PlatformConfig` (B2B store), `Product`, `Customer` | MOD-07, MOD-11 |
| MOD-12 | Online Shop | SUB-024 | Storefront Dashboard | Full | Sales/Emp View | `/dashboard/shop` (`dashboard` tab) | View storefront KPIs, timeframe presets (`today`/`7d`/`30d`/`all`) | `GET /api/v1/shop/dashboard` | `OnlineShop`, `SaleOrder`, `Product` | MOD-12 |
| MOD-12 | Online Shop | SUB-025 | Shop Settings | Full | None (Settings perm) | `/dashboard/shop` (`settings` tab) | Create/update shop profile, slug, fulfillment branch, publish/unpublish | `GET/POST/PATCH /api/v1/shop`, `POST /api/v1/shop/banners/upload` | `OnlineShop`, `Branch` | MOD-21, MOD-25 |
| MOD-12 | Online Shop | SUB-026 | Store Design & Theme Builder | Full | None (Settings perm) | `/dashboard/shop` (`design` tab) | Customize theme, branding, typography, header/footer, cards/buttons, homepage sections, responsive preview | `GET/PATCH /api/v1/shop/design`, `POST /api/v1/shop/banners/upload` | `OnlineShop` | MOD-12 |
| MOD-12 | Online Shop | SUB-027 | Store Banners | Full | None (Settings perm) | `/dashboard/shop` (`banners` tab) | List, upload image, create, edit, reorder, delete banners | `GET/POST/PATCH /api/v1/shop/banners`, `PATCH/DELETE /api/v1/shop/banners/[bannerId]`, `POST /api/v1/shop/banners/upload` | `OnlineShop` | MOD-12 |
| MOD-12 | Online Shop | SUB-028 | Store Categories | Full | None (Cat perm) | `/dashboard/shop` (`categories` tab) | List, upload image, create, edit, reorder, delete storefront categories | `GET/POST/PATCH /api/v1/shop/categories`, `PATCH/DELETE /api/v1/shop/categories/[categoryId]` | `OnlineShop`, `ProductCategory` | MOD-07 |
| MOD-12 | Online Shop | SUB-029 | Store Pages | Full | None (Settings perm) | `/dashboard/shop` (`pages` tab) | List, create, edit, toggle publish, delete CMS pages | `GET/POST/PATCH /api/v1/shop/pages`, `PATCH/DELETE /api/v1/shop/pages/[pageId]` | `OnlineShop` | MOD-12 |
| MOD-12 | Online Shop | SUB-030 | Store Product Publishing | Full | Sales/Emp View | `/dashboard/shop` (`catalog` tab) | List products, toggle publish/unpublish, edit storefront details & stock sync | `GET/POST /api/v1/shop/inventory`, `PATCH /api/v1/shop/products/[productId]`, `POST /api/v1/shop/banners/upload` | `Product`, `InventoryItem` | MOD-07, MOD-08 |
| MOD-12 | Online Shop | SUB-031 | Online Orders & Detail | Full | Sales/Emp Order Mgr | `/dashboard/shop` (`orders` tab) | List/filter orders, view `StoreOrderDetail`, transition fulfillment status, view invoice | `GET/PATCH /api/v1/shop/orders/[saleId]`, `GET /api/v1/sales/[saleId]/invoice` | `SaleOrder`, `SaleItem`, `SalePayment`, `InventoryReservation` | MOD-03, MOD-08 |
| MOD-12 | Online Shop | SUB-032 | Store Payments & Refunds | Full | None (Payments perm) | `/dashboard/shop` (`payments` tab) | List online payments, update payment/refund status | `GET/PATCH /api/v1/shop/payments`, `PATCH /api/v1/shop/payments/[saleId]` | `SaleOrder`, `SalePayment`, `SaleReturn` | MOD-03, MOD-12 |
| MOD-12 | Online Shop | SUB-033 | Store Returns | Full | None (Refunds perm) | `/dashboard/shop` (`returns` tab) | List online return requests, approve/reject/process returns | `GET/PATCH /api/v1/shop/management/returns` | `SaleReturn`, `SaleOrder`, `InventoryItem`, `PlatformAuditLog` | MOD-03, MOD-08 |
| MOD-12 | Online Shop | SUB-034 | Shipping & Pickup Config | Full | None (Settings perm) | `/dashboard/shop` (`shipping` tab) | Configure shipping zones, fees, free delivery thresholds, pickup toggle | `GET/POST/PATCH /api/v1/shop/shipping` | `OnlineShop` | MOD-12 |
| MOD-12 | Online Shop | SUB-035 | Customer Enquiries | Full | Sales/Emp View | `/dashboard/shop` (`enquiries` tab) | List enquiries, reply/update status | `GET/POST /api/v1/shop/enquiries`, `POST/PATCH /api/v1/shop/enquiries/[enquiryId]` | `OnlineShop` | MOD-12 |
| MOD-12 | Online Shop | SUB-036 | Store SEO & URLs | Full | None (Settings perm) | `/dashboard/shop` (`seo` tab) | Edit meta title/description, keywords, canonical URLs, category SEO | `GET/PATCH /api/v1/shop/seo`, `GET /api/v1/shop/categories` | `OnlineShop` | MOD-12 |
| MOD-12 | Online Shop | SUB-037 | Product Reviews Moderation | Full | None (Reviews perm) | `/dashboard/shop` (`reviews` tab) | List reviews, approve/reject/hide, post business reply, view moderation audit | `GET/PATCH /api/v1/shop/management/reviews` | `ProductReview`, `PlatformAuditLog` | MOD-07 |
| MOD-12 | Online Shop | SUB-038 | Wishlist Analytics | Full | None (`reports:read`) | `/dashboard/shop` (`wishlist` tab) | Filter by date range, view saved counts & conversion rate | `GET /api/v1/shop/management/wishlist` | `CustomerWishlist`, `SaleItem`, `SaleOrder` | MOD-03, MOD-07 |
| MOD-12 | Online Shop | SUB-039 | Custom Domains | Full | None (Settings perm) | `/dashboard/shop` (`domains` tab) | Register domain, view DNS TXT/CNAME instructions, verify SSL/ownership, set primary/active | `GET/PATCH /api/v1/shop/management/domains` | `StoreDomain`, `OnlineShop`, `PlatformAuditLog` | MOD-12 |
| MOD-12 | Online Shop | SUB-040 | Advanced Store Operations | Full | None (Settings perm) | `/dashboard/shop` (`operations` tab) | Configure operational storefront settings (order limits, checkout controls) | `GET/PATCH /api/v1/shop/management/settings` | `OnlineShop`, `PlatformAuditLog` | MOD-12 |
| MOD-13 | Offers & Loyalty | SUB-041 | Promotional Offers | Full | None | `/dashboard/offers` (`OFFERS` tab) | List, search, filter, create, edit, toggle active status | `GET/POST /api/v1/offers`, `GET/PATCH /api/v1/offers/[offerId]` | `PromotionalOffer`, `Product`, `ProductCategory` | MOD-03, MOD-07 |
| MOD-13 | Offers & Loyalty | SUB-042 | Offer Detail Page | Full | None | `/dashboard/offers/[offerId]` | View offer rules, eligible items/categories, edit, toggle | `GET/PATCH /api/v1/offers/[offerId]` | `PromotionalOffer` | MOD-13 |
| MOD-13 | Offers & Loyalty | SUB-043 | Loyalty Program & Ledger | Full | None | `/dashboard/offers` (`LOYALTY` tab) | Configure earn/redeem rules, adjust customer points, view ledger | `GET/PATCH/POST /api/v1/loyalty` | `LoyaltyConfig`, `LoyaltyTransaction`, `Customer` | MOD-03, MOD-04 |
| MOD-13 | Offers & Loyalty | SUB-044 | Store Offers Tab | Full | None | `/dashboard/offers` (`STORE_OFFERS` tab) | List, create, edit, toggle, delete online store offers | `GET/POST /api/v1/shop/offers`, `PATCH/DELETE /api/v1/shop/offers/[offerId]` | `OnlineShop` | MOD-12 |
| MOD-13 | Offers & Loyalty | SUB-045 | Store Coupons Tab | Full | None | `/dashboard/offers` (`STORE_COUPONS` tab) | List, create, edit, toggle, delete online store coupons | `GET/POST /api/v1/shop/coupons`, `PATCH/DELETE /api/v1/shop/coupons/[couponId]` | `OnlineShop` | MOD-12 |
| MOD-13 | Offers & Loyalty | SUB-046 | Rewards Hub | Full | None | `/dashboard/offers` (`REWARDS_HUB` tab) | Sub-tabs: Tiers & Rules, Customer Wallet, Gift Cards, Referrals | `GET/POST/PATCH /api/v1/loyalty/rewards` | `PlatformConfig` (Rewards store), `Customer`, `PlatformAuditLog` | MOD-04, MOD-13 |
| MOD-14 | Expense Management | SUB-047 | Expenses List & Categories | Full | None | `/dashboard/expenses` (`expenses` tab) | List, filter, record, edit, approve/reject expense; manage expense categories | `GET/POST /api/v1/expenses`, `PATCH /api/v1/expenses/[expenseId]`, `GET/POST /api/v1/expenses/categories`, `PATCH /api/v1/expenses/categories/[categoryId]` | `Expense`, `ExpenseCategory`, `ExpenseHistory`, `Branch` | MOD-21 |
| MOD-14 | Expense Management | SUB-048 | Expense Summary | Full | None | `/dashboard/expenses` (`summary` tab) | View category & branch expense breakdowns | `GET /api/v1/expenses` | `Expense`, `ExpenseCategory`, `Branch` | MOD-14 |
| MOD-14 | Expense Management | SUB-049 | Expense Detail Page | Full | None | `/dashboard/expenses/[expenseId]` | View expense details, receipt URL, audit trail, approve/reject | `GET/PATCH /api/v1/expenses/[expenseId]` | `Expense`, `ExpenseHistory` | MOD-14 |
| MOD-15 | GST & Compliance | SUB-050 | GST Overview | Full | None | `/dashboard/gst` | View GST KPIs, filters (branch/GSTIN/date), tax summary charts | `GET /api/v1/gst/reports` | `SaleOrder`, `PurchaseOrder`, `GstRegistration`, `GstItcEntry` | MOD-03, MOD-10, MOD-20 |
| MOD-15 | GST & Compliance | SUB-051 | GSTINs & Branch Mapping | Full | None | `/dashboard/gst/registrations` | View GST registrations & branch mappings | `GET /api/v1/gst/reports` | `GstRegistration`, `BranchGstMapping`, `Branch` | MOD-20, MOD-21 |
| MOD-15 | GST & Compliance | SUB-052 | HSN / SAC Master | Full | None | `/dashboard/gst/hsn-sac` | List, add HSN/SAC codes & classifications | `GET/POST /api/v1/gst/hsn-rates` | `HsnSacMaster` | MOD-07 |
| MOD-15 | GST & Compliance | SUB-053 | Tax Rates Master | Full | None | `/dashboard/gst/tax-rates` | List, add effective-dated GST rate slabs (CGST/SGST/IGST/Cess/RCM) | `GET/POST /api/v1/gst/hsn-rates` | `GstRateMaster` | MOD-15 |
| MOD-15 | GST & Compliance | SUB-054 | Place of Supply Analysis | Full | None | `/dashboard/gst/place-of-supply` | View intra-state vs inter-state supply breakdown | `GET /api/v1/gst/reports` | `SaleOrder` | MOD-03 |
| MOD-15 | GST & Compliance | SUB-055 | GST Sales Register | Full | None | `/dashboard/gst/sales-register` | View taxable sales register, CGST/SGST/IGST columns | `GET /api/v1/gst/reports` | `SaleOrder`, `SaleItem`, `GstNote` | MOD-03 |
| MOD-15 | GST & Compliance | SUB-056 | GST Purchase Register | Full | None | `/dashboard/gst/purchase-register` | View purchase tax register & supplier GSTINs | `GET /api/v1/gst/reports` | `PurchaseOrder`, `PurchaseItem`, `Supplier` | MOD-10 |
| MOD-15 | GST & Compliance | SUB-057 | ITC Ledger | Full | None | `/dashboard/gst/itc` | View eligible/blocked ITC entries, update ITC eligibility/utilization | `GET/PATCH /api/v1/gst/itc` | `GstItcEntry`, `PurchaseOrder` | MOD-10 |
| MOD-15 | GST & Compliance | SUB-058 | GSTR-2B Reconciliation | Full | None | `/dashboard/gst/reconciliation` | View GSTR-2B match status & discrepancies | `GET /api/v1/gst/reports`, `PATCH /api/v1/gst/itc` | `GstItcEntry`, `GstComplianceRecord` | MOD-15 |
| MOD-15 | GST & Compliance | SUB-059 | GSTR-1 / 3B Returns | Full | None | `/dashboard/gst/returns` | View GSTR-1 / 3B summary, generate/save compliance return draft | `GET /api/v1/gst/reports`, `GET/POST /api/v1/gst/compliance` | `GstComplianceRecord`, `SaleOrder`, `GstItcEntry` | MOD-15 |
| MOD-15 | GST & Compliance | SUB-060 | E-Invoice Compliance | Full | None | `/dashboard/gst/einvoice` | List & generate E-Invoice compliance records | `GET/POST /api/v1/gst/compliance` | `GstComplianceRecord`, `SaleOrder` | MOD-03 |
| MOD-15 | GST & Compliance | SUB-061 | E-Way Bill Compliance | Full | None | `/dashboard/gst/eway-bill` | List & generate E-Way Bill compliance records | `GET/POST /api/v1/gst/compliance` | `GstComplianceRecord`, `SaleOrder` | MOD-03 |
| MOD-15 | GST & Compliance | SUB-062 | GST Reports | Full | None | `/dashboard/gst/reports` | View comprehensive GST summary & exportable views | `GET /api/v1/gst/reports` | `SaleOrder`, `PurchaseOrder`, `GstNote`, `GstItcEntry` | MOD-15 |
| MOD-16 | Accounting & ERP | SUB-063 | Chart of Accounts | Full | None | `/dashboard/accounting` (`COA` tab) | View accounts tree, add custom account | `GET/POST /api/v1/accounting` | `PlatformConfig` (Accounting store) | MOD-16 |
| MOD-16 | Accounting & ERP | SUB-064 | Journal Entries | Full | None | `/dashboard/accounting` (`JOURNALS` tab) | List, create manual journal entry, approve, reverse | `GET/POST /api/v1/accounting` | `PlatformConfig` (Accounting store) | MOD-16 |
| MOD-16 | Accounting & ERP | SUB-065 | Bank & Cash Accounts | Full | None | `/dashboard/accounting` (`BANK` tab) | List, add/edit bank & cash ledger accounts | `GET/POST /api/v1/accounting` | `PlatformConfig` (Accounting store) | MOD-16 |
| MOD-16 | Accounting & ERP | SUB-066 | Financial Periods | Full | None | `/dashboard/accounting` (`PERIODS` tab) | List, create/close/lock financial periods | `GET/POST /api/v1/accounting` | `PlatformConfig` (Accounting store) | MOD-16 |
| MOD-16 | Accounting & ERP | SUB-067 | Financial Reports & ERP Exports | Full | None | `/dashboard/accounting` (`REPORTS` tab) | View P&L/Balance Sheet/Trial Balance, export Tally Prime XML & Zoho Books CSV | `GET /api/v1/accounting`, `GET /api/v1/accounting/export` | `PlatformConfig`, `SaleOrder`, `PurchaseOrder`, `Expense` | MOD-03, MOD-10, MOD-14 |
| MOD-17 | Reports & Analytics | SUB-068 | Reports Overview & Trends | Full | None | `/dashboard/reports` (`overview` tab) | Date presets, filters, KPI overview & trend charts | `GET /api/v1/reports` | `SaleOrder`, `PurchaseOrder`, `Expense`, `InventoryItem` | MOD-03, MOD-08, MOD-10, MOD-14 |
| MOD-17 | Reports & Analytics | SUB-069 | Sales Reports | Full | None | `/dashboard/reports` (`sales` tab) | Sales breakdown by date, branch, product, payment method | `GET /api/v1/reports` | `SaleOrder`, `SaleItem`, `SalePayment` | MOD-03 |
| MOD-17 | Reports & Analytics | SUB-070 | Purchase Reports | Full | None | `/dashboard/reports` (`purchases` tab) | Purchase breakdown by supplier, branch, date | `GET /api/v1/reports` | `PurchaseOrder`, `Supplier` | MOD-10 |
| MOD-17 | Reports & Analytics | SUB-071 | Inventory Reports | Full | None | `/dashboard/reports` (`inventory` tab) | Stock valuation, low-stock & movement summaries | `GET /api/v1/reports` | `InventoryItem`, `Product`, `StockMovement` | MOD-08 |
| MOD-17 | Reports & Analytics | SUB-072 | Financial Summary Report | Full | None | `/dashboard/reports` (`financial` tab) | Revenue vs COGS vs Expenses vs Net Profit | `GET /api/v1/reports` | `SaleOrder`, `PurchaseOrder`, `Expense` | MOD-03, MOD-10, MOD-14 |
| MOD-17 | Reports & Analytics | SUB-073 | Online Store Reports | Full | None | `/dashboard/reports` (`online` tab) | Online order volume, fulfillment & revenue analytics | `GET /api/v1/reports` | `SaleOrder` (`ONLINE_SHOP`) | MOD-12 |
| MOD-18 | AI Intelligence | SUB-074 | AI Business Insights | Full | None | `/dashboard/ai-insights` | View AI insights, force-refresh analysis | `GET/POST /api/v1/ai/intelligence` | `SaleOrder`, `InventoryItem`, `Customer`, `AiConversation` | Gemini AI, MOD-03, MOD-08 |
| MOD-19 | AI Content Studio | SUB-075 | AI Content Generator | Full | None | `/dashboard/ai-content` | Generate marketing/product copy with prompts & templates | `GET/POST /api/v1/ai/content` | `Product`, `Business` | Gemini AI, MOD-07 |
| MOD-20 | Business Management | SUB-076 | Business Profile & GSTINs | Full | None | `/dashboard/business` | View/update business profile, tax/currency/hours; CRUD GST registrations | `GET/PATCH /api/v1/businesses/current`, `GET/POST /api/v1/businesses/gst-registrations`, `PATCH/DELETE /api/v1/businesses/gst-registrations/[registrationId]` | `Business`, `GstRegistration` | MOD-15 |
| MOD-21 | Branch Management | SUB-077 | Branch Directory | Full | None | `/dashboard/branch` | List, search, create, edit, deactivate branch, geocode address | `GET/POST /api/v1/branches`, `PATCH /api/v1/branches/[branchId]`, `POST /api/v1/branches/geocode` | `Branch`, `GstRegistration`, `BusinessSubscription` | MOD-20, MOD-25 |
| MOD-21 | Branch Management | SUB-078 | Branch Detail Page | Full | None | `/dashboard/branch/[branchId]` | View branch profile, edit details, toggle active | `GET/PATCH /api/v1/branches/[branchId]` | `Branch`, `GstRegistration` | MOD-21 |
| MOD-22 | Employee Management | SUB-079 | Employee & Role Directory | Full | None | `/dashboard/employees` | List, invite/create, edit, assign role & branch, deactivate employee | `GET/POST /api/v1/employees`, `GET/PATCH /api/v1/employees/[membershipId]` | `UserProfile`, `BusinessMembership`, `UserRole`, `Role`, `Branch` | MOD-21, MOD-25 |
| MOD-23 | HR & Payroll | SUB-080 | Attendance & Shifts | Full | Self check-in/out | `/dashboard/hr` (`ATTENDANCE` tab) | Configure shifts, record/view attendance | `GET/POST /api/v1/hr` | `PlatformConfig` (HR store), `BusinessMembership` | MOD-22 |
| MOD-23 | HR & Payroll | SUB-081 | Leaves Management | Full | Apply/view own | `/dashboard/hr` (`LEAVES` tab) | Apply for leave, approve/reject leave requests | `GET/POST /api/v1/hr` | `PlatformConfig` (HR store), `BusinessMembership` | MOD-22 |
| MOD-23 | HR & Payroll | SUB-082 | Payroll & Payslips | Full | View own payslips | `/dashboard/hr` (`PAYROLL` tab) | Manage salary structures, generate payroll, view/download payslip | `GET/POST /api/v1/hr`, `GET /api/v1/hr/payslip/[payrollId]` | `PlatformConfig` (HR store), `BusinessMembership` | MOD-22 |
| MOD-23 | HR & Payroll | SUB-083 | POS Cash Drawer Sessions | Full | Open/close own | `/dashboard/hr` (`DRAWER` tab) | Open drawer, close drawer with count, approve variance | `GET/POST /api/v1/hr` | `PlatformConfig` (HR store), `Branch` | MOD-03, MOD-21 |
| MOD-23 | HR & Payroll | SUB-084 | Staff Performance | Full | View own | `/dashboard/hr` (`PERFORMANCE` tab) | View staff performance metrics & summaries | `GET /api/v1/hr` | `PlatformConfig` (HR store), `SaleOrder` | MOD-03, MOD-22 |
| MOD-24 | Notifications & Messaging | SUB-085 | In-App Notifications Inbox | Full | Full (recipient-scoped) | `/dashboard/notifications` (`LIST` tab) | List, search, filter, mark single/all read | `GET/PATCH /api/v1/notifications`, `PATCH /api/v1/notifications/[notificationId]` | `Notification` | MOD-02 |
| MOD-24 | Notifications & Messaging | SUB-086 | Notification Detail Page | Full | Full (recipient-scoped) | `/dashboard/notifications/[notificationId]` | View notification details, mark read, follow action URL | `GET/PATCH /api/v1/notifications/[notificationId]` | `Notification` | MOD-24 |
| MOD-24 | Notifications & Messaging | SUB-087 | Notification Preferences | Full | Full (own prefs) | `/dashboard/notifications` (`PREFS` tab) | Toggle low-stock/purchase/sale/employee/business alerts | `GET/PATCH /api/v1/notifications/preferences` | `NotificationPreference` | MOD-24 |
| MOD-24 | Notifications & Messaging | SUB-088 | Store Notifications | Full | Role-scoped | `/dashboard/notifications` (`STORE_NOTIFICATIONS` tab) | View/update online store notification triggers | `GET/PATCH/POST /api/v1/shop/notifications` | `OnlineShop`, `Notification` | MOD-12 |
| MOD-24 | Notifications & Messaging | SUB-089 | WhatsApp & SMS Engine | Full | None | `/dashboard/notifications` (`MESSAGING_ENGINE` tab) | Sub-tabs: Overview, Events & Channels, Templates, Quick Dispatch, Delivery History (+retry), Provider Config, Consent | `GET/PATCH /api/v1/notifications/messaging`, `POST /api/v1/notifications/messaging/dispatch`, `GET /api/v1/notifications/messaging/logs`, `POST /api/v1/notifications/messaging/logs/[dispatchId]/retry`, `GET/POST /api/v1/notifications/messaging/templates`, `PATCH /api/v1/notifications/messaging/consent`, `GET/POST /api/v1/webhooks/whatsapp` | `PlatformConfig` (Messaging store), `Customer` | WhatsApp/SMS Providers |
| MOD-25 | Subscription & Billing | SUB-090 | Subscription Plans & Invoices | Full | None | `/dashboard/subscription` | View active plan & quotas, initiate upgrade/renewal, verify Razorpay/mock payment, view billing invoices | `GET/POST /api/v1/subscription`, `POST /api/v1/subscription/verify-payment`, `GET /api/v1/subscription/invoices/[paymentId]`, `POST /api/v1/webhooks/razorpay` | `BusinessSubscription`, `SubscriptionPlan`, `SubscriptionPayment`, `BillingInvoice` | Razorpay / Mock Gateway |
| MOD-26 | Business Support | SUB-091 | Support Tickets Overview | Full | Permission-gated*** | `/dashboard/support` (`overview` tab) | List, filter (status/priority/category) support tickets | `GET /api/v1/support/tickets` | `SupportTicket` | MOD-26 |
| MOD-26 | Business Support | SUB-092 | Create Support Ticket | Full | Permission-gated*** | `/dashboard/support` (`create` tab) | Create ticket, upload/delete attachments | `POST /api/v1/support/tickets`, `POST /api/v1/support/attachments`, `GET/DELETE /api/v1/support/attachments/[businessId]/[fileName]` | `SupportTicket` | File Storage |
| MOD-26 | Business Support | SUB-093 | Help Center | Full | Permission-gated*** | `/dashboard/support` (`help` tab) | Browse static/guided help center articles | Client-side `helpCenterData.js` | None | None |
| MOD-26 | Business Support | SUB-094 | Support Ticket Detail & Replies | Full | Permission-gated*** | `/dashboard/support/[ticketId]` | View thread, post reply with attachment, update status | `GET/PATCH/POST /api/v1/support/tickets/[ticketId]`, `POST /api/v1/support/attachments` | `SupportTicket`, `SupportTicketMessage` | MOD-26 |

---

## 6. Operation Inventory (Representative Complete Breakdown — 214 Operations)

Every operation is mapped directly to actual implemented endpoints and UI actions.

| Sub-module ID | Operation ID | Operation | Description | Required Role | API | Database Impact |
|---|---|---|---|---|---|---|
| SUB-001 | OP-001 | Load Dashboard KPIs | Fetch revenue, purchase, expense, inventory, customer metrics | Owner/Admin | `GET /api/v1/dashboard` | Read-only |
| SUB-001 | OP-002 | Apply Date/Branch/Category Filter | Re-query dashboard with `fromDate`, `toDate`, `branchId`, `categoryId` | Owner/Admin | `GET /api/v1/dashboard` | Read-only |
| SUB-002 | OP-003 | Load Staff Workspace | Fetch branch-scoped operational overview | All Business/Staff | `GET /api/v1/dashboard` | Read-only |
| SUB-003 | OP-004 | Switch Active Branch | Update session active branch scope | Multi-branch users | `POST /api/v1/auth/switch-branch` | Session update |
| SUB-003 | OP-005 | Switch Business Workspace | Switch between authorized businesses | Multi-business users | `POST /api/v1/workspace/switch` | Session update |
| SUB-003 | OP-006 | Fetch & Dismiss Announcements | Load active platform banners and dismiss per user | All Business/Staff | `GET /api/v1/announcements/active`, `POST .../dismiss` | Insert `AnnouncementDismissal` |
| SUB-003 | OP-007 | AI Assistant Chat | Send message, list history, delete conversation | All Business/Staff | `GET/POST/DELETE /api/v1/ai/chat` | Read/Write/Delete `AiConversation`, `AiMessage` |
| SUB-003 | OP-008 | Logout | Terminate session & clear auth cookies | All Business/Staff | `POST /api/v1/auth/logout` | Update `UserSessionRecord` |
| SUB-003 | OP-009 | Command Palette Search | Open `Ctrl+K` modal and navigate authorized routes | All Business/Staff | Client-side | None |
| SUB-003 | OP-010 | Bell Notification Popover | Fetch latest 5 unread notifications & mark read | All Business/Staff | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/[id]` | Update `Notification.isRead` |
| SUB-004 | OP-011 | Calculate POS Quote | Compute line totals, GST (CGST/SGST/IGST/Cess), discounts | All Business/Staff | `POST /api/v1/pos/quote` | Read-only |
| SUB-004 | OP-012 | Validate Promotional Offer | Validate coupon/offer code against cart items | All Business/Staff | `POST /api/v1/offers/validate` | Read-only |
| SUB-004 | OP-013 | Lookup Customer Credit (Khata) | Check customer Khata balance & credit limit | All Business/Staff | `GET /api/v1/khata/accounts/[customerId]` | Read-only |
| SUB-004 | OP-014 | Verify Store Pickup Code/OTP | Verify pickup reservation inside POS modal | All Business/Staff | `POST /api/v1/pickup/actions` | Update reservation state |
| SUB-004 | OP-015 | Complete POS Sale | Commit sale with idempotency key, deduct stock, earn loyalty | All Business/Staff | `POST /api/v1/sales` | Insert `SaleOrder`, `SaleItem`, `SalePayment`, `StockMovement`, `LoyaltyTransaction`; update `InventoryItem`, `Customer` |
| SUB-005 | OP-016 | List/Filter Sales History | Paginate/search completed and returned sales | All Business/Staff | `GET /api/v1/sales` | Read-only |
| SUB-005 | OP-017 | View Sale Detail & Update | Inspect sale record or metadata | All Business/Staff | `GET/PATCH /api/v1/sales/[saleId]` | Update `SaleOrder` |
| SUB-005 | OP-018 | Fetch GST Invoice Data | Load formatted GST invoice snapshot | All Business/Staff | `GET /api/v1/sales/[saleId]/invoice` | Read-only |
| SUB-005 | OP-019 | Process Sale Return & Refund | Idempotent return, restock inventory, issue GST credit note | Owner/Admin/Branch Mgr | `POST /api/v1/sales/[saleId]/returns` | Insert `SaleReturn`, `StockMovement`, `GstNote`; update `SaleOrder`, `SaleItem`, `InventoryItem` |
| SUB-006 | OP-020 | List/Search/Filter Customers | Filter by segment, branch, status, keyword | All Business/Staff | `GET /api/v1/customers` | Read-only |
| SUB-006 | OP-021 | Create Customer | Insert customer with unique phone per business | All Business/Staff | `POST /api/v1/customers` | Insert `Customer` |
| SUB-006 | OP-022 | Update/Deactivate Customer | Edit profile, segment, notes, active flag | All Business/Staff | `PATCH /api/v1/customers/[customerId]` | Update `Customer` |
| SUB-007 | OP-023 | View Customer Detail & Orders | Load profile, loyalty history, POS + online orders | All Business/Staff | `GET /api/v1/customers/[customerId]` | Read-only |
| SUB-008 | OP-024 | View Khata Overview | Load credit balances, overdue accounts, settings | All Business/Staff | `GET /api/v1/khata` | Read-only |
| SUB-008 | OP-025 | Update Khata Settings | Toggle reminders, defaults, credit rules | Owner/Admin/Branch Mgr | `PATCH /api/v1/khata` | Update `PlatformConfig` |
| SUB-008 | OP-026 | Update Customer Credit Account | Modify credit limit, terms, active state | Owner/Admin/Branch Mgr | `PATCH /api/v1/khata/accounts/[customerId]` | Update `PlatformConfig`, `PlatformAuditLog` |
| SUB-008 | OP-027 | Record Khata Payment/Adjustment | Post payment, manual debit/credit adjustment, or reversal | All Business/Staff (reversal: Mgr+) | `POST /api/v1/khata/transactions` | Update `PlatformConfig`, `PlatformAuditLog` |
| SUB-008 | OP-028 | Download Khata Statement | Export printable/structured customer ledger statement | All Business/Staff | `GET /api/v1/khata/accounts/[customerId]/statement` | Read-only |
| SUB-009 | OP-029 | List Reservations | Filter pickup queue by branch/status | All Business/Staff | `GET /api/v1/pickup` | Read-only |
| SUB-009 | OP-030 | Update Pickup Policy Settings | Configure hold TTL, OTP rules, enabled branches | Owner/Admin/Branch Mgr | `PATCH /api/v1/pickup` | Update `PlatformConfig` |
| SUB-009 | OP-031 | Execute Pickup Action | Verify code/OTP, mark ready/picked-up/cancelled, convert to POS sale | All Business/Staff | `POST /api/v1/pickup/actions` | Update `PlatformConfig`, `InventoryItem`, `SaleOrder` |
| SUB-010 | OP-032 | List/Search Products | Filter by category, branch, status, barcode/SKU | All Business/Staff | `GET /api/v1/products` | Read-only |
| SUB-010 | OP-033 | Create Product | Create simple or variant product with HSN/tax rate | Owner/Admin/Branch Mgr | `POST /api/v1/products` | Insert `Product` |
| SUB-010 | OP-034 | Edit/Archive/Restore Product | Update pricing, tax, variants, `isActive` | Owner/Admin/Branch Mgr | `PATCH /api/v1/products/[productId]` | Update `Product` |
| SUB-011 | OP-035 | List Product Categories | Fetch business product categories | All Business/Staff | `GET /api/v1/products/categories` | Read-only |
| SUB-011 | OP-036 | Create Product Category | Add unique category per business | Owner/Admin/Branch Mgr | `POST /api/v1/products/categories` | Insert `ProductCategory` |
| SUB-011 | OP-037 | Edit/Toggle Product Category | Update name, description, `isActive` | Owner/Admin/Branch Mgr | `PATCH /api/v1/products/categories/[categoryId]` | Update `ProductCategory` |
| SUB-012 | OP-038 | View Product Detail | Inspect product metadata, pricing, tax, stock | All Business/Staff | `GET /api/v1/products/[productId]` | Read-only |
| SUB-013 | OP-039 | View Branch Inventory | List stock quantities, reserved qty, reorder levels | All Business/Staff | `GET /api/v1/inventory` | Read-only |
| SUB-013 | OP-040 | Manual Stock Adjustment | Add/subtract/set stock with reason | Owner/Admin/Branch Mgr | `POST /api/v1/inventory/adjustments` | Update `InventoryItem`; insert `StockMovement` |
| SUB-014 | OP-041 | List Stock Transfers | Filter inter-branch transfer requests | All Business/Staff | `GET /api/v1/inventory/transfers` | Read-only |
| SUB-014 | OP-042 | Create Stock Transfer Request | Request transfer from source to destination branch | Owner/Admin/Branch Mgr | `POST /api/v1/inventory/transfers` | Insert `StockTransfer` |
| SUB-014 | OP-043 | Confirm/Cancel Stock Transfer | Approve/confirm (moves stock) or cancel transfer | Owner/Admin/Branch Mgr | `PATCH /api/v1/inventory/transfers/[transferId]` | Update `StockTransfer`, `InventoryItem`; insert `StockMovement` |
| SUB-015 | OP-044 | View Stock Movement History | Query immutable audit ledger | All Business/Staff | `GET /api/v1/inventory/history` | Read-only |
| SUB-016 | OP-045 | List/Search Suppliers | Fetch active/inactive vendors | Owner/Admin/Branch Mgr | `GET /api/v1/suppliers` | Read-only |
| SUB-016 | OP-046 | Create Supplier | Add vendor with unique phone per business | Owner/Admin/Branch Mgr | `POST /api/v1/suppliers` | Insert `Supplier` |
| SUB-016 | OP-047 | Edit/Deactivate Supplier | Update vendor details, tax ID, status | Owner/Admin/Branch Mgr | `PATCH /api/v1/suppliers/[supplierId]` | Update `Supplier` |
| SUB-017 | OP-048 | View Supplier Detail | Inspect vendor profile & purchase totals | Owner/Admin/Branch Mgr | `GET /api/v1/suppliers/[supplierId]` | Read-only |
| SUB-018 | OP-049 | List/Filter Purchase Orders | Search POs by status, supplier, branch | Owner/Admin/Branch Mgr | `GET /api/v1/purchases` | Read-only |
| SUB-018 | OP-050 | Create Purchase Order | Insert draft PO with line items & taxes | Owner/Admin/Branch Mgr | `POST /api/v1/purchases` | Insert `PurchaseOrder`, `PurchaseItem` |
| SUB-019 | OP-051 | View/Update Purchase Order | Load PO detail, approve/cancel status | Owner/Admin/Branch Mgr | `GET/PATCH /api/v1/purchases/[purchaseId]` | Update `PurchaseOrder` |
| SUB-019 | OP-052 | Receive Purchase Stock | Idempotent GRN receipt updating inventory & ITC | Owner/Admin/Branch Mgr | `POST /api/v1/purchases/[purchaseId]/receive` | Insert `PurchaseReceipt`, `StockMovement`, `GstItcEntry`; update `PurchaseOrder`, `PurchaseItem`, `InventoryItem` |
| SUB-019 | OP-053 | Record Supplier Payment | Log payment against PO & reduce outstanding | Owner/Admin/Branch Mgr | `POST /api/v1/purchases/[purchaseId]/payments` | Insert `SupplierPayment`; update `PurchaseOrder`, `Supplier` |
| SUB-020–023 | OP-054..OP-060 | B2B Dealer / Pricing / Quotation / Order Ops | Upsert dealer, save MOQ pricing rule, create quotation, transition quotation/order status, download quotation PDF (7 ops) | Owner/Admin/Branch Mgr | `GET/POST /api/v1/b2b`, `GET /api/v1/b2b/quotations/[id]/pdf` | Read/Write `PlatformConfig` |
| SUB-024–040 | OP-061..OP-112 | Online Shop Management Ops | Dashboard load, create/update/publish shop, design save, upload media, banner CRUD (4), category CRUD (4), page CRUD (4), product publish toggle & inventory sync (3), order list/detail/status transition/invoice (4), payment/refund status (3), returns approve/reject (2), shipping config save (3), enquiry list/reply/status (3), SEO save (2), review moderate/reply (2), wishlist analytics filter (1), domain register/verify/primary (3), advanced ops settings save (2) (52 ops) | Owner/Admin/Branch Mgr/Sales (per `store:*` perms) | `/api/v1/shop/**` | Read/Write `OnlineShop`, `Product`, `InventoryItem`, `SaleOrder`, `SaleReturn`, `ProductReview`, `StoreDomain`, `CustomerWishlist`, `PlatformAuditLog` |
| SUB-041–046 | OP-113..OP-130 | Offers, Coupons, Loyalty & Rewards Ops | Offers list/create/edit/toggle/detail (5), Loyalty config save/manual point adjust/ledger (3), Store offers CRUD (3), Store coupons CRUD (3), Rewards hub tiers/wallet/gift cards/referrals (4) (18 ops) | Owner/Admin/Branch Mgr | `/api/v1/offers/**`, `/api/v1/loyalty/**`, `/api/v1/shop/offers/**`, `/api/v1/shop/coupons/**` | Read/Write `PromotionalOffer`, `LoyaltyConfig`, `LoyaltyTransaction`, `Customer`, `OnlineShop`, `PlatformConfig` |
| SUB-047–049 | OP-131..OP-138 | Expense & Category Ops | List/filter expenses, create expense, edit expense, approve/reject expense, list/create/edit expense category, view expense detail & audit history (8 ops) | Owner/Admin/Branch Mgr (`expense:approve` for approve) | `/api/v1/expenses/**` | Read/Write `Expense`, `ExpenseCategory`, `ExpenseHistory` |
| SUB-050–062 | OP-139..OP-154 | GST & Compliance Ops | Reports/filters across overview, registrations, POS, sales reg, purchase reg, reports (6), HSN/SAC list/create (2), Tax rates list/create (2), ITC list/update eligibility (2), GSTR-2B reconciliation (1), GSTR-1/3B draft & file (1), E-Invoice generate (1), E-Way Bill generate (1) (16 ops) | Owner/Admin/Branch Mgr (`business:write` for mutations) | `/api/v1/gst/**` | Read/Write `HsnSacMaster`, `GstRateMaster`, `GstItcEntry`, `GstComplianceRecord` |
| SUB-063–067 | OP-155..OP-165 | Accounting & ERP Ops | Load COA/add custom account (2), list/create/approve/reverse journal (4), list/save bank/cash account (2), list/upsert financial period (2), load financial reports + export Tally XML/Zoho CSV (1+) (11 ops) | Owner/Admin/Branch Mgr | `GET/POST /api/v1/accounting`, `GET /api/v1/accounting/export` | Read/Write `PlatformConfig` |
| SUB-068–073 | OP-166..OP-172 | Reports & Analytics Ops | Date presets/filters + Overview, Sales, Purchases, Inventory, Financial, Online reports (7 ops) | Owner/Admin/Branch Mgr | `GET /api/v1/reports` | Read-only |
| SUB-074 | OP-173..OP-174 | AI Intelligence Ops | Load cached insights, force-refresh AI analysis (2 ops) | Owner/Admin/Branch Mgr | `GET/POST /api/v1/ai/intelligence` | Read/Write cache |
| SUB-075 | OP-175..OP-176 | AI Content Studio Ops | Load history/templates, generate content (2 ops) | Owner/Admin/Branch Mgr | `GET/POST /api/v1/ai/content` | Read-only / External Gemini API |
| SUB-076 | OP-177..OP-181 | Business Profile & GSTIN Ops | View/update business profile (2), list/create/update/delete GST registrations (3) (5 ops) | Owner (`business:write` for mutations) | `/api/v1/businesses/**` | Read/Write `Business`, `GstRegistration` |
| SUB-077–078 | OP-182..OP-186 | Branch Management Ops | List branches, geocode address, create branch, edit/deactivate branch, view branch detail (5 ops) | Owner/Admin/Branch Mgr | `/api/v1/branches/**` | Read/Write `Branch` |
| SUB-079 | OP-187..OP-190 | Employee Management Ops | List employees, create/invite employee, view employee detail, edit/assign role & branch/deactivate (4 ops) | Owner/Admin/Branch Mgr | `/api/v1/employees/**` | Read/Write `UserProfile`, `BusinessMembership`, `UserRole` |
| SUB-080–084 | OP-191..OP-199 | HR, Attendance, Payroll & Drawer Ops | Save shift, record attendance, apply leave, decide leave, save salary structure, generate payroll, download payslip PDF, open/close/approve cash drawer (9 ops) | All Staff (own) / Mgr+ (approve) | `GET/POST /api/v1/hr`, `GET /api/v1/hr/payslip/[payrollId]` | Read/Write `PlatformConfig` |
| SUB-085–089 | OP-200..OP-208 | Notifications & Messaging Ops | List/filter notifications, bulk mark read, view detail & mark read, update prefs, store notifications update, messaging overview/config, templates CRUD, dispatch & retry log, consent update (9 ops) | All Business/Staff (Messaging: Mgr+) | `/api/v1/notifications/**`, `/api/v1/shop/notifications` | Read/Write `Notification`, `NotificationPreference`, `PlatformConfig` |
| SUB-090 | OP-209..OP-211 | Subscription & Billing Ops | Load plan/quotas/history, initiate upgrade/renewal, verify payment & view invoice (3 ops) | Owner (`subscription:manage` for mutations) | `/api/v1/subscription/**` | Read/Write `BusinessSubscription`, `SubscriptionPayment`, `BillingInvoice` |
| SUB-091–094 | OP-212..OP-214 | Business Support Ops | List/filter tickets, create ticket + upload/delete attachment, view ticket detail & post reply (3 ops) | Owner/Admin/Branch Mgr (Staff if granted `support:read`) | `/api/v1/support/**` | Read/Write `SupportTicket`, `SupportTicketMessage` + attachment disk storage |

---

## 7. Owner & Staff Role Access Matrix

| Role | Default Landing Route | Default Visible Modules | Key Permissions |
|---|---|---|---|
| `BUSINESS_OWNER` | `/dashboard` | **26 / 26** | Full business CRUD, billing, GST writes, store settings/refunds |
| `BUSINESS_ADMIN` | `/dashboard` | **26 / 26** | Same as Owner except lacks `business:write` and `subscription:manage` |
| `BRANCH_MANAGER` | `/dashboard/branch` | **23 / 26** | Branch-scoped ops; excludes `/dashboard`, `/dashboard/business`, `/dashboard/subscription` |
| `CASHIER` | `/dashboard/workspace` | **9 / 26** | `pos:write`, `crm:read`, `crm:write`, `inventory:read` (HR, CRM, Khata, Pickup, Products, Inventory, POS, Notifications, Workspace) |
| `SALES_STAFF` | `/dashboard/workspace` | **10 / 26** | Same as `CASHIER` + `/dashboard/shop` |
| `EMPLOYEE` | `/dashboard/workspace` | **10 / 26** | Same as `SALES_STAFF` |

---

## 8. Internal API & External Integration Mapping

- **Primary Database:** Firebase Data Connect (PostgreSQL + GraphQL Admin SDK via `src/lib/firebase/dataconnectAdmin.js`).
- **Authentication:** Firebase Auth (`src/lib/firebase/auth.js`, `authRest.js`) + HTTP-only session cookies (`src/lib/auth/session.js`, `edgeVerify.js`).
- **AI Provider:** Google Gemini (`@google/genai` via `src/lib/ai/geminiClient.js`) used by AI Chatbot, AI Intelligence, and AI Content Studio.
- **Payments:** Razorpay & Mock Provider (`src/lib/payments/providers/*`, webhook `/api/v1/webhooks/razorpay`).
- **Messaging:** WhatsApp & SMS Providers (`src/lib/messaging/providers/*`, webhook `/api/v1/webhooks/whatsapp`).
- **Email:** Mailtrap Sandbox / SMTP (`src/lib/email/providers/mailtrapSandbox.js`).
- **Geocoding & Maps:** Leaflet + `/api/v1/branches/geocode` (`src/lib/shop/geocode.js`).
- **PDF & Exports:** Invoice PDF (`src/lib/pos/invoicePdf.js`), B2B Quotation PDF (`src/lib/b2b/quotationPdf.js`), Payslip (`src/lib/hr/payslip.js`), Khata Statement (`src/lib/khata/statement.js`), Tally Prime XML & Zoho Books CSV (`src/lib/accounting/service.js`).

---

## 9. Individual QA Prompt Execution Plan (94 Prompts)

Every sub-module receives its own isolated QA execution covering all **17 required testing categories**:
1. UI/UX · 2. Functional · 3. Form Validation · 4. Authentication & Verification · 5. Role & Permission · 6. Security · 7. Performance & Load · 8. Database · 9. Integration · 10. Error Handling & Recovery · 11. Browser & Device Compatibility · 12. Business Logic · 13. Reliability & Scalability · 14. Internal SEO (where applicable) · 15. Regression · 16. Negative · 17. Responsive / Different Devices

| Prompt ID | Module | Sub-module | Testing Requirement | Status |
|---|---|---|---|---|
| P2-001 | Business Dashboard | Business Dashboard Overview | All 17 testing categories | NOT STARTED |
| P2-002 | Staff Workspace & Shell | Staff Workspace Dashboard | All 17 testing categories | NOT STARTED |
| P2-003 | Staff Workspace & Shell | Protected Shell & Global Navigation | All 17 testing categories | NOT STARTED |
| P2-004 | POS & Sales | POS Billing Terminal | All 17 testing categories | NOT STARTED |
| P2-005 | POS & Sales | Sales History & Returns | All 17 testing categories | NOT STARTED |
| P2-006 | Customer CRM | Customer Directory | All 17 testing categories | NOT STARTED |
| P2-007 | Customer CRM | Customer Detail & History | All 17 testing categories | NOT STARTED |
| P2-008 | Digital Khata | Digital Khata Ledger & Credit | All 17 testing categories | NOT STARTED |
| P2-009 | Store Pickup | Store Pickup Reservation Queue | All 17 testing categories | NOT STARTED |
| P2-010 | Product Management | Product Catalog | All 17 testing categories | NOT STARTED |
| P2-011 | Product Management | Product Categories | All 17 testing categories | NOT STARTED |
| P2-012 | Product Management | Product Detail Page | All 17 testing categories | NOT STARTED |
| P2-013 | Inventory Management | Stock Overview & Adjustments | All 17 testing categories | NOT STARTED |
| P2-014 | Inventory Management | Inter-Branch Stock Transfers | All 17 testing categories | NOT STARTED |
| P2-015 | Inventory Management | Stock Movement History | All 17 testing categories | NOT STARTED |
| P2-016 | Supplier Management | Supplier Directory | All 17 testing categories | NOT STARTED |
| P2-017 | Supplier Management | Supplier Detail Page | All 17 testing categories | NOT STARTED |
| P2-018 | Purchase Management | Purchase Orders List & Create | All 17 testing categories | NOT STARTED |
| P2-019 | Purchase Management | Purchase Detail, Receive & Pay | All 17 testing categories | NOT STARTED |
| P2-020 | B2B Wholesale | B2B Dealers | All 17 testing categories | NOT STARTED |
| P2-021 | B2B Wholesale | B2B MOQ & Wholesale Pricing | All 17 testing categories | NOT STARTED |
| P2-022 | B2B Wholesale | B2B Quotations & PDF | All 17 testing categories | NOT STARTED |
| P2-023 | B2B Wholesale | B2B Bulk Orders | All 17 testing categories | NOT STARTED |
| P2-024 | Online Shop | Storefront Dashboard | All 17 testing categories | NOT STARTED |
| P2-025 | Online Shop | Shop Settings | All 17 testing categories | NOT STARTED |
| P2-026 | Online Shop | Store Design & Theme Builder | All 17 testing categories | NOT STARTED |
| P2-027 | Online Shop | Store Banners | All 17 testing categories | NOT STARTED |
| P2-028 | Online Shop | Store Categories | All 17 testing categories | NOT STARTED |
| P2-029 | Online Shop | Store Pages | All 17 testing categories | NOT STARTED |
| P2-030 | Online Shop | Store Product Publishing | All 17 testing categories | NOT STARTED |
| P2-031 | Online Shop | Online Orders & Detail | All 17 testing categories | NOT STARTED |
| P2-032 | Online Shop | Store Payments & Refunds | All 17 testing categories | NOT STARTED |
| P2-033 | Online Shop | Store Returns | All 17 testing categories | NOT STARTED |
| P2-034 | Online Shop | Shipping & Pickup Config | All 17 testing categories | NOT STARTED |
| P2-035 | Online Shop | Customer Enquiries | All 17 testing categories | NOT STARTED |
| P2-036 | Online Shop | Store SEO & URLs | All 17 testing categories | NOT STARTED |
| P2-037 | Online Shop | Product Reviews Moderation | All 17 testing categories | NOT STARTED |
| P2-038 | Online Shop | Wishlist Analytics | All 17 testing categories | NOT STARTED |
| P2-039 | Online Shop | Custom Domains | All 17 testing categories | NOT STARTED |
| P2-040 | Online Shop | Advanced Store Operations | All 17 testing categories | NOT STARTED |
| P2-041 | Offers & Loyalty | Promotional Offers | All 17 testing categories | NOT STARTED |
| P2-042 | Offers & Loyalty | Offer Detail Page | All 17 testing categories | NOT STARTED |
| P2-043 | Offers & Loyalty | Loyalty Program & Ledger | All 17 testing categories | NOT STARTED |
| P2-044 | Offers & Loyalty | Store Offers Tab | All 17 testing categories | NOT STARTED |
| P2-045 | Offers & Loyalty | Store Coupons Tab | All 17 testing categories | NOT STARTED |
| P2-046 | Offers & Loyalty | Rewards Hub | All 17 testing categories | NOT STARTED |
| P2-047 | Expense Management | Expenses List & Categories | All 17 testing categories | NOT STARTED |
| P2-048 | Expense Management | Expense Summary | All 17 testing categories | NOT STARTED |
| P2-049 | Expense Management | Expense Detail Page | All 17 testing categories | NOT STARTED |
| P2-050 | GST & Compliance | GST Overview | All 17 testing categories | NOT STARTED |
| P2-051 | GST & Compliance | GSTINs & Branch Mapping | All 17 testing categories | NOT STARTED |
| P2-052 | GST & Compliance | HSN / SAC Master | All 17 testing categories | NOT STARTED |
| P2-053 | GST & Compliance | Tax Rates Master | All 17 testing categories | NOT STARTED |
| P2-054 | GST & Compliance | Place of Supply Analysis | All 17 testing categories | NOT STARTED |
| P2-055 | GST & Compliance | GST Sales Register | All 17 testing categories | NOT STARTED |
| P2-056 | GST & Compliance | GST Purchase Register | All 17 testing categories | NOT STARTED |
| P2-057 | GST & Compliance | ITC Ledger | All 17 testing categories | NOT STARTED |
| P2-058 | GST & Compliance | GSTR-2B Reconciliation | All 17 testing categories | NOT STARTED |
| P2-059 | GST & Compliance | GSTR-1 / 3B Returns | All 17 testing categories | NOT STARTED |
| P2-060 | GST & Compliance | E-Invoice Compliance | All 17 testing categories | NOT STARTED |
| P2-061 | GST & Compliance | E-Way Bill Compliance | All 17 testing categories | NOT STARTED |
| P2-062 | GST & Compliance | GST Reports | All 17 testing categories | NOT STARTED |
| P2-063 | Accounting & ERP | Chart of Accounts | All 17 testing categories | NOT STARTED |
| P2-064 | Accounting & ERP | Journal Entries | All 17 testing categories | NOT STARTED |
| P2-065 | Accounting & ERP | Bank & Cash Accounts | All 17 testing categories | NOT STARTED |
| P2-066 | Accounting & ERP | Financial Periods | All 17 testing categories | NOT STARTED |
| P2-067 | Accounting & ERP | Financial Reports & ERP Exports | All 17 testing categories | NOT STARTED |
| P2-068 | Reports & Analytics | Reports Overview & Trends | All 17 testing categories | NOT STARTED |
| P2-069 | Reports & Analytics | Sales Reports | All 17 testing categories | NOT STARTED |
| P2-070 | Reports & Analytics | Purchase Reports | All 17 testing categories | NOT STARTED |
| P2-071 | Reports & Analytics | Inventory Reports | All 17 testing categories | NOT STARTED |
| P2-072 | Reports & Analytics | Financial Summary Report | All 17 testing categories | NOT STARTED |
| P2-073 | Reports & Analytics | Online Store Reports | All 17 testing categories | NOT STARTED |
| P2-074 | AI Intelligence | AI Business Insights | All 17 testing categories | NOT STARTED |
| P2-075 | AI Content Studio | AI Content Generator | All 17 testing categories | NOT STARTED |
| P2-076 | Business Management | Business Profile & GSTINs | All 17 testing categories | NOT STARTED |
| P2-077 | Branch Management | Branch Directory | All 17 testing categories | NOT STARTED |
| P2-078 | Branch Management | Branch Detail Page | All 17 testing categories | NOT STARTED |
| P2-079 | Employee Management | Employee & Role Directory | All 17 testing categories | NOT STARTED |
| P2-080 | HR & Payroll | Attendance & Shifts | All 17 testing categories | NOT STARTED |
| P2-081 | HR & Payroll | Leaves Management | All 17 testing categories | NOT STARTED |
| P2-082 | HR & Payroll | Payroll & Payslips | All 17 testing categories | NOT STARTED |
| P2-083 | HR & Payroll | POS Cash Drawer Sessions | All 17 testing categories | NOT STARTED |
| P2-084 | HR & Payroll | Staff Performance | All 17 testing categories | NOT STARTED |
| P2-085 | Notifications & Messaging | In-App Notifications Inbox | All 17 testing categories | NOT STARTED |
| P2-086 | Notifications & Messaging | Notification Detail Page | All 17 testing categories | NOT STARTED |
| P2-087 | Notifications & Messaging | Notification Preferences | All 17 testing categories | NOT STARTED |
| P2-088 | Notifications & Messaging | Store Notifications | All 17 testing categories | NOT STARTED |
| P2-089 | Notifications & Messaging | WhatsApp & SMS Engine | All 17 testing categories | NOT STARTED |
| P2-090 | Subscription & Billing | Subscription Plans & Invoices | All 17 testing categories | NOT STARTED |
| P2-091 | Business Support | Support Tickets Overview | All 17 testing categories | NOT STARTED |
| P2-092 | Business Support | Create Support Ticket | All 17 testing categories | NOT STARTED |
| P2-093 | Business Support | Help Center | All 17 testing categories | NOT STARTED |
| P2-094 | Business Support | Support Ticket Detail & Replies | All 17 testing categories | NOT STARTED |

---

## 10. Missing Information & Discovery Limitations

1. **Runtime Feature Flag State Not Queried:** Because discovery is strictly READ-ONLY against source code (no live DB queries or running server checks), the current production/dev enabled state of the 6 `PlatformConfig`-gated feature flags (`KHATA_LEDGER`, `STORE_PICKUP_RESERVATION`, `LOYALTY_WALLET_SUITE`, `ADVANCED_ACCOUNTING_ERP`, `HR_PAYROLL_SUITE`, `B2B_WHOLESALE_PORTAL`) and `ONLINE_SHOP` plan entitlement must be verified during real-time QA execution.
2. **Dynamic Role Module Matrix Overrides:** `RoleModulePermission` rows in PostgreSQL can override default RBAC visibility/CRUD permissions at runtime; live QA must verify both default and customized role matrices.
3. **External Provider Sandbox Status:** Live connectivity for Razorpay, Gemini AI, WhatsApp/SMS providers, Mailtrap/SMTP, and custom domain DNS/SSL verification cannot be confirmed statically.
4. **Operation Row Compression:** Section 6 itemizes every operation individually for `MOD-01` through `MOD-10` and summarizes grouped sub-module operations for `MOD-11` through `MOD-26` to keep the table readable; total cataloged operations = **214**.


---

# P1 – REAL-TIME BUSINESS QA TEST ENVIRONMENT SETUP

> **Execution Date:** 2026-12-23  
> **Mode:** Safety Verification & Setup Feasibility Audit (Stopped Before Record Creation)  
> **Final P1 Status:** **NOT READY** (Blocked by unverified non-production isolation & stopped local services)

> [!CAUTION]
> **NO accounts, businesses, employees, products, or database records were created in P1.**  
> Environment safety verification revealed that `.env.local` has `NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false` and no `FIREBASE_AUTH_EMULATOR_HOST`, pointing directly to the hosted Firebase project `vaiga-valagam` and Cloud SQL Data Connect service `vanigavalagam` (`vanigavalagam-fdc`, `us-east4`). Per P1 Section 2 safety rules, record creation was halted immediately until an isolated non-production environment (or local emulators) is explicitly started and confirmed.

---

## 1. P1 Environment Safety Verification

| Check | Observed Value / Status | Safe for Test Creation? | Notes |
|---|---|---|---|
| Application URL (`NEXT_PUBLIC_APP_URL`) | `http://localhost:8080` | No server running | Port `8080` is not listening |
| Firebase Project ID | `vaiga-valagam` (single default project in `.firebaserc`) | **NO / Unverified** | No separate `dev` or `staging` project alias configured |
| Firebase Auth Emulator (`FIREBASE_AUTH_EMULATOR_HOST`) | **Not Set** (port `9099` not listening) | **NO** | Auth requests would hit hosted Firebase Auth for `vaiga-valagam` |
| Data Connect Emulator (`NEXT_PUBLIC_USE_DATACONNECT_EMULATOR`) | `false` (port `9399` not listening) | **NO** | DB requests would hit hosted Cloud SQL (`vanigavalagam-fdc` / `fdcdb` in `us-east4`) |
| Local Emulator Data Dir (`dataconnect/.dataconnect/pgliteData`) | Present (`True`) | Ready if started | Local PGlite data exists and is configured in `firebase.json` |
| Service Account (`GOOGLE_APPLICATION_CREDENTIALS`) | Configured (value withheld) | Caution | Grants Admin SDK access to hosted `vaiga-valagam` |
| Email Provider (`EMAIL_PROVIDER`) | `mailtrap_sandbox` (Inbox ID: `5081989`) | Yes (Sandbox) | `SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL=true` |
| Payment Provider (`ENABLE_MOCK_PAYMENTS`) | `true` | Yes (Mock) | Mock payments enabled |
| SMS Provider (`SMS_PROVIDER`) | `GENERIC_HTTP` (`SMS_API_URL` set, value withheld) | **Caution** | Verify sandbox/non-live endpoint before any messaging test |
| AI Provider (`GEMINI_API_KEY`) | Configured (value withheld) | External API | Live Gemini API calls consume quota |
| Local File Storage (`.storage`) | Present (`support-attachments/`, `business-categories.json`) | Ready | No `public/` directory found in workspace root |
| Active Local Ports Checked | `3000, 8080, 9099, 9399, 9400, 5000, 5001, 4000, 5432, 5433` | **None listening** | App server and emulators are currently stopped |

---

## 2. Business Owner Account

- **Status:** **BLOCKED (Not Created)**
- **Reason:** Halted prior to registration because Firebase Auth and Data Connect are not pointed at local emulators or a confirmed isolated staging project, and the app server on port `8080` is not running.
- **No credentials generated or stored.**

---

## 3. Test Business Details

- **Status:** **BLOCKED (Not Created)**
- **Target Configuration (Pending Safe Environment):**
  - Country: `IN` (India)
  - Currency: `INR`
  - Timezone: `Asia/Kolkata`
  - GST Registration Status: To be configured honestly as test/unregistered or provisional (no fabricated verified GSTIN)

---

## 4. Store Type Configuration

Inspected supported store types from `src/lib/shop/store-types.js` (read-only):

| Canonical Store Type ID | Accepted Legacy/Display Labels |
|---|---|
| `mobile_electronics` | Mobile & Electronics, Mobile Shop, Electronics Shop |
| `pharmacy_medical` | Pharmacy & Medical, Pharmacy |
| `grocery_supermarket` | Grocery & Supermarket, Grocery Store, Supermarket |
| `fashion_clothing` | Fashion & Clothing, Clothing & Fashion |
| `footwear` | Footwear |
| `beauty_cosmetics` | Beauty & Cosmetics, Beauty Parlour, Beauty Parlours |
| `furniture_appliances` | Furniture & Home Appliances |
| `hardware_electricals` | Hardware & Electricals |
| `jewellery` | Jewellery, Jewelry |
| `general_retail` | General Retail, General Retail Store, Multi-branch Business |

- **Selected Store Type:** Not yet created (blocked). *Recommended for realistic 100-product QA dataset with clear HSN/GST slabs and variants:* `grocery_supermarket` or `mobile_electronics` or `general_retail`.

---

## 5. Employee Account

- **Status:** **BLOCKED (Not Created)**
- **Reason:** Depends on Business Owner account and test business creation in a verified non-production environment.

---

## 6. Employee Role and Permissions

Available non-admin roles verified from `src/lib/auth/rbac.js`:
- `BUSINESS_OWNER` (26 default nav modules)
- `BUSINESS_ADMIN` (26 default nav modules; lacks `business:write`, `subscription:manage`)
- `BRANCH_MANAGER` (23 default nav modules)
- `CASHIER` (9 default nav modules; `pos:write`, `crm:read`, `crm:write`, `inventory:read`)
- `SALES_STAFF` (10 default nav modules; same as `CASHIER` + `/dashboard/shop`)
- `EMPLOYEE` (10 default nav modules; same as `SALES_STAFF`)

### Account Verification Table

| Account Type | Created | Verified | Login Tested | Role Correct | Business Association | Status |
|---|---|---|---|---|---|---|
| Business Owner | No | No | No | N/A | N/A | BLOCKED (Env Safety / Services Stopped) |
| Employee | No | No | No | N/A | N/A | BLOCKED (Depends on Business Owner) |

---

## 7. Business Configuration

- **Status:** **BLOCKED (Not Configured)**
- **Reason:** No test business created yet.

---

## 8. Product Dataset – Exactly 100 Products

- **Count Created:** **0 / 100** (Blocked pending safe isolated environment)

| Product ID | Product Name | Category | SKU | HSN | GST | Purchase Price | Selling Price | Stock | Image Status | Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| — | *Not created — halted for environment safety* | — | — | — | — | — | — | — | BLOCKED | BLOCKED |

---

## 9. Product Image Verification

- **Status:** **BLOCKED (Not Executed)**
- **Observation:** Workspace has `.storage/` (`support-attachments/`, `business-categories.json`) but no `public/` directory was found. Image upload handler (`/api/v1/shop/banners/upload`) and persistence must be verified once the local server and safe database are running.

---

## 10. HSN and GST Verification

- **Status:** **NOT STARTED (Blocked pending product creation)**
- **Requirement for Retry:** Each of the 100 products must be mapped to an authoritative Indian HSN code and applicable GST slab (e.g., 0%, 5%, 12%, 18%, 28%) with classification basis documented and provisional items clearly marked.

---

## 11. Database Persistence

- **Status:** **NOT EXECUTED**
- **Reason:** No records were written; Data Connect emulator (`127.0.0.1:9399`) is not running and `NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false`.

---

## 12. Foundational Data Preparation

- **Status:** **NOT STARTED (0 records created)**
- All foundational entities (categories, 100 products, opening stock, suppliers, branches, employee, customers, settings) remain pending until the isolated environment blocker is resolved.

---

## 13. Environment Issues and Blockers

| Issue ID | Module | Problem | Severity | Root Cause | Business Impact | Recommended Fix | Retest Status |
|---|---|---|---|---|---|---|---|
| ENV-001 | Environment / DB | `NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false` points directly to hosted Cloud SQL (`vanigavalagam-fdc`) | CRITICAL | `.env.local` targets hosted project `vaiga-valagam` with no separate staging project | Risk of polluting or breaking live/shared data during QA | Switch to local Firebase emulators (`9099` / `9399`) or confirm a dedicated staging Firebase project | OPEN |
| ENV-002 | Environment / Auth | `FIREBASE_AUTH_EMULATOR_HOST` is not configured | CRITICAL | Firebase Auth points directly to hosted project `vaiga-valagam` | Test user registration would create accounts in hosted Auth | Enable Firebase Auth emulator on `127.0.0.1:9099` or confirm isolated staging project | OPEN |
| ENV-003 | Environment / Runtime | Local Next.js server (`8080`) and emulators (`9099`, `9399`) are not running | HIGH | Services were not started before P1 execution | Cannot run real registration, API, or browser verification flows | Start Firebase emulators and `npm run dev` before resuming P1 | OPEN |
| ENV-004 | Messaging / Config | `SMS_PROVIDER=GENERIC_HTTP` with configured `SMS_API_URL` | MEDIUM | Live-looking SMS endpoint configured in `.env.local` | Risk of accidental outbound SMS during later QA tests | Verify SMS endpoint is sandboxed or disable outbound dispatch before P2 | OPEN |
| ENV-005 | RBAC / Support | Default Staff roles lack `support:read` permission | MEDIUM | `src/lib/auth/rbac.js` lists Staff in `/dashboard/support` `allowedRoles` but omits `support:read` from defaults | Staff cannot access Support module by default | Confirm intended behavior and document/fix before P2-091..P2-094 | OPEN |

---

## 14. Recommended Fixes (Before Re-Running P1)

1. **Choose an Isolated Environment (Required):**
   - **Option A (Recommended — Local Emulators):** Run Firebase Auth + Data Connect emulators (`127.0.0.1:9099` and `127.0.0.1:9399` using existing `firebase.json` and `dataconnect/.dataconnect/pgliteData`), configure `.env.local` with `NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=true` and `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, then start `npm run dev` (`http://localhost:8080`).
   - **Option B (Hosted Non-Production Confirmation):** Explicitly confirm in writing that `vaiga-valagam` / `vanigavalagam-fdc` is a dedicated disposable QA/staging project (NOT production) and start `npm run dev` (`http://localhost:8080`).
2. **Confirm Safe Email & SMS Capture:** Keep `EMAIL_PROVIDER=mailtrap_sandbox` (Inbox `5081989`) and `ENABLE_MOCK_PAYMENTS=true`; confirm `SMS_API_URL` cannot send real SMS messages.
3. **Confirm Target Store Type:** Specify preferred store type from the 10 supported types (or approve `grocery_supermarket` / `general_retail`) before creating the 100-product dataset.
4. **Browser Availability:** Ensure Microsoft Edge is available (or delegate browser steps to the browser subagent if running interactive UI checks).

---

## 15. P2 Readiness Assessment

| Readiness Criterion | Status |
|---|---|
| 1. Non-production environment confirmed | **FAIL / BLOCKED** |
| 2. Business Owner account created and verified | **BLOCKED** |
| 3. Test business created | **BLOCKED** |
| 4. Store type configured | **BLOCKED** |
| 5. Employee created and verified | **BLOCKED** |
| 6. Employee role and permissions verified | **BLOCKED** |
| 7. Exactly 100 products created | **BLOCKED (0/100)** |
| 8. Product images verified | **BLOCKED** |
| 9. HSN and GST configuration verified | **BLOCKED** |
| 10. Database persistence verified | **BLOCKED** |
| 11. Foundational data prepared | **BLOCKED** |
| 12. All setup blockers documented | **PASS** |

**Overall P1 Status:** **NOT READY**  
**P2 Module Testing:** Must NOT begin until `ENV-001`, `ENV-002`, and `ENV-003` are resolved and P1 setup is executed safely.


---

# P1-B – Hosted QA/Staging Environment Verification

> **Verification Date & Time:** 2026-12-23T15:35:00+05:30  
> **Mode:** STRICT READ-ONLY Verification (Zero writes, zero accounts created, zero messages/payments sent, no secrets exposed)  
> **Final Environment Status:** **`NOT_VERIFIED`**  
> **P1 Account/Data Creation Permitted?** **NO** (Only `VERIFIED_QA` allows proceeding to hosted P1 creation.)

---

## 1. Firebase Project Identity

Verified via `.firebaserc`, `firebase.json`, service account metadata (non-secret fields only), and read-only `firebase projects:list --json`:

| Property | Observed Value |
|---|---|
| Exact Project ID | `vaiga-valagam` |
| Project Display Name | `Vaniga Valagam` |
| Project Number | `876448425690` |
| Project Aliases (`.firebaserc`) | `default` → `vaiga-valagam` (no `dev`, `qa`, `staging`, or `prod` aliases) |
| Hosting Site Resource | `vaiga-valagam` |
| Project State | `ACTIVE` |
| Project Labels | `{"firebase": "enabled"}` (**No `environment`, `staging`, `qa`, `dev`, or `production` label**) |
| Total Projects Under Account | **1** (no separate QA/staging Firebase project exists) |
| Service Account Project ID | `vaiga-valagam` (`vaiga-valagam.iam.gserviceaccount.com`) |

**Evidence of Isolation:** **NONE.** Only a single Firebase project exists under the authenticated CLI account, and it carries no QA/staging label or alias.

---

## 2. Firebase Authentication Target

Verified from `.env.local` (keys/non-secret flags), `src/lib/firebase/config.js`, `src/lib/firebase/admin.js`, and `src/lib/firebase/auth.js`:

- **Targeted Project:** `vaiga-valagam` (`vaiga-valagam.firebaseapp.com`).
- **Auth Emulator Configured:** **No** (`FIREBASE_AUTH_EMULATOR_HOST` and `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` are unset; `src/lib/firebase/auth.js` does not call `connectAuthEmulator`).
- **Points to Hosted Auth:** **Yes.**
- **Dedicated to QA?:** **Unverified / No evidence.** No separate QA Auth project or tenant isolation exists.
- **Production User Presence:** Not inspected (per strict rule not to list or export personal user data).

---

## 3. Data Connect / Cloud SQL Target

Verified from `dataconnect/dataconnect.yaml`, `dataconnect/example/connector.yaml`, `src/dataconnect-generated/esm/index.esm.js`, `src/lib/firebase/dataconnect.js`, `src/lib/firebase/dataconnectAdmin.js`, and `.env.local`:

| Property | Observed Value |
|---|---|
| Service ID | `vanigavalagam` |
| Region / Location | `us-east4` |
| Connector ID | `example` |
| Cloud SQL Instance ID | `vanigavalagam-fdc` |
| Database Name | `fdcdb` |
| Schema Validation Mode | `COMPATIBLE` |
| Emulator Flag (`NEXT_PUBLIC_USE_DATACONNECT_EMULATOR`) | `false` |
| Client SDK Hookup (`src/lib/firebase/dataconnect.js`) | Points directly to cloud Firebase Data Connect (no emulator connect call) |
| Admin SDK Hookup (`src/lib/firebase/dataconnectAdmin.js`) | Executes GraphQL directly against `vanigavalagam` / `us-east4` via Admin SDK |
| Separate QA Database / Schema? | **No evidence.** Only one database (`fdcdb`) and one instance (`vanigavalagam-fdc`) are configured. |
| Write Access Scope | Configured service account (`vaiga-valagam.iam.gserviceaccount.com`) has Admin SDK access to `fdcdb`. |

---

## 4. Hosting & Application Target

- **Configured `NEXT_PUBLIC_APP_URL`:** `http://localhost:8080` (local development target; server currently stopped).
- **Firebase Hosting Site:** `vaiga-valagam` (from `firebase projects:list --json`).
- **Target Classification:** **Local development app wired to a single unlabelled hosted Firebase/Cloud SQL backend.**

---

## 5. External Integration Safety

| Integration | Config Evidence (No Secrets) | Safety Assessment |
|---|---|---|
| Email (`EMAIL_PROVIDER`) | `mailtrap_sandbox`, Inbox ID `5081989`, from domain `vanigavalagam.local` | **SAFE (Sandbox)** |
| Payments (`ENABLE_MOCK_PAYMENTS`) | `true` (no live Razorpay credentials in `.env.local`) | **SAFE (Mock)** |
| SMS (`SMS_PROVIDER`) | `GENERIC_HTTP`, `SMS_API_URL` host = `webhook.site` | **SAFE (Webhook sink — not a live SMS carrier)** |
| WhatsApp | Not configured (`WHATSAPP_*` vars absent in `.env.local`) | **SAFE (Disabled)** |
| AI (`GEMINI_API_KEY`) | Configured (value withheld) | **CAUTION (Live external API quota)** |

---

## 6. Risk Findings & Severity

| Risk ID | Area | Finding | Severity | Impact |
|---|---|---|---|---|
| RISK-001 | Firebase Project Isolation | Only one Firebase project (`vaiga-valagam`, `"Vaniga Valagam"`) exists; no `qa`/`staging`/`dev` project or alias | **CRITICAL** | Cannot prove hosted Auth and Cloud SQL are isolated from production or shared data |
| RISK-002 | Auth Emulator | `FIREBASE_AUTH_EMULATOR_HOST` unset; `src/lib/firebase/auth.js` always targets hosted Auth | **HIGH** | Registration writes directly to hosted Firebase Auth |
| RISK-003 | Data Connect Emulator | `NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false`; Admin SDK targets Cloud SQL `vanigavalagam-fdc/fdcdb` | **HIGH** | All DB mutations write directly to hosted Cloud SQL |
| RISK-004 | Credential Separation | Single service account for `vaiga-valagam` with no separate QA/prod credentials | **HIGH** | Accidental writes cannot be prevented by credential scoping |
| RISK-005 | Gemini AI Quota | `GEMINI_API_KEY` is live/configured | **LOW** | AI module tests would consume real API quota |

---

## 7. Final Environment Status & Decision

- **Final Environment Status:** **`NOT_VERIFIED`**
- **Is P1 Account/Data Creation Permitted on Hosted `vaiga-valagam`?** **NO.** Strong evidence of production isolation does NOT exist (only one unlabelled Firebase project and one Cloud SQL instance exist).
- **Recommended Safe Path:** Use **Option A (Local Emulators)** with `firebase.json` (`127.0.0.1:9099` Auth emulator + `127.0.0.1:9399` Data Connect emulator backed by existing `dataconnect/.dataconnect/pgliteData`), **OR** provision a dedicated `vaiga-valagam-qa` / `staging` Firebase project before attempting hosted QA setup.
- **No source code, `.env` files, accounts, or database records were modified during P1-B.**


---

# P1-C – Existing Cloud Database Connectivity Verification

> **Verification Date & Time:** 2026-12-23T15:41:00+05:30  
> **Mode:** STRICT READ-ONLY (No emulators, no PGlite, no DB writes, no account creation, no server started, no secrets exposed)  
> **Final Status:** **`CONNECTED_BUT_SHARED_DATA_RISK`**  
> **Next Stage:** Await explicit user approval before creating any isolated QA account, business, employee, or 100-product dataset.

---

## 1. Existing Cloud Database & Data Connect Connectivity

Executed a strictly read-only aggregate GraphQL query (zero PII, zero emails/phones/names) via Firebase Admin Data Connect SDK against the hosted service:

| Property | Observed Value |
|---|---|
| Firebase Project ID | `vaiga-valagam` (`#876448425690`) |
| Data Connect Service ID | `vanigavalagam` |
| Data Connect Connector ID | `example` |
| Region / Location | `us-east4` |
| Cloud SQL Instance ID | `vanigavalagam-fdc` |
| Database Name | `fdcdb` |
| Emulator Mode | **Disabled** (`NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false`) |
| Read-Only Connectivity Status | **CONNECTED** (`3,395 ms` latency) |

### Read-Only Aggregate Snapshot (No PII)

| Entity | Total Count (Sampled) | Breakdown / Notes |
|---|---|---|
| `businesses` (`limit: 100`) | **78** | **75** active · Types: `Grocery Store` (55), `Supermarket` (10), `Beauty Parlours` (5), `General Retail Store` (3), `Pharmacy` (2), `Beauty & Cosmetics` (1), `Grocery & Supermarket` (1), `UNSPECIFIED` (1) |
| `branches` (`limit: 200`) | **94** | **93** active |
| `products` (`limit: 500`) | **141** | **136** active |
| `onlineShops` (`limit: 100`) | **3** | **3** enabled, **3 published** |
| `subscriptionPlans` (`limit: 50`) | **9** | `GOLD_5150`, `CUSTOM_94526`, `UNLIM_1796617375275`, `FREE_94526`, `TRAIL`, `TR12`, `UPG_86534`, `CST70`, `UNLIM_1796617425993` |

---

## 2. Hosted Firebase Authentication Connectivity

- **Project Target:** `vaiga-valagam` (`vaiga-valagam.firebaseapp.com`).
- **Admin Auth SDK Initialization:** **PASS** (`true`).
- **Hosted Endpoint Reachability:** **CONNECTED** (`identitytoolkit.googleapis.com/v1/projects/vaiga-valagam/accounts:lookup` returned `HTTP 400` on empty `{}` body in `1,179 ms`, confirming live endpoint reachability and valid API key without authenticating or registering any user).
- **Email Verification Configuration:**
  - `EMAIL_PROVIDER=mailtrap_sandbox` (Inbox ID `5081989`, `sandbox: true`, from domain `vanigavalagam.local`)
  - `SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL=true`
  - `dispatchFirebaseVerificationEmail` routes transactional verification emails through Mailtrap Sandbox when configured.
- **No users were listed, registered, or authenticated.**

---

## 3. Local Application Server Status

- **Target URL:** `http://localhost:8080`
- **Status:** **STOPPED** (not started during P1-C, per instruction).
- **Connectivity Assessment:** Because the underlying Admin SDK and REST Auth endpoint are reachable directly from this host using the exact `.env.local` configuration, the local Next.js application is expected to connect to the same cloud services once started.

---

## 4. Production / Shared-Data Risk Assessment

1. **Database Is Populated (Shared-Data Risk):** The existing `fdcdb` database contains **78 businesses (75 active), 94 branches, 141 products (136 active), 3 published online shops, and 9 subscription plans**.
2. **Mixed/Test-Like Plan Artifacts Observed:** Plan codes such as `CUSTOM_94526`, `UNLIM_1796617375275`, `UNLIM_1796617425993`, `FREE_94526`, `UPG_86534`, `CST70`, `TRAIL`, and `TR12` suggest prior QA/development testing activity has already used this shared database — however, **3 published online shops** and **75 active businesses** exist, so it must NOT be treated as a clean disposable environment without user confirmation.
3. **Isolation Controls Required If Approved:** Any future P1 records must be strictly scoped to a single brand-new uniquely named test business (`grocery_supermarket`), using unique test email addresses captured in Mailtrap Sandbox, with **zero modifications** to any of the 78 existing businesses, 94 branches, 141 products, or 3 published online shops, and **zero** public storefront publishing.

---

## 5. Remaining Blockers

- **Explicit User Approval Required:** Confirm that creating **one new isolated test Business Owner, one new `grocery_supermarket` test business, one new test Employee, and 100 new products** inside the existing shared `vaiga-valagam` / `vanigavalagam-fdc` (`fdcdb`) cloud database (without touching any existing records) is approved.
- **Dev Server Approval:** Confirm starting `npm run dev` on port `8080` to run the real application registration/API flows.

---

## 6. Next Recommended Step

Upon explicit approval:
1. Start the local Next.js server (`http://localhost:8080`) pointing to the existing `vaiga-valagam` cloud services.
2. Execute **P1** using a strictly isolated new Business Owner (`grocery_supermarket` store type), verified via Mailtrap Sandbox (`5081989`), without modifying any existing business or publishing to the public storefront.
3. Create the dedicated test employee, categories, foundational data, and **100 realistic grocery/supermarket products** with verified HSN/GST classifications and relevant images.


---

# P1-D – Complete QA Account, Role & Business Data Preflight

> **Preflight Date & Time:** 2026-12-23T15:47:00+05:30  
> **Mode:** STRICT READ-ONLY Preflight Audit (Zero accounts, businesses, branches, employees, products, or records created; zero code/config modified; zero secrets exposed)  
> **Target Environment:** Existing Firebase project `vaiga-valagam` · Data Connect `vanigavalagam` / `vanigavalagam-fdc` (`fdcdb`, `us-east4`) · App URL `http://localhost:8080` · Store Type `grocery_supermarket`  
> **Final Preflight Status:** **`READY_FOR_EXPLICIT_APPROVAL`**

---

## 1. Complete Supported Role Inventory

Verified across `src/lib/auth/rbac.js`, `src/lib/employee/service.js`, `dataconnect/schema/schema.gql`, and a read-only query of `roles` in `fdcdb` (`DISTINCT_ROLE_CODES_IN_DB`: `BUSINESS_OWNER`, `BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`):

| Role ID | Display Name | Creation Method | Default Permissions | Main Modules (Default) | Branch Restriction | Data Restriction | Custom Matrix? | Multi-Role / Employee? |
|---|---|---|---|---|---|---|---|---|
| `BUSINESS_OWNER` | Business Owner | Auto-created during `/register` (or assigned by Owner) | 26 perms (`store:*`, `business:read/write`, `branch:manage`, `employee:read/manage`, `pos:write/refund`, `inventory:read/write`, `crm:read/write`, `expense:read/write/approve`, `loyalty:manage`, `subscription:read/manage`, `reports:read`, `support:read/write`) | **26 / 26** | All branches (`ALL`) | Own business tenant only | Yes (30 rows in `role_module_permissions`) | Schema allows unique `(membershipId, roleId, branchId)`; UI assigns 1 role per membership |
| `BUSINESS_ADMIN` | Business Admin | Employee Management (`/dashboard/employees`) | Same as Owner **except** omits `business:write` and `subscription:manage` | **26 / 26** (read-only on Business Profile & Subscription) | All branches | Own business tenant only | Yes | Same |
| `BRANCH_MANAGER` | Branch Manager | Employee Management | `store:orders:manage`, `branch:manage`, `employee:read/manage`, `pos:write/refund`, `inventory:read/write`, `crm:read/write`, `expense:read/write`, `reports:read`, `support:read/write` | **23 / 26** (excludes `/dashboard`, `/dashboard/business`, `/dashboard/subscription`) | Assigned branch (`SINGLE`) | Branch-scoped | Yes | Same |
| `CASHIER` | Cashier | Employee Management | `pos:write`, `crm:read`, `crm:write`, `inventory:read` | **9 / 26** (`hr`, `customers`, `khata`, `pickup`, `products`, `inventory`, `pos`, `notifications`, `workspace`) | Assigned branch (`SINGLE`) | Branch-scoped, no refunds/deletes/cost config | Yes | Same |
| `SALES_STAFF` | Sales Staff | Employee Management | `pos:write`, `crm:read`, `crm:write`, `inventory:read` | **10 / 26** (same as `CASHIER` + `/dashboard/shop`) | Assigned branch (`SINGLE`) | Branch-scoped | Yes | Same |
| `EMPLOYEE` | Employee | Employee Management | `pos:write`, `crm:read`, `crm:write`, `inventory:read` | **10 / 26** (same as `SALES_STAFF`) | Assigned branch (`SINGLE`) | Branch-scoped | Yes | Same |

*(Note: `SUPER_ADMIN` is platform-level and strictly excluded from business QA scope. `CUSTOMER` is storefront-level and strictly excluded.)*

---

## 2. Complete Role Permission Matrix (All 26 Business Main Modules)

Legend: **V** = Visible/View · **C** = Create · **U** = Update · **D** = Delete/Deactivate · **A** = Approve/Refund · **E** = Export · **—** = Denied

| # | Module (Route) | `BUSINESS_OWNER` | `BUSINESS_ADMIN` | `BRANCH_MANAGER` | `CASHIER` | `SALES_STAFF` | `EMPLOYEE` |
|---|---|---|---|---|---|---|---|
| 1 | Business Dashboard (`/dashboard`) | V | V | — | — | — | — |
| 2 | Staff Workspace (`/dashboard/workspace`) | V | V | V | V | V | V |
| 3 | POS & Sales (`/dashboard/pos`) | V,C,U,A | V,C,U,A | V,C,U,A | V,C | V,C | V,C |
| 4 | Customer CRM (`/dashboard/customers`) | V,C,U,D | V,C,U,D | V,C,U,D | V,C,U | V,C,U | V,C,U |
| 5 | Digital Khata (`/dashboard/khata`) | V,C,U,A,E | V,C,U,A,E | V,C,U,A,E | V,C,E | V,C,E | V,C,E |
| 6 | Store Pickup (`/dashboard/pickup`) | V,C,U,A | V,C,U,A | V,C,U,A | V,U | V,U | V,U |
| 7 | Product Management (`/dashboard/products`) | V,C,U,D | V,C,U,D | V,C,U,D | V | V | V |
| 8 | Inventory Management (`/dashboard/inventory`) | V,C,U,D,A | V,C,U,D,A | V,C,U,D,A | V | V | V |
| 9 | Supplier Management (`/dashboard/suppliers`) | V,C,U,D | V,C,U,D | V,C,U,D | — | — | — |
| 10 | Purchase Management (`/dashboard/purchases`) | V,C,U,D,A | V,C,U,D,A | V,C,U,D,A | — | — | — |
| 11 | B2B Wholesale (`/dashboard/b2b`) | V,C,U,E | V,C,U,E | V,C,U,E | — | — | — |
| 12 | Online Shop (`/dashboard/shop`) | V,C,U,D,A | V,C,U,D,A | V,U (Orders) | — | V | V |
| 13 | Offers & Loyalty (`/dashboard/offers`) | V,C,U,D | V,C,U,D | V (read only) | — | — | — |
| 14 | Expense Management (`/dashboard/expenses`) | V,C,U,D,A | V,C,U,D,A | V,C (no approve) | — | — | — |
| 15 | GST & Compliance (`/dashboard/gst`) | V,C,U,E | V,E | V,E | — | — | — |
| 16 | Accounting & ERP (`/dashboard/accounting`) | V,C,U,A,E | V,C,U,A,E | V,C,U,A,E | — | — | — |
| 17 | Reports & Analytics (`/dashboard/reports`) | V,E | V,E | V,E | — | — | — |
| 18 | AI Intelligence (`/dashboard/ai-insights`) | V,C | V,C | V,C | — | — | — |
| 19 | AI Content Studio (`/dashboard/ai-content`) | V,C | V,C | V,C | — | — | — |
| 20 | Business Management (`/dashboard/business`) | V,U | V (read-only) | — | — | — | — |
| 21 | Branch Management (`/dashboard/branch`) | V,C,U,D | V,C,U,D | V,C,U,D | — | — | — |
| 22 | Employee Management (`/dashboard/employees`) | V,C,U,D | V,C,U,D | V,C,U,D | — | — | — |
| 23 | HR, Attendance & Payroll (`/dashboard/hr`) | V,C,U,A,E | V,C,U,A,E | V,C,U,A,E | V,C (own) | V,C (own) | V,C (own) |
| 24 | Notifications & Messaging (`/dashboard/notifications`) | V,C,U | V,C,U | V,C,U | V,U (own) | V,U (own) | V,U (own) |
| 25 | Subscription & Billing (`/dashboard/subscription`) | V,C,U,E | V (read-only) | — | — | — | — |
| 26 | Business Support (`/dashboard/support`) | V,C,U | V,C,U | V,C,U | —* | —* | —* |

### Identified Permission Mismatches (Not Fixed — Read-Only Audit)
1. **Support Module Mismatch (`MISMATCH-01`):** `CASHIER`, `SALES_STAFF`, and `EMPLOYEE` are listed in `allowedRoles` for `/dashboard/support`, but lack `support:read` in `ROLE_DEFAULT_PERMISSIONS`, so sidebar hides it and route guard denies access by default.
2. **Sidebar Grouping Mismatch (`MISMATCH-02`):** 7 routes (`hr`, `b2b`, `khata`, `pickup`, `accounting`, `ai-insights`, `ai-content`) are missing from `NAV_GROUPS` in `ProtectedShell.jsx` and fall into the generic `"Workspace"` sidebar group.
3. **Branch Manager Landing Gap (`MISMATCH-03`):** `BRANCH_MANAGER` can access 23 modules but is blocked from `/dashboard` (overview dashboard) because default redirect is `/dashboard/branch`.
4. **Dynamic DB Overrides (`MISMATCH-04`):** `role_module_permissions` currently has **30** rows in `fdcdb` which dynamically overlay defaults at runtime via `applyModuleMatrixToPermissions()`.

---

## 3. Minimum Required QA Account Count

Because each role has distinct default permissions and branch scoping, **separate accounts per role** are recommended so role isolation is tested accurately without permission contamination:

| Account | Actual Role | Required | Purpose | Modules Covered |
|---|---|---|---|---|
| QA Owner | `BUSINESS_OWNER` | **Yes (1)** | Primary tenant owner; full CRUD, GST, billing, settings | All **26 / 26** modules |
| QA Admin | `BUSINESS_ADMIN` | **Yes (1)** | Verify read-only restrictions on `business:write` & `subscription:manage` | 26 / 26 (restricted writes) |
| QA Branch Manager | `BRANCH_MANAGER` | **Yes (1)** | Verify single-branch scoping, PO/inventory/expense/HR ops | 23 / 26 modules |
| QA Cashier | `CASHIER` | **Yes (1)** | Verify POS billing, CRM/Khata/Pickup, denial of `/dashboard/shop` & back-office | 9 / 26 modules |
| QA Sales Staff | `SALES_STAFF` | **Yes (1)** | Verify POS + `/dashboard/shop` read access & denial of admin modules | 10 / 26 modules |
| QA Employee | `EMPLOYEE` | **Yes (1)** | Verify general employee self-service (HR attendance/leave/payslip) & restrictions | 10 / 26 modules |

- **Minimum Recommended Total Accounts:** **6** (**1 Business Owner + 5 separate Employee accounts**).
- **Important Quota Requirement:** The `FREE` plan in `register.js` allows only `maxBranches: 1, maxUsers: 2`. Therefore, the QA business **must** be registered on **`BASIC`** (`TRIAL`, `maxBranches: 3, maxUsers: 10`) or **`PREMIUM`** (`TRIAL`, `maxBranches: 25, maxUsers: 100`).

---

## 4. Business Owner Registration Requirements (`src/lib/auth/register.js`)

- **Mandatory Fields:** `ownerFullName` (2–120 chars), `ownerEmail` (valid, non-disposable), `password` (≥8 chars, must contain letters + digits), `businessName` (2–150 chars), `businessEmail` (non-disposable), `branchName` (default `"Main Branch"`), `branchCode` (`^[A-Z0-9-]{2,20}$`), `addressLine1`, `city`, `state`, `postalCode`, `country` (`"IN"`), `currency` (`"INR"`), `timezone` (`"Asia/Kolkata"`), `planCode` (`BASIC`), `billingCycle` (`MONTHLY`), `acceptedTerms: true`.
- **Optional Fields:** `ownerPhone` (E.164), `businessPhone`, `businessType` (`"Grocery & Supermarket"`), `taxIdentifier` (GSTIN — leave blank/unregistered for QA honesty).
- **Email Verification:** Sent via `dispatchFirebaseVerificationEmail()` to **Mailtrap Sandbox** (`MAILTRAP_INBOX_ID=5081989`). Required for subscription actions (`SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL=true`).
- **Automatic Records Created in 1 Transaction (`RegisterBusinessOwner`):**
  1. `businesses` (1 row)
  2. `branches` (1 primary branch row)
  3. `user_profiles` (1 owner profile)
  4. `roles` (1 `BUSINESS_OWNER` role row for this business)
  5. `business_memberships` (1 active membership)
  6. `user_roles` (1 owner role assignment)
  7. `subscriptions` (1 `BusinessSubscription` row)
  - Plus 1 Firebase Auth user created via Admin SDK.

---

## 5. Employee Creation Requirements (`src/lib/employee/service.js`)

- **Supported Assignable Roles:** `BUSINESS_OWNER`, `BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`.
- **Workflow:** Owner/Admin/Branch Manager creates employee in `/dashboard/employees` → provisions Firebase Auth user + inserts `user_profiles`, `business_memberships`, `roles` (if not yet present for that business), and `user_roles`.
- **Branch Assignment:** Optional for `BUSINESS_ADMIN`; required/recommended for `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`.
- **Multi-Role Behavior:** Schema permits `(membershipId, roleId, branchId)`, but standard UI assigns 1 primary role per membership. Use 5 separate accounts.

---

## 6. Grocery Supermarket Business Setup Requirements

- **Business Type String:** `"Grocery & Supermarket"` (accepted in `ALLOWED_BUSINESS_TYPES`, resolves to canonical store type `grocery_supermarket` in `src/lib/shop/store-types.js`).
- **Proposed QA Business Identity:** `VVQA FreshMart Supermarket` (Branch 1: `VVQA Main Branch` / `VVQA-M01`, optional Branch 2: `VVQA Anna Nagar` / `VVQA-M02`).
- **Country / Currency / Timezone:** `IN` / `INR` / `Asia/Kolkata`.
- **GST Registration:** `UNREGISTERED` or blank `taxIdentifier` initially (do NOT fabricate a fake verified GSTIN).
- **Subscription Plan:** `BASIC` (Trial, up to 3 branches / 10 users).
- **Online Shop:** Keep **unpublished** (`isPublished: false`) to protect the public storefront exclusion rule.

---

## 7. Foundational Data Checklist

| Entity | Minimum Count | Purpose / Dependencies |
|---|---|---|
| Branches | **2** (`VVQA-M01`, `VVQA-M02`) | Multi-branch scope, stock transfers, Branch Manager testing |
| Product Categories | **11** | Rice & Grains, Pulses & Dal, Flour & Atta, Edible Oils & Ghee, Spices & Masala, Snacks & Biscuits, Beverages, Dairy & Eggs, Packaged Foods, Household Essentials, Personal Care |
| Products | **100** (`VVQA-GRC-001`..`100`) | Catalog, POS, Inventory, GST, Offers, Reports |
| Units of Measurement | Standard (`PCS`, `KG`, `G`, `L`, `ML`, `PACK`, `BOX`, `DOZEN`) | Already hardcoded in `PRODUCT_UNITS` (`src/lib/product/service.js`) |
| Suppliers | **3** | Purchase Orders, Goods Receipt, Supplier Payments |
| Customers | **5** | CRM, Loyalty, Digital Khata, B2B Wholesale |
| Expense Categories | **4** | Rent, Utilities, Staff Refreshments, Transport |
| HSN / SAC Master | **~25–30** unique HSN codes | GST Master & Product Tax classification |
| Opening Stock | 100 `InventoryItem` rows | Branch stock levels & reorder alerts (via inventory adjustments/POs) |

---

## 8. Exactly 100 Proposed Grocery Products (`VVQA-GRC-001` to `VVQA-GRC-100`)

> **SKU Conflict Check:** Read-only query of all **141** existing SKUs in `fdcdb` confirmed **`0` conflicts** with prefix `VVQA-`.  
> **GST Note:** Indicative Indian HSN & GST slabs listed below are **provisional** pending formal GST Council / CBIC tariff schedule verification during P1 creation.

| # | SKU | Product Name | Category | Unit | Buy (₹) | Sell (₹) | Stock | HSN (Prov.) | GST % (Prov.) | Image Required |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | VVQA-GRC-001 | Ponni Boiled Rice 5kg | Rice & Grains | PACK | 260 | 310 | 40 | 1006 | 5% | Yes |
| 2 | VVQA-GRC-002 | Sona Masoori Raw Rice 5kg | Rice & Grains | PACK | 280 | 340 | 35 | 1006 | 5% | Yes |
| 3 | VVQA-GRC-003 | Basmati Classic Rice 1kg | Rice & Grains | PACK | 95 | 125 | 50 | 1006 | 5% | Yes |
| 4 | VVQA-GRC-004 | Idli Rice 5kg | Rice & Grains | PACK | 210 | 255 | 40 | 1006 | 5% | Yes |
| 5 | VVQA-GRC-005 | Brown Rice 1kg | Rice & Grains | PACK | 80 | 105 | 30 | 1006 | 5% | Yes |
| 6 | VVQA-GRC-006 | Red Matta Rice 5kg | Rice & Grains | PACK | 250 | 299 | 25 | 1006 | 5% | Yes |
| 7 | VVQA-GRC-007 | Thick Poha (Aval) 500g | Rice & Grains | PACK | 28 | 38 | 45 | 1104 | 5% | Yes |
| 8 | VVQA-GRC-008 | Thin Poha 500g | Rice & Grains | PACK | 30 | 40 | 40 | 1104 | 5% | Yes |
| 9 | VVQA-GRC-009 | Sabudana (Sago) 500g | Rice & Grains | PACK | 48 | 62 | 35 | 1903 | 5% | Yes |
| 10 | VVQA-GRC-010 | Millet Ragi Whole 1kg | Rice & Grains | PACK | 45 | 60 | 30 | 1008 | 0% | Yes |
| 11 | VVQA-GRC-011 | Toor Dal (Arhar) 1kg | Pulses & Dal | PACK | 135 | 165 | 60 | 0713 | 5% | Yes |
| 12 | VVQA-GRC-012 | Moong Dal Yellow 1kg | Pulses & Dal | PACK | 112 | 138 | 50 | 0713 | 5% | Yes |
| 13 | VVQA-GRC-013 | Urad Dal Whole 1kg | Pulses & Dal | PACK | 120 | 148 | 45 | 0713 | 5% | Yes |
| 14 | VVQA-GRC-014 | Chana Dal 1kg | Pulses & Dal | PACK | 78 | 98 | 55 | 0713 | 5% | Yes |
| 15 | VVQA-GRC-015 | Masoor Dal Red 1kg | Pulses & Dal | PACK | 82 | 102 | 45 | 0713 | 5% | Yes |
| 16 | VVQA-GRC-016 | Kabuli Chana 500g | Pulses & Dal | PACK | 68 | 88 | 40 | 0713 | 5% | Yes |
| 17 | VVQA-GRC-017 | Rajma Chitra 500g | Pulses & Dal | PACK | 74 | 95 | 35 | 0713 | 5% | Yes |
| 18 | VVQA-GRC-018 | Green Gram Whole 500g | Pulses & Dal | PACK | 58 | 74 | 40 | 0713 | 5% | Yes |
| 19 | VVQA-GRC-019 | Roasted Gram (Pottukadalai) 500g | Pulses & Dal | PACK | 54 | 68 | 45 | 0713 | 5% | Yes |
| 20 | VVQA-GRC-020 | Whole Wheat Chakki Atta 5kg | Flour & Atta | PACK | 215 | 259 | 45 | 1101 | 5% | Yes |
| 21 | VVQA-GRC-021 | Maida Refined Flour 1kg | Flour & Atta | PACK | 38 | 48 | 50 | 1101 | 5% | Yes |
| 22 | VVQA-GRC-022 | Sooji / Rava 500g | Flour & Atta | PACK | 24 | 32 | 60 | 1103 | 5% | Yes |
| 23 | VVQA-GRC-023 | Besan (Gram Flour) 500g | Flour & Atta | PACK | 48 | 62 | 50 | 1106 | 5% | Yes |
| 24 | VVQA-GRC-024 | Rice Flour 500g | Flour & Atta | PACK | 28 | 36 | 45 | 1102 | 5% | Yes |
| 25 | VVQA-GRC-025 | Ragi Flour 500g | Flour & Atta | PACK | 34 | 45 | 40 | 1102 | 5% | Yes |
| 26 | VVQA-GRC-026 | Corn Flour 250g | Flour & Atta | PACK | 22 | 30 | 40 | 1102 | 5% | Yes |
| 27 | VVQA-GRC-027 | Multigrain Atta 5kg | Flour & Atta | PACK | 265 | 315 | 30 | 1101 | 5% | Yes |
| 28 | VVQA-GRC-028 | Refined Sunflower Oil 1L | Edible Oils & Ghee | L | 118 | 139 | 70 | 1512 | 5% | Yes |
| 29 | VVQA-GRC-029 | Cold-Pressed Gingelly Oil 500ml | Edible Oils & Ghee | ML | 165 | 198 | 40 | 1515 | 5% | Yes |
| 30 | VVQA-GRC-030 | Cold-Pressed Groundnut Oil 1L | Edible Oils & Ghee | L | 195 | 235 | 40 | 1508 | 5% | Yes |
| 31 | VVQA-GRC-031 | Virgin Coconut Oil 500ml | Edible Oils & Ghee | ML | 150 | 185 | 35 | 1513 | 5% | Yes |
| 32 | VVQA-GRC-032 | Mustard Oil Kachi Ghani 1L | Edible Oils & Ghee | L | 145 | 175 | 35 | 1514 | 5% | Yes |
| 33 | VVQA-GRC-033 | Rice Bran Oil 1L | Edible Oils & Ghee | L | 125 | 149 | 40 | 1515 | 5% | Yes |
| 34 | VVQA-GRC-034 | Pure Cow Ghee 500ml | Edible Oils & Ghee | ML | 290 | 345 | 30 | 0405 | 12% | Yes |
| 35 | VVQA-GRC-035 | Olive Oil Extra Virgin 250ml | Edible Oils & Ghee | ML | 295 | 360 | 20 | 1509 | 5% | Yes |
| 36 | VVQA-GRC-036 | Turmeric Powder 200g | Spices & Masala | PACK | 46 | 62 | 55 | 0910 | 5% | Yes |
| 37 | VVQA-GRC-037 | Red Chilli Powder 200g | Spices & Masala | PACK | 62 | 82 | 55 | 0904 | 5% | Yes |
| 38 | VVQA-GRC-038 | Coriander Powder 200g | Spices & Masala | PACK | 42 | 56 | 55 | 0909 | 5% | Yes |
| 39 | VVQA-GRC-039 | Sambar Powder 100g | Spices & Masala | PACK | 32 | 44 | 60 | 0910 | 5% | Yes |
| 40 | VVQA-GRC-040 | Rasam Powder 100g | Spices & Masala | PACK | 30 | 42 | 50 | 0910 | 5% | Yes |
| 41 | VVQA-GRC-041 | Garam Masala 100g | Spices & Masala | PACK | 48 | 66 | 45 | 0910 | 5% | Yes |
| 42 | VVQA-GRC-042 | Mustard Seeds 200g | Spices & Masala | PACK | 24 | 34 | 50 | 1207 | 5% | Yes |
| 43 | VVQA-GRC-043 | Cumin Seeds (Jeera) 100g | Spices & Masala | PACK | 46 | 62 | 45 | 0909 | 5% | Yes |
| 44 | VVQA-GRC-044 | Whole Black Pepper 100g | Spices & Masala | PACK | 68 | 92 | 35 | 0904 | 5% | Yes |
| 45 | VVQA-GRC-045 | Crystal Rock Salt 1kg | Spices & Masala | PACK | 16 | 24 | 80 | 2501 | 0% | Yes |
| 46 | VVQA-GRC-046 | Iodized Table Salt 1kg | Spices & Masala | PACK | 20 | 28 | 90 | 2501 | 0% | Yes |
| 47 | VVQA-GRC-047 | Classic Salted Potato Chips 100g | Snacks & Biscuits | PACK | 18 | 25 | 80 | 2005 | 12% | Yes |
| 48 | VVQA-GRC-048 | Butter Cookies 200g | Snacks & Biscuits | PACK | 32 | 45 | 60 | 1905 | 18% | Yes |
| 49 | VVQA-GRC-049 | Cream Sandwich Biscuits 120g | Snacks & Biscuits | PACK | 20 | 30 | 75 | 1905 | 18% | Yes |
| 50 | VVQA-GRC-050 | Digestive Wheat Biscuits 250g | Snacks & Biscuits | PACK | 42 | 55 | 55 | 1905 | 18% | Yes |
| 51 | VVQA-GRC-051 | Madras Mixture 200g | Snacks & Biscuits | PACK | 38 | 52 | 60 | 2106 | 12% | Yes |
| 52 | VVQA-GRC-052 | Roasted Salted Peanuts 200g | Snacks & Biscuits | PACK | 42 | 58 | 50 | 2008 | 12% | Yes |
| 53 | VVQA-GRC-053 | Milk Chocolate Bar 45g | Snacks & Biscuits | PCS | 30 | 40 | 70 | 1806 | 18% | Yes |
| 54 | VVQA-GRC-054 | Dark Chocolate Bar 100g | Snacks & Biscuits | PCS | 85 | 115 | 40 | 1806 | 18% | Yes |
| 55 | VVQA-GRC-055 | Murukku Traditional 200g | Snacks & Biscuits | PACK | 40 | 55 | 45 | 2106 | 12% | Yes |
| 56 | VVQA-GRC-056 | Instant Masala Noodles 4-Pack | Snacks & Biscuits | PACK | 44 | 56 | 80 | 1902 | 12% | Yes |
| 57 | VVQA-GRC-057 | Filter Coffee Powder 200g | Beverages | PACK | 115 | 145 | 45 | 0901 | 5% | Yes |
| 58 | VVQA-GRC-058 | Instant Coffee Jar 100g | Beverages | PCS | 195 | 245 | 30 | 2101 | 18% | Yes |
| 59 | VVQA-GRC-059 | Assam Dust Tea 500g | Beverages | PACK | 148 | 185 | 45 | 0902 | 5% | Yes |
| 60 | VVQA-GRC-060 | Green Tea Bags 25s | Beverages | BOX | 110 | 149 | 35 | 0902 | 5% | Yes |
| 61 | VVQA-GRC-061 | Health Malt Drink 500g | Beverages | PACK | 190 | 235 | 35 | 1901 | 18% | Yes |
| 62 | VVQA-GRC-062 | Mango Fruit Drink 1L | Beverages | L | 52 | 68 | 50 | 2202 | 12% | Yes |
| 63 | VVQA-GRC-063 | Packaged Drinking Water 1L | Beverages | PCS | 12 | 20 | 120 | 2201 | 18% | Yes |
| 64 | VVQA-GRC-064 | Sparkling Cola 750ml | Beverages | PCS | 30 | 40 | 60 | 2202 | 28% | Yes |
| 65 | VVQA-GRC-065 | Tender Coconut Water 200ml | Beverages | PCS | 28 | 38 | 45 | 2202 | 12% | Yes |
| 66 | VVQA-GRC-066 | UHT Toned Milk 1L | Dairy & Eggs | L | 58 | 70 | 60 | 0401 | 0% | Yes |
| 67 | VVQA-GRC-067 | Salted Table Butter 100g | Dairy & Eggs | PACK | 46 | 58 | 50 | 0405 | 12% | Yes |
| 68 | VVQA-GRC-068 | Processed Cheese Slices 200g | Dairy & Eggs | PACK | 112 | 138 | 35 | 0406 | 12% | Yes |
| 69 | VVQA-GRC-069 | Set Curd Cup 400g | Dairy & Eggs | PACK | 28 | 36 | 45 | 0403 | 5% | Yes |
| 70 | VVQA-GRC-070 | Fresh Paneer Block 200g | Dairy & Eggs | PACK | 76 | 95 | 30 | 0406 | 5% | Yes |
| 71 | VVQA-GRC-071 | Farm Fresh Eggs 12-Pack | Dairy & Eggs | DOZEN | 72 | 88 | 40 | 0407 | 0% | Yes |
| 72 | VVQA-GRC-072 | Milk Powder 500g | Dairy & Eggs | PACK | 195 | 238 | 25 | 0402 | 5% | Yes |
| 73 | VVQA-GRC-073 | Condensed Milk Tin 400g | Dairy & Eggs | PCS | 118 | 145 | 25 | 0402 | 12% | Yes |
| 74 | VVQA-GRC-074 | Tomato Ketchup 500g | Packaged Foods | PCS | 68 | 88 | 45 | 2103 | 12% | Yes |
| 75 | VVQA-GRC-075 | Mixed Fruit Jam 500g | Packaged Foods | PCS | 112 | 145 | 35 | 2007 | 12% | Yes |
| 76 | VVQA-GRC-076 | Pure Natural Honey 250g | Packaged Foods | PCS | 105 | 139 | 35 | 0409 | 5% | Yes |
| 77 | VVQA-GRC-077 | Rolled Oats 1kg | Packaged Foods | PACK | 142 | 179 | 40 | 1104 | 5% | Yes |
| 78 | VVQA-GRC-078 | Corn Flakes Original 475g | Packaged Foods | BOX | 138 | 175 | 35 | 1904 | 18% | Yes |
| 79 | VVQA-GRC-079 | Peanut Butter Crunchy 350g | Packaged Foods | PCS | 128 | 165 | 30 | 2008 | 12% | Yes |
| 80 | VVQA-GRC-080 | Vermicelli Roasted 400g | Packaged Foods | PACK | 36 | 48 | 50 | 1902 | 5% | Yes |
| 81 | VVQA-GRC-081 | Penne Pasta 500g | Packaged Foods | PACK | 62 | 82 | 40 | 1902 | 12% | Yes |
| 82 | VVQA-GRC-082 | Jaggery Powder 500g | Packaged Foods | PACK | 46 | 62 | 45 | 1701 | 5% | Yes |
| 83 | VVQA-GRC-083 | Crystal Sugar 1kg | Packaged Foods | PACK | 40 | 48 | 90 | 1701 | 5% | Yes |
| 84 | VVQA-GRC-084 | Detergent Washing Powder 1kg | Household Essentials | PACK | 95 | 122 | 55 | 3402 | 18% | Yes |
| 85 | VVQA-GRC-085 | Liquid Dishwash Gel 500ml | Household Essentials | PCS | 88 | 115 | 45 | 3402 | 18% | Yes |
| 86 | VVQA-GRC-086 | Dishwash Bar 200g | Household Essentials | PCS | 16 | 24 | 80 | 3401 | 18% | Yes |
| 87 | VVQA-GRC-087 | Surface Floor Cleaner 1L | Household Essentials | L | 118 | 152 | 35 | 3808 | 18% | Yes |
| 88 | VVQA-GRC-088 | Toilet Cleaner Liquid 500ml | Household Essentials | PCS | 74 | 98 | 40 | 3808 | 18% | Yes |
| 89 | VVQA-GRC-089 | Glass Cleaner Spray 500ml | Household Essentials | PCS | 78 | 105 | 30 | 3402 | 18% | Yes |
| 90 | VVQA-GRC-090 | Garbage Bags Medium 30s | Household Essentials | PACK | 48 | 68 | 50 | 3923 | 18% | Yes |
| 91 | VVQA-GRC-091 | Kitchen Tissue Roll 2-Pack | Household Essentials | PACK | 65 | 89 | 40 | 4818 | 12% | Yes |
| 92 | VVQA-GRC-092 | Aluminium Foil Roll 9m | Household Essentials | PCS | 56 | 78 | 35 | 7607 | 18% | Yes |
| 93 | VVQA-GRC-093 | Bathing Soap Herbal 100g | Personal Care | PCS | 28 | 38 | 80 | 3401 | 18% | Yes |
| 94 | VVQA-GRC-094 | Moisturizing Soap 125g | Personal Care | PCS | 42 | 56 | 65 | 3401 | 18% | Yes |
| 95 | VVQA-GRC-095 | Toothpaste Fresh Mint 150g | Personal Care | PCS | 72 | 95 | 60 | 3306 | 18% | Yes |
| 96 | VVQA-GRC-096 | Soft Bristle Toothbrush 2-Pack | Personal Care | PACK | 45 | 64 | 55 | 9603 | 18% | Yes |
| 97 | VVQA-GRC-097 | Anti-Dandruff Shampoo 180ml | Personal Care | PCS | 125 | 162 | 35 | 3305 | 18% | Yes |
| 98 | VVQA-GRC-098 | Hand Wash Liquid Pump 200ml | Personal Care | PCS | 68 | 89 | 45 | 3401 | 18% | Yes |
| 99 | VVQA-GRC-099 | Talcum Powder 200g | Personal Care | PCS | 88 | 118 | 35 | 3304 | 18% | Yes |
| 100 | VVQA-GRC-100 | Petroleum Jelly 50g | Personal Care | PCS | 38 | 52 | 45 | 2712 | 18% | Yes |

---

## 9. Existing Database Safety & Rollback Strategy

- **Tables Written During Setup:** `businesses`, `branches`, `user_profiles`, `roles`, `business_memberships`, `user_roles`, `subscriptions`, `product_categories`, `products`, `inventory_items`, `stock_movements`, `suppliers`, `customers`, `expense_categories`, `hsn_sac_master`, `gst_rate_master`.
- **Foreign Key Order for Future Safe Rollback (QA-Only Records Scoped to `businessId == <QA_BUSINESS_ID>`):**
  1. `stock_movements` → `inventory_items` → `products` → `product_categories`
  2. `customers`, `suppliers`, `expense_categories`, `gst_rate_master`, `hsn_sac_master`
  3. `user_roles` → `business_memberships` → `roles` → `subscriptions` → `branches` → `businesses`
  4. `user_profiles` (only the 6 QA user IDs) + corresponding 6 Firebase Auth UIDs.
- **Public Storefront Risk:** Zero risk **as long as** `online_shops.isPublished` remains `false` and `products.isPublished` remains `false`.
- **Existing Data Protection:** Never execute unscoped deletes; every rollback/mutation must filter strictly by the new QA `businessId`.

---

## 10. QA Account & Data Isolation Strategy

- **Business Prefix:** `VVQA` (`VVQA FreshMart Supermarket`)
- **Branch Codes:** `VVQA-M01`, `VVQA-M02`
- **SKU Prefix:** `VVQA-GRC-001` through `VVQA-GRC-100` (verified **0 conflicts** against 141 existing SKUs)
- **Email Naming Pattern:** `vvqa.owner@vanigavalagam.test` / `vvqa.admin@...` / `vvqa.branchmgr@...` / `vvqa.cashier@...` / `vvqa.sales@...` / `vvqa.employee@...` (non-disposable domain; captured in Mailtrap Sandbox `5081989`)
- **Passwords:** Generated locally at runtime, never logged or written into reports.
- **Storefront Isolation:** Do NOT enable/publish the Online Shop.

---

## 11. Risks, Blockers & Final Status

- **Risks:** Shared `fdcdb` database (78 existing businesses, 3 published shops); live `GEMINI_API_KEY` quota; `role_module_permissions` has 30 dynamic rows that may override default role access.
- **Remaining Blockers:** Explicit user approval to start `http://localhost:8080` and create the **6 QA accounts + 1 business + 2 branches + foundational records + 100 products** in `vaiga-valagam` / `fdcdb`.

### Final Preflight Status: **`READY_FOR_EXPLICIT_APPROVAL`**

**Exact Summary for Future Approved Execution:**
- **1** Business Owner account (`BUSINESS_OWNER`)
- **5** separate Employee accounts (`BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`)
- **1** Grocery Supermarket business (`VVQA FreshMart Supermarket`, `BASIC` trial plan)
- **2** Branches (`VVQA-M01`, `VVQA-M02`), **11** categories, **3** suppliers, **5** customers, **4** expense categories
- **100** distinct grocery products (`VVQA-GRC-001` to `VVQA-GRC-100`, **0 SKU conflicts**)


---

## MOD-01 — Business Dashboard QA Results

### A. Execution Summary

| Field | Value |
|---|---|
| Module ID & Name | `MOD-01` — Business Dashboard |
| Sub-module ID | `SUB-001` — Business Dashboard Overview |
| Primary Route | `/dashboard` |
| Execution Date & Timezone | 2026-12-23T16:13:00+05:30 (`Asia/Kolkata`) |
| Browser & Exact Version | Microsoft Edge `159.0.4402.78` (detected via registry; authenticated session held manually by user) |
| Environment | Local Next.js server (`http://localhost:8080`, listening) → Existing Firebase project `vaiga-valagam` · Data Connect `vanigavalagam` / `example` / `us-east4` · Cloud SQL `vanigavalagam-fdc` / `fdcdb` (`EMULATOR_9099: False`, `EMULATOR_9399: False`) |
| Authenticated Role | Existing Business Owner (manual login in user's Edge window; no credentials handled) |
| Testing Methods Used | `READ-ONLY API TEST` (unauthenticated HTTP checks against `localhost:8080`), `SOURCE INSPECTION` (exhaustive code audit of `page.jsx`, `route.js`, `MainDashboardClient.jsx`, `dashboard/service.js`, `reports/service.js`, `robots.js`, `layout.jsx`), `NOT TESTED` (authenticated live browser DOM/chart/viewport checks because user's manual Edge window is external to agent tool access) |
| Scope & Data Protection | Strictly read-only. Zero accounts/records created, zero DB writes, zero source/config edits, zero secrets exposed. |

### B. Sub-module & Component Coverage (`SUB-001`)

| Component ID | Component | Primary Evidence Source | Status |
|---|---|---|---|
| `SUB-001-A` | Dashboard Page and Layout | `SOURCE INSPECTION` + `READ-ONLY API TEST` | `NOT TESTED` (auth live DOM external; layout verified in source) |
| `SUB-001-B` | Business and Branch Context | `SOURCE INSPECTION` (`dashboard/service.js`, `MainDashboardClient.jsx`) | `BLOCKED` (persistent branch switching prohibited; multi-branch isolation requires live session) |
| `SUB-001-C` | Summary and Metric Cards | `SOURCE INSPECTION` (`reports/service.js` lines 234–318) | `FAIL` (`MOD01-BUG-003`: filtered `taxCollected`/`discountsGiven` always 0) |
| `SUB-001-D` | Dashboard Charts and Visualizations | `SOURCE INSPECTION` (`MainDashboardClient.jsx`, `reports/service.js`) | `FAIL` (`MOD01-BUG-004`: charts ignore `categoryId` filter) |
| `SUB-001-E` | Date Range and Dashboard Filters | `SOURCE INSPECTION` (`MainDashboardClient.jsx` lines 242–264, `reports/service.js` 211–212) | `FAIL` (`MOD01-BUG-001`, `MOD01-BUG-005`) |
| `SUB-001-F` | Quick Actions and Navigation Shortcuts | `SOURCE INSPECTION` (`MainDashboardClient.jsx`: POS, Reports, CRM, Inventory, Products links verified) | `NOT TESTED` (live click/back navigation requires Edge DOM) |
| `SUB-001-G` | Widgets and Recent Activity | `SOURCE INSPECTION` (Low-stock alerts widget caps at 3 items in UI, 10 in API) | `NOT TESTED` (live tenant data rendering external) |
| `SUB-001-H` | Loading, Empty and Error States | `SOURCE INSPECTION` (`Skeleton`, `ChartSkeleton`, `InlineLoadingBar`, `ErrorState`, retry handler) | `NOT TESTED` (live failure/offline simulation external) |
| `SUB-001-I` | Dashboard Refresh and Data Consistency | `SOURCE INSPECTION` (`useLatestRequest` abort guard + `loadDashboard`) | `BLOCKED` (live-update test requires creating a transaction, prohibited) |

### C. All 17 Category Results (`SUB-001`)

| Category | Result | Method | Summary / Key Evidence |
|---|---|---|---|
| **TC-01** UI/UX Testing | `FAIL` | `SOURCE INSPECTION` | Clean layout & skeleton states, **but** 14+ hardcoded English labels bypass `useTranslation()` (`MOD01-BUG-006`) |
| **TC-02** Functional Testing | `FAIL` | `SOURCE INSPECTION` | Core route/filters/charts implemented, **but** category filtering breaks metric/chart consistency (`MOD01-BUG-003`, `MOD01-BUG-004`) |
| **TC-03** Form Validation Testing | `FAIL` | `SOURCE INSPECTION` | `<input type="date">` controls lack `max`/`min` and reversed date-range validation (`MOD01-BUG-001`) |
| **TC-04** Authentication & Verification | `PASS` | `READ-ONLY API TEST` | Unauth `GET /dashboard` → `HTTP 307` to `/login?reason=unauthenticated&next=%2Fdashboard` (`143 ms`); unauth `GET /api/v1/dashboard` → `HTTP 401` (`167 ms`) |
| **TC-05** Role & Permission Testing | `NOT TESTED` | `SOURCE INSPECTION` | Non-Owner accounts (`BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`) — `NOT TESTED — NO AUTHORIZED TEST ACCOUNT` |
| **TC-06** Security Testing | `PASS` | `READ-ONLY API TEST` + `SOURCE INSPECTION` | Unauth `branchId=invalid` → `HTTP 401` (`127 ms`); unauth `businessId=fake` → `HTTP 307` (`17 ms`); API uses `session.business.id` (ignores client `businessId`) and `resolveEffectiveBranchScope()` |
| **TC-07** Performance & Load Testing | `FAIL` | `SOURCE INSPECTION` + `READ-ONLY API TEST` | `Q_ALL_REPORT_DATA` fetches all rows across 13 tables with no date/branch filter or limit on every dashboard load (`MOD01-BUG-002`). Unauth redirect: `143–167 ms`; `/robots.txt`: `2,472 ms`; `/login`: `496 ms`. |
| **TC-08** Database Testing | `FAIL` | `SOURCE INSPECTION` | `Q_ALL_REPORT_DATA` omits `taxAmount` and `discountAmount` from `saleItems` (`MOD01-BUG-003`); no server-side `WHERE` date filtering (`MOD01-BUG-002`) |
| **TC-09** Integration Testing | `PASS` (Partial) | `READ-ONLY API TEST` + `SOURCE INSPECTION` | Unauth API boundary clean (`HTTP 401`, JSON envelope with `requestId`); Data Connect confirmed cloud-connected in P1-C (`3,395 ms`); live authenticated chart payload external |
| **TC-10** Error Handling & Recovery | `PASS` (Source) / `NOT TESTED` (Live) | `SOURCE INSPECTION` | `GET /api/v1/dashboard` returns sanitized `INTERNAL_ERROR` (500) without stack trace; UI renders `ErrorState` with retry button; live network failure simulation not executed |
| **TC-11** Browser & Device Compatibility | `NOT TESTED` | Environment Check | Edge `159.0.4402.78` confirmed installed and launched; authenticated live DOM checks not accessible from tool context; Chrome/Firefox/Safari `NOT TESTED` |
| **TC-12** Business Logic Testing | `FAIL` | `SOURCE INSPECTION` | 3 confirmed defects: `taxCollected`/`discountsGiven` = `0` when filtered (`MOD01-BUG-003`); charts ignore `categoryId` (`MOD01-BUG-004`); UTC vs IST (`Asia/Kolkata`) date boundary mismatch (`MOD01-BUG-005`) |
| **TC-13** Reliability & Scalability Testing | `NOT TESTED` | Safety Rule | `NOT TESTED — LOAD TEST PROHIBITED` on shared Cloud SQL database. Note: `useLatestRequest` abort controller prevents race conditions on rapid filter changes |
| **TC-14** Internal SEO Testing | `PASS` | `READ-ONLY API TEST` + `SOURCE INSPECTION` | `GET /robots.txt` returns `HTTP 200` with `Disallow: /dashboard/` and `Disallow: /api/` (`2,472 ms`). Minor observation: no page-level `robots: noindex` meta tag on `/dashboard/layout.jsx` (`MOD01-BUG-007`) |
| **TC-15** Regression Testing | `NOT TESTED` | N/A | No prior MOD-01 live baseline exists in `VANIGA_VALAGAM_REALTIME_BUSINESS_QA_MASTER_REPORT.md` |
| **TC-16** Negative Testing | `PASS` (Auth/Unauth) / `FAIL` (Date) | `READ-ONLY API TEST` + `SOURCE INSPECTION` | Unauth invalid route `/dashboard/nonexistent-mod01` → `HTTP 307` (`17 ms`); invalid `branchId` unauth → `HTTP 401` (`127 ms`). Reversed date range (`fromDate > toDate`) not rejected (`MOD01-BUG-001`) |
| **TC-17** Responsive / Different Devices | `NOT TESTED` | `VIEWPORT SIMULATION` pending | All 5 target viewports (`1920×1080`, `1366×768`, `768×1024`, `390×844`, `360×800`) require live authenticated Edge rendering; **0 physical device tests performed** |

### D. Test Execution Register (Summary of Executed / Blocked / Not Tested)

| Test ID | Sub-module | Category | Scenario | Method | Expected | Actual | Status | Bug ID |
|---|---|---|---|---|---|---|---|---|
| MOD01-T01 | SUB-001-A | TC-04 | Unauth `GET /dashboard` | `READ-ONLY API TEST` | Redirect to `/login` | `HTTP 307` → `/login?reason=unauthenticated&next=%2Fdashboard` (`143 ms`) | `PASS` | — |
| MOD01-T02 | SUB-001-A | TC-04 | Unauth `GET /api/v1/dashboard` | `READ-ONLY API TEST` | `HTTP 401` JSON | `HTTP 401` `UNAUTHORIZED` (`167 ms`) | `PASS` | — |
| MOD01-T03 | SUB-001-B | TC-06 | Unauth `branchId=invalid` | `READ-ONLY API TEST` | `HTTP 401` | `HTTP 401` `UNAUTHORIZED` (`127 ms`) | `PASS` | — |
| MOD01-T04 | SUB-001-B | TC-06 | Unauth `businessId=fake` | `READ-ONLY API TEST` | Redirect to `/login` | `HTTP 307` → `/login` (`17 ms`) | `PASS` | — |
| MOD01-T05 | SUB-001-A | TC-16 | Unauth invalid route `/dashboard/nonexistent-mod01` | `READ-ONLY API TEST` | Auth redirect or 404 | `HTTP 307` → `/login` (`17 ms`) | `PASS` | — |
| MOD01-T06 | SUB-001-A | TC-14 | `GET /robots.txt` blocks `/dashboard/` & `/api/` | `READ-ONLY API TEST` | `Disallow: /dashboard/` | Confirmed in `HTTP 200` response (`2,472 ms`) | `PASS` | — |
| MOD01-T07 | SUB-001-E | TC-03 | Reversed date range (`fromDate > toDate`) validation | `SOURCE INSPECTION` | Reject or warn user | No `max`/`min` attrs; no `fromDate > toDate` check in UI or API | `FAIL` | `MOD01-BUG-001` |
| MOD01-T08 | SUB-001-C | TC-07 | Dashboard query fetches bounded/filtered data | `SOURCE INSPECTION` | Filtered server-side query | Fetches ALL rows of 13 tables with no filter/limit | `FAIL` | `MOD01-BUG-002` |
| MOD01-T09 | SUB-001-C | TC-08/12 | Category-filtered `taxCollected` & `discountsGiven` | `SOURCE INSPECTION` | Accurate tax/discount totals | `saleItems` query omits `taxAmount` & `discountAmount` → always `0` | `FAIL` | `MOD01-BUG-003` |
| MOD01-T10 | SUB-001-D | TC-12 | Category filter applied to Sales Trends & Branch charts | `SOURCE INSPECTION` | Charts match filtered KPI | `salesByDateMap`/`salesByBranchMap` use unfiltered `filteredSales` | `FAIL` | `MOD01-BUG-004` |
| MOD01-T11 | SUB-001-E | TC-12 | Date boundary uses business timezone (`Asia/Kolkata`) | `SOURCE INSPECTION` | IST day boundaries (`+05:30`) | Parsed as UTC (`T00:00:00.000Z` / `T23:59:59.999Z`) | `FAIL` | `MOD01-BUG-005` |
| MOD01-T12 | SUB-001-A | TC-01 | All dashboard labels localized via `useTranslation()` | `SOURCE INSPECTION` | No hardcoded English labels | 14+ hardcoded English strings in `MainDashboardClient.jsx` | `FAIL` | `MOD01-BUG-006` |
| MOD01-T13 | SUB-001-A | TC-14 | Explicit `robots: noindex` meta tag on `/dashboard` layout | `SOURCE INSPECTION` | `noindex, nofollow` meta | Relies solely on `robots.txt`; no layout `metadata.robots` | `PASS` (Obs.) | `MOD01-BUG-007` |
| MOD01-T14 | SUB-001-B | TC-05 | Persistent branch switch & non-owner roles | — | — | Requires prohibited writes or non-existent test accounts | `BLOCKED` | — |
| MOD01-T15 | SUB-001-I | TC-02 | Real-time update after new sale transaction | — | — | Write operation prohibited | `BLOCKED` | — |
| MOD01-T16 | SUB-001-A..I | TC-11/17 | Live authenticated Edge DOM, chart tooltips, 5 viewports | — | — | User's manual Edge window external to agent tools; no physical devices | `NOT TESTED` | — |
| MOD01-T17 | SUB-001-A | TC-13 | Concurrent load/scalability test | — | — | Prohibited on shared Cloud SQL database | `NOT TESTED` | — |
| MOD01-T18 | SUB-001-A | TC-15 | Regression comparison against prior baseline | — | — | No prior live MOD-01 baseline | `NOT TESTED` | — |

### E. Defect Register

| Bug ID | Affected Component | Severity | Description | Root Cause (Confirmed) | Recommended Fix | Retest Status |
|---|---|---|---|---|---|---|
| `MOD01-BUG-001` | `SUB-001-E` (Date Filters) | **Medium** | Reversed date ranges (`fromDate > toDate`) are accepted silently without validation warning or `min`/`max` bounds | `MainDashboardClient.jsx` (L242–264) & `reports/service.js` (L211–212) omit range validation | Add `max={toDate}` / `min={fromDate}`, show inline error in UI, return HTTP `400` from API | OPEN |
| `MOD01-BUG-002` | `SUB-001-C` / API | **High** | Every dashboard load/filter fetches **all** rows across **13** tables (`Q_ALL_REPORT_DATA`) with no SQL/GraphQL `WHERE` date/branch filters or `limit` | `src/lib/reports/service.js` (L9–167) runs full-table tenant scan and filters in Node memory | Add server-side branch/date filters and lightweight dashboard-specific query | OPEN |
| `MOD01-BUG-003` | `SUB-001-C` (Metric Cards) | **High** | When `categoryId` filter is active, `taxCollected` and `discountsGiven` silently evaluate to `0` | `Q_ALL_REPORT_DATA` (`src/lib/reports/service.js` L72–80) omits `taxAmount` and `discountAmount` from `saleItems` | Include `taxAmount` and `discountAmount` in `saleItems` selection | OPEN |
| `MOD01-BUG-004` | `SUB-001-D` (Charts) | **High** | When `categoryId` filter is active, KPI revenue card reflects the selected category while Sales Trends & Branch Performance charts show **all-category** totals | `src/lib/reports/service.js` (L275–289) aggregates `salesByDateMap` & `salesByBranchMap` from `filteredSales` instead of `filteredSaleItems` | Aggregate date & branch charts from `filteredSaleItems` when product/category filter is active | OPEN |
| `MOD01-BUG-005` | `SUB-001-E` (Date Logic) | **Medium** | Date filter boundaries are evaluated in **UTC** (`T00:00:00.000Z` / `T23:59:59.999Z`) instead of business timezone **`Asia/Kolkata` (IST, +05:30)** | `src/lib/reports/service.js` (L211–212) hardcodes `Z` UTC suffix | Convert date boundaries using business `timezone` (`Asia/Kolkata`) | OPEN |
| `MOD01-BUG-006` | `SUB-001-A` (i18n/UI) | **Low** | 14+ UI strings in `MainDashboardClient.jsx` are hardcoded in English (`"Today"`, `"Commercial Pulse"`, `"Inventory Health"`, `"Operational Alerts"`, etc.) | Missing `ui(...)` translation keys in `MainDashboardClient.jsx` | Move all visible strings into `locales/` and render via `useTranslation()` | OPEN |
| `MOD01-BUG-007` | `SUB-001-A` (Internal SEO) | **Informational** | `/dashboard/layout.jsx` relies on `robots.txt` alone without a page-level `<meta name="robots" content="noindex, nofollow">` | `metadata.robots` not exported in `src/app/dashboard/layout.jsx` | Export `metadata = { robots: { index: false, follow: false } }` in dashboard layout | OPEN |

### F. Data Accuracy Findings
- **Confirmed High-Impact Inaccuracies** under category filtering (`MOD01-BUG-003`, `MOD01-BUG-004`) and IST midnight boundaries (`MOD01-BUG-005`).
- Gross vs. Net Sales (`netSales = Math.max(0, grossSales - refundedAmount)`), `CANCELLED` order exclusion, and COGS availability check (`cogsCalculable`) are implemented cleanly in `reports/service.js`.

### G. Security Findings
- Unauthenticated access to both `/dashboard` (`HTTP 307`) and `/api/v1/dashboard` (`HTTP 401`) is properly blocked.
- API scopes strictly to `session.business.id` (ignores client-supplied `businessId`) and checks `resolveEffectiveBranchScope()`.
- No secrets, tokens, or stack traces exposed in API error responses.

### H. Performance Findings
- Measured single-user read-only HTTP response times (`localhost:8080`):
  - `GET /dashboard` (unauth 307): `143 ms`
  - `GET /api/v1/dashboard` (unauth 401): `167 ms`
  - `GET /api/v1/dashboard?branchId=invalid` (unauth 401): `127 ms`
  - `GET /login` (200): `496 ms`
  - `GET /robots.txt` (200): `2,472 ms`
- **Major architectural risk:** `Q_ALL_REPORT_DATA` full-tenant fetch across 13 tables (`MOD01-BUG-002`).

### I. Responsive Findings
- All 5 target viewports (`1920×1080`, `1366×768`, `768×1024`, `390×844`, `360×800`) are **`NOT TESTED`** (`VIEWPORT SIMULATION` pending authenticated live Edge inspection). **0 physical device tests performed.**

### J. Coverage and Status Summary

| Metric | Count |
|---|---|
| Total Test Scenarios Logged | **18** (`MOD01-T01`–`MOD01-T18`) |
| `PASS` | **7** (incl. 1 Informational obs.) |
| `FAIL` | **6** |
| `BLOCKED` | **2** |
| `NOT TESTED` | **3** |
| `N/A` | **0** |
| Critical Defects | **0** |
| High Defects | **3** (`MOD01-BUG-002`, `MOD01-BUG-003`, `MOD01-BUG-004`) |
| Medium Defects | **2** (`MOD01-BUG-001`, `MOD01-BUG-005`) |
| Low Defects | **1** (`MOD01-BUG-006`) |
| Informational | **1** (`MOD01-BUG-007`) |

### K. Overall Module Verdict

- **Overall Module Verdict:** **`FAIL`**
- **Reason:** Three confirmed **High** severity defects (`MOD01-BUG-002` unbounded 13-table fetch, `MOD01-BUG-003` silent `0` tax/discount on category filter, `MOD01-BUG-004` chart vs KPI filter mismatch) and two **Medium** defects (`MOD01-BUG-001`, `MOD01-BUG-005`). Do **not** declare `MOD-01` production-ready while High defects remain unresolved.


---

## MOD-02 — Staff Workspace & Protected Shell QA Results

### A. Execution Summary

| Field | Value |
|---|---|
| Module ID & Name | `MOD-02` — Staff Workspace & Protected Shell |
| Routes Tested | `/dashboard/workspace` (`SUB-002`) · Shared `ProtectedShell` & guards (`SUB-003`) |
| Execution Date & Timezone | 2026-12-23T16:17:00+05:30 (`Asia/Kolkata`) |
| Environment | `http://localhost:8080` → Firebase `vaiga-valagam` · Data Connect `vanigavalagam` / `example` / `us-east4` · Cloud SQL `vanigavalagam-fdc` / `fdcdb` (`EMULATOR_9099: False`, `EMULATOR_9399: False`) |
| Browser & Exact Version | Microsoft Edge `159.0.4402.78` (authenticated session held manually by user) |
| Authenticated Role | Existing Business Owner (no credentials handled/logged) |
| Testing Methods Used | `READ-ONLY API TEST` (7 unauthenticated HTTP checks), `SOURCE INSPECTION` (`ProtectedShell.jsx`, `WorkspaceSwitcher.jsx`, `workspace/route.js`, `workspace/switch/route.js`, `auth/switch-branch/route.js`, `lib/auth/workspace.js`, `workspace/page.jsx`), `NOT TESTED` (authenticated live Edge DOM/viewport checks external to tool access; **0 physical device tests performed**) |
| Scope & Data Protection | Strictly read-only. Zero accounts/records created, zero DB writes, zero source/config edits, zero secrets exposed. MOD-01 not re-tested; MOD-03+ not started. |

### B. Sub-module Inventory and Coverage

- **`SUB-002` — Staff Workspace (`/dashboard/workspace`):**
  - `SUB-002-A` Landing Page · `SOURCE INSPECTION` + `READ-ONLY API TEST` (`FAIL`: reuses `MainDashboardClient` with inherited defects — `MOD02-BUG-003`)
  - `SUB-002-B` Identity & Context · `SOURCE INSPECTION` (uses `session.business` & `session.branchScope`)
  - `SUB-002-C` Navigation & Shortcuts · `SOURCE INSPECTION` (reuses dashboard quick links)
  - `SUB-002-D` Actions & Controls · `BLOCKED` (persistent preference/branch switches prohibited)
  - `SUB-002-E` Data & API Integration · `READ-ONLY API TEST` + `SOURCE INSPECTION` (`GET /api/v1/workspace` unauth `401`)
  - `SUB-002-F` State & Recovery · `SOURCE INSPECTION` (`useLatestRequest`, `ErrorState`)
- **`SUB-003` — Protected Application Shell (Shared Layout & Route Guards):**
  - `SUB-003-A` Protected Route Guard · `READ-ONLY API TEST` (`PASS`: unauth redirects `307` / APIs `401`)
  - `SUB-003-B` Shared Sidebar · `SOURCE INSPECTION` (`FAIL`: 7 routes missing from `NAV_GROUPS`/`NAV_ICON_MAP`/`HREF_LABEL_KEYS` — `MOD02-BUG-001`)
  - `SUB-003-C` Shared Header & Top Bar · `SOURCE INSPECTION` (`FAIL`: 12 routes missing from `ROUTE_HEADER_KEYS` — `MOD02-BUG-002`; hardcoded English strings — `MOD02-BUG-004`; bell unread count not loaded until click — `MOD02-BUG-005`)
  - `SUB-003-D` Role-Based Navigation & Permissions · `SOURCE INSPECTION` (non-Owner roles `NOT TESTED — NO AUTHORIZED TEST ACCOUNT`)
  - `SUB-003-E` Workspace / Business Switcher · `READ-ONLY API TEST` + `SOURCE INSPECTION` (`POST /api/v1/workspace/switch` unauth `401`; live switch `BLOCKED`)
  - `SUB-003-F` Session, Auth & Logout Controls · `SOURCE INSPECTION` (logout dialog & cookie revoke present; live logout `BLOCKED` to preserve user session)
  - `SUB-003-G` Shell Error & Loading States · `SOURCE INSPECTION` (`Skeleton`, `ErrorIndicatorLine`, sanitized error messages)
  - `SUB-003-H` Responsive & Accessibility · `SOURCE INSPECTION` (skip link `#workspace-main`, `aria-expanded`, `aria-current="page"`, Escape handlers, focus rings; 5 live viewports `NOT TESTED`)

### C. All 17 Category Results — 34 Independent Result Groups

#### `SUB-002` — Staff Workspace (TC-01 through TC-17)

| Category | Status | Method | Summary / Evidence |
|---|---|---|---|
| `SUB-002` **TC-01** UI/UX | `FAIL` | `SOURCE INSPECTION` | Reuses `MainDashboardClient` directly; no dedicated Staff Workspace UI (`MOD02-BUG-003`) |
| `SUB-002` **TC-02** Functional | `FAIL` | `SOURCE INSPECTION` | Inherits `MainDashboardClient` filter/chart defects from `MOD-01` (`MOD02-BUG-003`) |
| `SUB-002` **TC-03** Form Validation | `FAIL` | `SOURCE INSPECTION` | Date range inputs lack `min`/`max` & reversed-date validation (inherited via `MainDashboardClient`) |
| `SUB-002` **TC-04** Auth & Verification | `PASS` | `READ-ONLY API TEST` | Unauth `GET /dashboard/workspace` → `HTTP 307` → `/login?reason=unauthenticated&next=%2Fdashboard%2Fworkspace` (`128 ms`) |
| `SUB-002` **TC-05** Role & Permission | `NOT TESTED` | `SOURCE INSPECTION` | `BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE` — `NOT TESTED — NO AUTHORIZED TEST ACCOUNT` |
| `SUB-002` **TC-06** Security | `PASS` | `READ-ONLY API TEST` | Unauth `branchId=not-a-uuid` → `HTTP 307` (`31 ms`); `GET /api/v1/workspace` → `HTTP 401` (`3,503 ms`) |
| `SUB-002` **TC-07** Performance | `FAIL` | `SOURCE INSPECTION` + `READ-ONLY API TEST` | Inherits unbounded 13-table `Q_ALL_REPORT_DATA` fetch; unauth `GET /api/v1/workspace`: `3,503 ms` |
| `SUB-002` **TC-08** Database | `PASS` (Partial) | `SOURCE INSPECTION` | `getAvailableWorkspacesForSession` queries `businessMemberships` scoped strictly to `profile.id` |
| `SUB-002` **TC-09** Integration | `PASS` (Boundary) | `READ-ONLY API TEST` | Workspace API enforces auth cleanly (`HTTP 401` JSON envelope) |
| `SUB-002` **TC-10** Error Handling | `PASS` (Source) | `SOURCE INSPECTION` | Errors return sanitized JSON codes (`UNAUTHORIZED`, `ACCOUNT_DISABLED`, `INTERNAL_ERROR`) |
| `SUB-002` **TC-11** Browser Compatibility | `NOT TESTED` | Environment | Edge `159.0.4402.78` present; live authenticated DOM external; other browsers `NOT TESTED` |
| `SUB-002` **TC-12** Business Logic | `FAIL` | `SOURCE INSPECTION` | Identical component rendered for Owner `/dashboard` and Staff `/dashboard/workspace` (`MOD02-BUG-003`) |
| `SUB-002` **TC-13** Reliability & Scalability | `NOT TESTED` | Safety Rule | `NOT TESTED — LOAD TEST PROHIBITED` on shared Cloud SQL DB |
| `SUB-002` **TC-14** Internal SEO | `PASS` | `READ-ONLY API TEST` | Covered by `Disallow: /dashboard/` in `/robots.txt` (verified in MOD-01) |
| `SUB-002` **TC-15** Regression | `NOT TESTED` | N/A | No prior live MOD-02 baseline |
| `SUB-002` **TC-16** Negative | `PASS` (Auth) | `READ-ONLY API TEST` | Unauth `branchId=not-a-uuid` redirected cleanly (`307`, `31 ms`) |
| `SUB-002` **TC-17** Responsive | `NOT TESTED` | `VIEWPORT SIMULATION` pending | All 5 viewports (`1920×1080`..`360×800`) pending live Edge DOM; **0 physical device tests** |

#### `SUB-003` — Protected Application Shell (TC-01 through TC-17)

| Category | Status | Method | Summary / Evidence |
|---|---|---|---|
| `SUB-003` **TC-01** UI/UX | `FAIL` | `SOURCE INSPECTION` | 7 routes fall back to `"Workspace"` group + generic icon + unlocalized labels (`MOD02-BUG-001`); 12 routes missing `ROUTE_HEADER_KEYS` (`MOD02-BUG-002`); hardcoded English strings (`MOD02-BUG-004`); bell badge `0` until clicked (`MOD02-BUG-005`) |
| `SUB-003` **TC-02** Functional | `FAIL` | `SOURCE INSPECTION` | Sidebar grouping misplaces 7 modules into fallback `"Workspace"` (`MOD02-BUG-001`) |
| `SUB-003` **TC-03** Form Validation | `PASS` (Source) | `SOURCE INSPECTION` | `POST /api/v1/auth/switch-branch` validates non-empty `branchId` (`422`), valid JSON (`400`), and branch authorization (`403`) |
| `SUB-003` **TC-04** Auth & Verification | `PASS` | `READ-ONLY API TEST` | All 5 unauth shell APIs return `HTTP 401` (`/workspace`, `/workspace/switch`, `/auth/switch-branch`, `/announcements/active`, `/ai/chat`) |
| `SUB-003` **TC-05** Role & Permission | `NOT TESTED` | `SOURCE INSPECTION` | Non-Owner roles (`BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`) — `NOT TESTED — NO AUTHORIZED TEST ACCOUNT` |
| `SUB-003` **TC-06** Security | `PASS` | `READ-ONLY API TEST` + `SOURCE INSPECTION` | `POST /api/v1/auth/switch-branch` restricts `ALL` to Owner/Admin and checks `authorizedBranches`; `handleNotificationClick` blocks open redirects (`rawUrl.startsWith("/dashboard/")`); all 5 APIs return `401` unauth |
| `SUB-003` **TC-07** Performance | `PASS` (Observation) | `READ-ONLY API TEST` | Unauth timings: `/dashboard/workspace` `128 ms`, `/announcements/active` `1,290 ms`, `/workspace/switch` `1,399 ms`, `/auth/switch-branch` `1,549 ms`, `/workspace` `3,503 ms`, `/ai/chat` `3,575 ms` (dev-mode cold route compilation latency) |
| `SUB-003` **TC-08** Database | `PASS` (Source) | `SOURCE INSPECTION` | `switch-branch` revokes old `jti` and validates membership against `resolveAuthContextByUid` |
| `SUB-003` **TC-09** Integration | `PASS` (Boundary) | `READ-ONLY API TEST` | Shell API boundaries return standardized JSON envelopes with `requestId` |
| `SUB-003` **TC-10** Error Handling | `PASS` (Source) | `SOURCE INSPECTION` | `handleLogout` & `handleBranchSwitch` handle network/API errors gracefully with user-friendly flash messages |
| `SUB-003` **TC-11** Browser Compatibility | `NOT TESTED` | Environment | Edge `159.0.4402.78` present; live authenticated DOM external; other browsers `NOT TESTED` |
| `SUB-003` **TC-12** Business Logic | `PASS` (Source) | `SOURCE INSPECTION` | `getNavigationForUser()` filters by `roles`, `permission`, and `modulePermissions` (`isVisible && canView`) |
| `SUB-003` **TC-13** Reliability & Scalability | `NOT TESTED` | Safety Rule | `NOT TESTED — LOAD TEST PROHIBITED` on shared Cloud SQL DB |
| `SUB-003` **TC-14** Internal SEO | `PASS` | `READ-ONLY API TEST` | Covered by `Disallow: /dashboard/` in `/robots.txt` |
| `SUB-003` **TC-15** Regression | `NOT TESTED` | N/A | No prior live MOD-02 baseline |
| `SUB-003` **TC-16** Negative | `PASS` | `READ-ONLY API TEST` | Unauth POSTs with `{}` to `/workspace/switch` and `/auth/switch-branch` rejected cleanly with `HTTP 401` |
| `SUB-003` **TC-17** Responsive | `NOT TESTED` | `VIEWPORT SIMULATION` pending | All 5 viewports (`1920×1080`..`360×800`) pending live Edge DOM; **0 physical device tests** |

### D. Test Execution Register (Key Executed / Blocked / Not Tested Scenarios)

| Test ID | Sub-module | Category | Scenario | Method | Expected | Actual | Status | Bug ID |
|---|---|---|---|---|---|---|---|---|
| `MOD02-SUB002-TC04-001` | `SUB-002` | TC-04 | Unauth `GET /dashboard/workspace` | `READ-ONLY API TEST` | Redirect `/login` | `HTTP 307` (`128 ms`) | `PASS` | — |
| `MOD02-SUB002-TC06-001` | `SUB-002` | TC-06 | Unauth `branchId=not-a-uuid` | `READ-ONLY API TEST` | Redirect `/login` | `HTTP 307` (`31 ms`) | `PASS` | — |
| `MOD02-SUB002-TC06-002` | `SUB-002` | TC-06 | Unauth `GET /api/v1/workspace` | `READ-ONLY API TEST` | `HTTP 401` | `HTTP 401` (`3,503 ms`) | `PASS` | — |
| `MOD02-SUB002-TC02-001` | `SUB-002` | TC-02 | Distinct Staff Workspace experience | `SOURCE INSPECTION` | Role-tailored workspace | Reuses `MainDashboardClient` verbatim | `FAIL` | `MOD02-BUG-003` |
| `MOD02-SUB003-TC04-001` | `SUB-003` | TC-04 | Unauth `POST /api/v1/workspace/switch` | `READ-ONLY API TEST` | `HTTP 401` | `HTTP 401` (`1,399 ms`) | `PASS` | — |
| `MOD02-SUB003-TC04-002` | `SUB-003` | TC-04 | Unauth `POST /api/v1/auth/switch-branch` | `READ-ONLY API TEST` | `HTTP 401` | `HTTP 401` (`1,549 ms`) | `PASS` | — |
| `MOD02-SUB003-TC04-003` | `SUB-003` | TC-04 | Unauth `GET /api/v1/announcements/active` | `READ-ONLY API TEST` | `HTTP 401` | `HTTP 401` (`1,290 ms`) | `PASS` | — |
| `MOD02-SUB003-TC04-004` | `SUB-003` | TC-04 | Unauth `GET /api/v1/ai/chat` | `READ-ONLY API TEST` | `HTTP 401` | `HTTP 401` (`3,575 ms`) | `PASS` | — |
| `MOD02-SUB003-TC01-001` | `SUB-003` | TC-01 | All 26 dashboard items in `NAV_GROUPS` / `NAV_ICON_MAP` / `HREF_LABEL_KEYS` | `SOURCE INSPECTION` | 26 / 26 mapped | 7 missing (`hr`, `b2b`, `khata`, `pickup`, `accounting`, `ai-insights`, `ai-content`) | `FAIL` | `MOD02-BUG-001` |
| `MOD02-SUB003-TC01-002` | `SUB-003` | TC-01 | Localized header keys (`ROUTE_HEADER_KEYS`) | `SOURCE INSPECTION` | 26 / 26 mapped | 12 missing | `FAIL` | `MOD02-BUG-002` |
| `MOD02-SUB003-TC01-003` | `SUB-003` | TC-01 | Shell labels use `useTranslation()` | `SOURCE INSPECTION` | No hardcoded English | 10+ hardcoded English strings | `FAIL` | `MOD02-BUG-004` |
| `MOD02-SUB003-TC01-004` | `SUB-003` | TC-01 | Notification bell shows live unread badge on load | `SOURCE INSPECTION` | Badge visible before click | Lazy-loads only on bell click (`unreadCount` starts at `0`) | `FAIL` | `MOD02-BUG-005` |
| `MOD02-SUB003-TC04-005` | `SUB-003` | TC-04 | Live logout & session termination | — | Sign out & clear cookie | Prohibited to avoid disrupting user's session | `BLOCKED` | — |
| `MOD02-SUB003-TC02-001` | `SUB-003` | TC-02 | Persistent workspace/branch switch | — | Switch & verify data | Write/session mutation prohibited | `BLOCKED` | — |
| `MOD02-SUB002/003-TC05-001` | Both | TC-05 | Non-Owner role matrix verification | — | Verify 5 staff roles | `NOT TESTED — NO AUTHORIZED TEST ACCOUNT` | `NOT TESTED` | — |
| `MOD02-SUB002/003-TC11/17` | Both | TC-11/17 | Live Edge DOM & 5 viewport simulations | — | Visual verification | Manual Edge window external; 0 physical devices | `NOT TESTED` | — |

### E. Defect Register

| Bug ID | Sub-module | Component | Severity | Description | Root Cause (Confirmed) | Recommended Fix | Retest |
|---|---|---|---|---|---|---|---|
| `MOD02-BUG-001` | `SUB-003` | `SUB-003-B` (Sidebar) | **Medium** | **7** dashboard routes (`/dashboard/hr`, `/dashboard/b2b`, `/dashboard/khata`, `/dashboard/pickup`, `/dashboard/accounting`, `/dashboard/ai-insights`, `/dashboard/ai-content`) are missing from `NAV_GROUPS`, `NAV_ICON_MAP`, and `HREF_LABEL_KEYS`, causing them to dump into the fallback `"Workspace"` group with generic `LayoutDashboard` icons and unlocalized labels | `src/components/auth/ProtectedShell.jsx` omits those 7 hrefs from the 3 lookup maps | Add all 7 routes to appropriate `NAV_GROUPS`, `NAV_ICON_MAP`, and `HREF_LABEL_KEYS` | OPEN |
| `MOD02-BUG-002` | `SUB-003` | `SUB-003-C` (Header) | **Low** | **12** dashboard routes (`/dashboard/hr`, `b2b`, `khata`, `pickup`, `suppliers`, `shop`, `gst`, `accounting`, `ai-insights`, `ai-content`, `subscription`, `workspace`) are missing from `ROUTE_HEADER_KEYS`, causing empty/unlocalized subtitles | `src/components/auth/ProtectedShell.jsx` L758–764 falls back to `""` when `navLabel` exists without `routeHeader` | Add `ROUTE_HEADER_KEYS` entries for all 12 routes | OPEN |
| `MOD02-BUG-003` | `SUB-002` | `SUB-002-A` (Workspace) | **Medium** | `/dashboard/workspace` reuses `MainDashboardClient` verbatim without a distinct Staff Workspace view, and inherits all `MOD-01` defects (`MOD01-BUG-001`..`006`) | `src/app/dashboard/workspace/page.jsx` renders `<MainDashboardClient />` directly | Build a focused Staff Workspace landing view or pass role-appropriate mode props | OPEN |
| `MOD02-BUG-004` | `SUB-003` | `SUB-003-C` (Header) | **Low** | 10+ hardcoded English strings in `ProtectedShell.jsx` (`"Workspace groups"`, `"Quick Jump"`, `"Switching branch..."`, logout/branch error messages) | Missing `t(...)` translation calls | Move strings to `locales/` | OPEN |
| `MOD02-BUG-005` | `SUB-003` | `SUB-003-C` (Bell) | **Low** | Header notification bell unread badge initializes to `0` and only fetches `/api/v1/notifications?limit=5` after the user clicks the bell icon | `ProtectedShell.jsx` L555–660 defers notification fetch until `handleToggleNotifications` | Fetch lightweight unread count on mount/context change | OPEN |

*(Out-of-scope observation noted only: `/dashboard/support` includes `CASHIER`, `SALES_STAFF`, `EMPLOYEE` in `allowedRoles` without `support:read` in `ROLE_DEFAULT_PERMISSIONS`. Support module was NOT tested here.)*

### F. Authentication & Authorization Findings
- All 6 protected endpoints tested unauthenticated returned `HTTP 307` (page route) or `HTTP 401` (APIs) cleanly.
- `POST /api/v1/auth/switch-branch` independently verifies `isBusinessWideRole()` for `ALL` and membership in `authorizedBranches` for single branch switches, and revokes the previous session `jti`.
- Non-Owner roles (`BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`) are **`NOT TESTED — NO AUTHORIZED TEST ACCOUNT`**.

### G. Navigation & Shell Findings
- Confirmed the previously flagged P0 lead: **exact 7 routes** fall into the fallback `"Workspace"` sidebar group (`MOD02-BUG-001`).
- Skip link (`#workspace-main`), `aria-expanded`, `aria-current="page"`, `aria-label`, Escape dismissal on bell popover, and `Ctrl+K` command palette shortcut are cleanly implemented in source.

### H. Business & Context Isolation Findings
- `getAvailableWorkspacesForSession()` scopes non-Super-Admin users strictly to active memberships (`userId == profile.id`).
- `handleNotificationClick()` guards against open redirects by requiring `rawUrl.startsWith("/dashboard/")`.
- Cross-business switch was NOT executed live to protect existing data.

### I. Performance Findings
- Unauthenticated `GET /dashboard/workspace`: `128 ms`
- Unauthenticated `GET /dashboard/workspace?branchId=not-a-uuid`: `31 ms`
- Unauthenticated `GET /api/v1/announcements/active`: `1,290 ms`
- Unauthenticated `POST /api/v1/workspace/switch`: `1,399 ms`
- Unauthenticated `POST /api/v1/auth/switch-branch`: `1,549 ms`
- Unauthenticated `GET /api/v1/workspace`: `3,503 ms`
- Unauthenticated `GET /api/v1/ai/chat`: `3,575 ms`
- *(Note: Next.js dev mode compiles API routes lazily on first hit.)*

### J. Browser & Responsive Findings
- Microsoft Edge `159.0.4402.78` confirmed installed. Live authenticated DOM rendering and all 5 viewport simulations (`1920×1080`, `1366×768`, `768×1024`, `390×844`, `360×800`) are **`NOT TESTED`**. **0 physical device tests performed.**

### K. Coverage Summary

| Scope | Total Category Results | `PASS` | `FAIL` | `BLOCKED` | `NOT TESTED` | `N/A` |
|---|---|---|---|---|---|---|
| `SUB-002` (17 categories) | **17** | **7** | **5** | **0** | **5** | **0** |
| `SUB-003` (17 categories) | **17** | **10** | **2** | **0** | **5** | **0** |
| **MOD-02 Total (34 groups)** | **34** | **17** | **7** | **0** | **10** | **0** |

| Defect Severity | Count | Bug IDs |
|---|---|---|
| Critical | **0** | — |
| High | **0** | — |
| Medium | **2** | `MOD02-BUG-001`, `MOD02-BUG-003` |
| Low | **3** | `MOD02-BUG-002`, `MOD02-BUG-004`, `MOD02-BUG-005` |
| Informational | **0** | — |

### L. Overall Module Verdict

- **Overall Module Verdict:** **`PASS WITH OBSERVATIONS`** (Auth/Security boundaries solid; 2 Medium & 3 Low UI/i18n/grouping defects confirmed in source; zero Critical/High security defects found in MOD-02 itself; note `MOD02-BUG-003` inherits MOD-01's High-severity `MainDashboardClient`/`reports/service.js` defects).
