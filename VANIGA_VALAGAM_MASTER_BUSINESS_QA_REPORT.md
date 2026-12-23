# Vaniga Valagam — Master Business QA Report

> **Permanent Master Document**  
> This is the single canonical QA and audit report for all **Business Owner** and **Business Staff** modules of Vaniga Valagam. All subsequent QA tasks must append to or update this same document without creating duplicate reports or overwriting prior findings.

---

## 1. Project Information

| Attribute | Value |
| :--- | :--- |
| **Project Name** | Vaniga Valagam (`vaniga-valagam`) |
| **Repository Root** | `d:\vaniga valagam` |
| **Version** | `0.1.0` (private) |
| **Framework & Runtime** | Next.js `15.3.0` (App Router), React `19.1.0`, Tailwind CSS `4.1.0` |
| **Dev / Start Port** | `8080` (`next dev -p 8080`, `next start -p 8080`) |
| **Database Layer** | Firebase Data Connect (PostgreSQL + GraphQL schema in `dataconnect/schema/schema.gql` & `dataconnect/schema/storefront.gql`) |
| **Authentication** | Firebase Auth (Client SDK + Admin SDK + REST) + HMAC-signed HTTP-only session cookie (`AUTH_SESSION_SECRET`) |
| **Key Dependencies** | `firebase`, `firebase-admin`, `@dataconnect/generated`, `@google/genai`, `lucide-react`, `recharts`, `framer-motion`, `leaflet`, `qrcode` |
| **Local Emulators (`firebase.json`)** | Firebase Auth (`127.0.0.1:9099`), Data Connect (`127.0.0.1:9399`, `pgliteData`) |
| **Audit Type** | Task 1 — Complete Read-Only Business Module & Sub-Module Audit |
| **Audit Date** | 2026-12-23 |
| **Source Code Modified** | **No** (strictly read-only audit) |

### 1.1 Environment & Runtime Services (from `.env.example`)
- **Database / Auth**: Firebase Client & Data Connect Emulator settings
- **Session Security**: `AUTH_SESSION_SECRET` (32+ chars in production)
- **Email**: Mailtrap Sandbox (`EMAIL_PROVIDER=mailtrap_sandbox`, `MAILTRAP_API_TOKEN`, `MAILTRAP_INBOX_ID`)
- **Payments**: `PAYMENT_MODE` (`MOCK` | `RAZORPAY_TEST` | `RAZORPAY_LIVE`), `ENABLE_MOCK_PAYMENTS`, `ALLOW_RAZORPAY_LIVE`
- **AI**: Gemini (`GEMINI_API_KEY`) or OpenAI-compatible provider (configurable via `PlatformConfig` key `AI_GLOBAL_CONFIG`)
- **Messaging**: Meta WhatsApp Business Cloud API (`WHATSAPP_WABA_ID`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`), SMS (`NONE` | `GENERIC_HTTP` | `TWILIO` | `MSG91`), encrypted with `MESSAGING_ENCRYPTION_KEY`
- **Scheduler**: `CRON_SECRET` (used by `/api/v1/cron/subscription-reminders`)

---

## 2. Testing Scope

### 2.1 INCLUDED
- **Business Owner Dashboard** (`/dashboard`) and **Staff Workspace** (`/dashboard/workspace`)
- **All Business Owner & Business Admin modules** under `/dashboard/*`
- **All Business Staff modules** accessible to `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, and `EMPLOYEE`
- **Every business sub-module** (sub-routes, embedded tabs, modals, detail views)
- **Internal business workflows, APIs** (`/api/v1/*` excluding `/api/v1/admin/*` and `/api/v1/public/*`), **database schema tables**, **RBAC permissions**, and **external service integrations**

### 2.2 EXCLUDED COMPLETELY
- Entire **Super Admin Dashboard** and all modules under `/admin/*` and `/api/v1/admin/*`
- External **public Custom Storefront** (`/shop/[businessSlug]/*`, `/storefront-host/*`)
- Public storefront pages, discovery landing pages, and **customer-facing storefront workflows** (`/customer/*`, `/api/v1/public/*`, `/api/v1/customer-auth/*`)

> **Note on `/dashboard/shop` (Online Shop Admin)**: Included because it is an internal **Business Owner / Staff management module** inside the Business Dashboard. Its external customer-facing storefront rendering is excluded.

---

## 3. Roles & RBAC Summary

Defined in `src/lib/auth/rbac.js`:

| Role Code | Label | Default Route | Scope Summary |
| :--- | :--- | :--- | :--- |
| `BUSINESS_OWNER` | Business Owner | `/dashboard` | Full access to all business modules, settings, GST, billing/subscription, employees, branches, and store management (`store:*`, `business:read/write`, `branch:manage`, `employee:read/manage`, `pos:write/refund`, `inventory:read/write`, `crm:read/write`, `expense:read/write/approve`, `loyalty:manage`, `subscription:read/manage`, `reports:read`, `support:read/write`). |
| `BUSINESS_ADMIN` | Business Admin | `/dashboard` | Same as `BUSINESS_OWNER` except **no** `business:write` and **no** `subscription:manage` by default. |
| `BRANCH_MANAGER` | Branch Manager | `/dashboard/branch` | Branch-scoped management: `store:orders:manage`, `branch:manage`, `employee:read/manage`, `pos:write/refund`, `inventory:read/write`, `crm:read/write`, `expense:read/write`, `reports:read`, `support:read/write`. Cannot access `/dashboard/business` or `/dashboard/subscription`. |
| `CASHIER` | Cashier | `/dashboard/workspace` | `pos:write`, `crm:read/write`, `inventory:read`. Access to Workspace, Dashboard, POS, Customers, Khata, Store Pickup, Products, Inventory, HR (self-service), Notifications, Support. **Excluded from `/dashboard/shop`.** |
| `SALES_STAFF` | Sales Staff | `/dashboard/workspace` | Same as `CASHIER`, plus `/dashboard/shop` (route allows entry, subject to `getShopPermissionsForSession`). |
| `EMPLOYEE` | Employee | `/dashboard/workspace` | Same permissions as `SALES_STAFF` (`pos:write`, `crm:read/write`, `inventory:read`), plus `/dashboard/shop` route entry. |

### 3.1 Dynamic Module Matrix Gaps (Audit Finding)
`applyModuleMatrixToPermissions()` and `APP_MODULES` in `src/lib/auth/rbac.js` cover:
- `STORE_SETTINGS`, `STORE_PRODUCTS`, `STORE_CATEGORIES`, `STORE_ORDERS`, `STORE_PAYMENTS`, `STORE_REFUNDS`, `STORE_REVIEWS`, `STORE_OFFERS`
- `DASHBOARD`, `BUSINESS`, `BRANCH`, `EMPLOYEE`, `CUSTOMER`, `PRODUCT`, `INVENTORY`, `PURCHASE`, `POS`, `EXPENSE`, `REPORTS`, `GST`, `OFFERS`, `SUBSCRIPTION`, `SUPPORT`

**Not registered in `APP_MODULES`** (cannot be independently toggled by the dynamic `RoleModulePermission` matrix):
- `SUPPLIERS` (`/dashboard/suppliers`)
- `NOTIFICATIONS` (`/dashboard/notifications`)
- `HR` (`/dashboard/hr`)
- `B2B` (`/dashboard/b2b`)
- `KHATA` (`/dashboard/khata`)
- `PICKUP` (`/dashboard/pickup`)
- `ACCOUNTING` (`/dashboard/accounting`)
- `AI_INSIGHTS` (`/dashboard/ai-insights`)
- `AI_CONTENT` (`/dashboard/ai-content`)

### 3.2 Sidebar Navigation Grouping & i18n Gaps (Audit Finding)
In `src/components/auth/ProtectedShell.jsx`, `NAV_GROUPS` organizes business navigation into:
1. **Retail & Operations**: `/dashboard`, `/dashboard/pos`, `/dashboard/customers`, `/dashboard/offers`
2. **Online Store**: `/dashboard/shop`
3. **Catalog & Inventory**: `/dashboard/products`, `/dashboard/inventory`, `/dashboard/suppliers`, `/dashboard/purchases`
4. **Finance & Analytics**: `/dashboard/expenses`, `/dashboard/gst`, `/dashboard/reports`
5. **Administration**: `/dashboard/business`, `/dashboard/branch`, `/dashboard/employees`, `/dashboard/subscription`, `/dashboard/support`, `/dashboard/notifications`, `/dashboard/workspace`

The following **7 active business routes** exist in `NAVIGATION_ITEMS` (`rbac.js`) and `src/app/dashboard/*`, but are **omitted** from `NAV_GROUPS`, `HREF_LABEL_KEYS`, `ROUTE_HEADER_KEYS`, and `NAV_ICON_MAP` in `ProtectedShell.jsx`:
- `/dashboard/hr`
- `/dashboard/b2b`
- `/dashboard/khata`
- `/dashboard/pickup`
- `/dashboard/accounting`
- `/dashboard/ai-insights`
- `/dashboard/ai-content`

**Impact**: They fall into a catch-all `"Workspace"` group at the bottom of the sidebar, display hardcoded English labels (no i18n translation keys), and all share the fallback `LayoutDashboard` icon.

---

## 4. Business Module Inventory

Total Business Dashboard top-level modules identified: **26 routes** (plus 1 shared layout shell).

| # | Module Name | Route | Primary Component | Allowed Roles | Required Permission | Feature Flag Gate | Sidebar Group |
| :- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Business Dashboard | `/dashboard` | `MainDashboardClient.jsx` | Owner, Admin (nav); all business roles (route rule) | `business:read` (nav) / `null` (route) | None | Retail & Operations |
| 2 | Staff Workspace | `/dashboard/workspace` | `MainDashboardClient.jsx` | All 6 business roles | `null` | None | Administration |
| 3 | POS & Sales | `/dashboard/pos` | `PosTerminalClient.jsx` | All 6 business roles | `pos:write` | None | Retail & Operations |
| 4 | Customer CRM | `/dashboard/customers` | `CustomerManagementClient.jsx` | All 6 business roles | `crm:read` | None | Retail & Operations |
| 5 | Offers & Loyalty | `/dashboard/offers` | `OffersLoyaltyClient.jsx` | Owner, Admin, Branch Mgr | `crm:read` | None | Retail & Operations |
| 6 | Online Shop Management | `/dashboard/shop` | `ShopManagementClient.jsx` | Owner, Admin, Branch Mgr, Sales Staff, Employee | `null` (tab-level `store:*`) | `ONLINE_SHOP` | Online Store |
| 7 | Product Management | `/dashboard/products` | `ProductManagementClient.jsx` | All 6 business roles | `inventory:read` | None | Catalog & Inventory |
| 8 | Inventory Management | `/dashboard/inventory` | `InventoryManagementClient.jsx` | All 6 business roles | `inventory:read` | None | Catalog & Inventory |
| 9 | Supplier Management | `/dashboard/suppliers` | `SupplierManagementClient.jsx` | Owner, Admin, Branch Mgr | `inventory:write` | None | Catalog & Inventory |
| 10 | Purchase Management | `/dashboard/purchases` | `PurchaseManagementClient.jsx` | Owner, Admin, Branch Mgr | `inventory:write` | None | Catalog & Inventory |
| 11 | Expense Management | `/dashboard/expenses` | `ExpenseManagementClient.jsx` | Owner, Admin, Branch Mgr | `expense:read` | None | Finance & Analytics |
| 12 | GST & Compliance | `/dashboard/gst` | `GstHubClient.jsx` | Owner, Admin, Branch Mgr | `reports:read` | None | Finance & Analytics |
| 13 | Reports & Analytics | `/dashboard/reports` | `ReportsAnalyticsClient.jsx` | Owner, Admin, Branch Mgr | `reports:read` | None | Finance & Analytics |
| 14 | Business Management | `/dashboard/business` | `BusinessManagementClient.jsx` | Owner, Admin | `business:read` | None | Administration |
| 15 | Branch Management | `/dashboard/branch` | `BranchManagementClient.jsx` | Owner, Admin, Branch Mgr | `branch:manage` | None | Administration |
| 16 | Employee Management | `/dashboard/employees` | `EmployeeManagementClient.jsx` | Owner, Admin, Branch Mgr | `employee:read` | None | Administration |
| 17 | Subscription & Billing | `/dashboard/subscription` | `SubscriptionClient.jsx` | Owner, Admin | `subscription:read` | None | Administration |
| 18 | Business Support | `/dashboard/support` | `BusinessSupportClient.jsx` | All 6 business roles | `support:read` | None | Administration |
| 19 | Notifications & Messaging | `/dashboard/notifications` | `NotificationsClient.jsx` | All 6 business roles | `null` | None | Administration |
| 20 | HR, Attendance & Payroll | `/dashboard/hr` | `HrDashboardClient.jsx` | All 6 business roles | `null` (action-level) | `HR_PAYROLL_SUITE` | *Catch-all: Workspace* |
| 21 | B2B Wholesale | `/dashboard/b2b` | `B2bDashboardClient.jsx` | Owner, Admin, Branch Mgr | `null` | `B2B_WHOLESALE_PORTAL` | *Catch-all: Workspace* |
| 22 | Digital Khata | `/dashboard/khata` | `KhataDashboardClient.jsx` | All 6 business roles | `crm:read` | `KHATA_LEDGER` | *Catch-all: Workspace* |
| 23 | Store Pickup | `/dashboard/pickup` | `PickupDashboardClient.jsx` | All 6 business roles | `null` | `STORE_PICKUP_RESERVATION` | *Catch-all: Workspace* |
| 24 | Accounting & ERP | `/dashboard/accounting` | `AccountingDashboardClient.jsx` | Owner, Admin, Branch Mgr | `reports:read` | `ADVANCED_ACCOUNTING_ERP` | *Catch-all: Workspace* |
| 25 | AI Intelligence | `/dashboard/ai-insights` | `AiInsightsClient.jsx` | Owner, Admin, Branch Mgr | `reports:read` | AI config / Data Engine | *Catch-all: Workspace* |
| 26 | AI Content Studio | `/dashboard/ai-content` | `AiContentClient.jsx` | Owner, Admin, Branch Mgr | `null` | AI config / Template Mode | *Catch-all: Workspace* |

> **Global Business Shell Features** (`ProtectedShell.jsx`):
> - Multi-branch context switcher (`/api/v1/auth/switch-branch`, supports `ALL` branches for Owner/Admin)
> - Multi-business workspace switcher (`/api/v1/workspace`, `/api/v1/workspace/switch`)
> - Quick Command Palette (`Ctrl+K` / `⌘K`)
> - Notification Bell popover (loads latest 5 from `/api/v1/notifications?limit=5`)
> - Dashboard Announcement Banners (`DashboardAnnouncementBanners.jsx` -> `/api/v1/announcements/active`, `/api/v1/announcements/[announcementId]/dismiss`)
> - Header Preferences (theme/language toggle) & Logout confirmation dialog (`/api/v1/auth/logout`)

### 4.1 Business Staff Module Access Matrix

| Module | `BRANCH_MANAGER` | `CASHIER` | `SALES_STAFF` | `EMPLOYEE` |
| :--- | :---: | :---: | :---: | :---: |
| Business Dashboard (`/dashboard`) | Route allowed (hidden in nav) | Route allowed (hidden in nav) | Route allowed (hidden in nav) | Route allowed (hidden in nav) |
| Staff Workspace (`/dashboard/workspace`) | Yes | Yes (default) | Yes (default) | Yes (default) |
| POS & Sales (`/dashboard/pos`) | Full (incl. refund) | Sell (no refund) | Sell (no refund) | Sell (no refund) |
| Customer CRM (`/dashboard/customers`) | Full | Read/Write | Read/Write | Read/Write |
| Digital Khata (`/dashboard/khata`) | Full + manage limits/reverse | View + credit sale + payment | View + credit sale + payment | View + credit sale + payment |
| Store Pickup (`/dashboard/pickup`) | Full | Allowed | Allowed | Allowed |
| Product Management (`/dashboard/products`) | Full | Read only | Read only | Read only |
| Inventory Management (`/dashboard/inventory`) | Full + transfers | Read only | Read only | Read only |
| Suppliers (`/dashboard/suppliers`) | Full | Denied | Denied | Denied |
| Purchases (`/dashboard/purchases`) | Full | Denied | Denied | Denied |
| Offers & Loyalty (`/dashboard/offers`) | Read (manage if `loyalty:manage`) | Denied | Denied | Denied |
| Online Shop (`/dashboard/shop`) | Orders tab only | Denied | Route open (tab-gated) | Route open (tab-gated) |
| Expenses (`/dashboard/expenses`) | Read/Write (no approve) | Denied | Denied | Denied |
| Reports / GST / Accounting / AI | Read / Export | Denied | Denied | Denied |
| Branch Management (`/dashboard/branch`) | Branch-scoped | Denied | Denied | Denied |
| Employee Management (`/dashboard/employees`) | Branch-scoped | Denied | Denied | Denied |
| HR, Attendance & Payroll (`/dashboard/hr`) | Leaves & Drawer approval | Self check-in/out & leave | Self check-in/out & leave | Self check-in/out & leave |
| B2B Wholesale (`/dashboard/b2b`) | Full | Denied | Denied | Denied |
| Notifications (`/dashboard/notifications`) | Allowed | Allowed | Allowed | Allowed |
| Support (`/dashboard/support`) | Allowed | Allowed | Allowed | Allowed |
| Business Settings (`/dashboard/business`) | Denied | Denied | Denied | Denied |
| Subscription (`/dashboard/subscription`) | Denied | Denied | Denied | Denied |

---

## 5. Complete Sub-Module Inventory

Every sub-module is listed under its exact parent module.

### 5.1 Business Dashboard (`/dashboard`) & Staff Workspace (`/dashboard/workspace`)
- Both routes render `MainDashboardClient.jsx` with role-scoped data from `/api/v1/dashboard`.
- Includes active announcement banners (`DashboardAnnouncementBanners.jsx`).

### 5.2 POS & Sales (`/dashboard/pos`)
- **Tab: POS Terminal** (`activeTab = "pos"`):
  - Branch selector, category filter, product search, cart management
  - Customer selector (automatically fetches Digital Khata balance via `/api/v1/khata/accounts/[customerId]`)
  - Transaction types (`POS_COUNTER`, delivery state/address, bill-to, export doc type/number `LUT-DECLARED`, `BOND-DECLARED`, `SHIPPING-BILL`, `SEZ-ENDORSEMENT`)
  - Discounts, Promo Offer code validation (`/api/v1/offers/validate`), Loyalty point redemption
  - Payment methods (Cash, UPI, Card, Credit/Khata with manager approval toggle)
  - Server billing quote integration (`/api/v1/pos/quote`)
- **Tab: Sales History** (`activeTab = "sales"`): Search, status filter, sales list (`/api/v1/sales`)
- **Modal: GST Invoice Receipt** (`PosGstInvoiceView.jsx` -> `/api/v1/sales/[saleId]/invoice`)
- **Modal: Return & Refund** (`/api/v1/sales/[saleId]/returns`)
- **Modal: Store Pickup Reservation Verification** (`PosReservationVerifyModal.jsx`):
  - **Camera / QR Scan Mode** (uses native `BarcodeDetector` + `navigator.mediaDevices.getUserMedia` to scan `VV-PICKUP:<CODE>:<OTP>`)
  - **Manual Code + 6-digit OTP Mode**
  - Converts verified reservation directly to a completed POS sale

### 5.3 Customer CRM (`/dashboard/customers`)
- **Sub-route**: Customer Detail (`/dashboard/customers/[customerId]` — `CustomerDetailClient.jsx`)
- **Components**: `CustomerManagementClient.jsx`, `CustomerFormFields.jsx`
- **APIs**: `/api/v1/customers`, `/api/v1/customers/[customerId]`

### 5.4 Offers & Loyalty (`/dashboard/offers`)
- **Sub-route**: Offer Detail (`/dashboard/offers/[offerId]` — `OfferDetailClient.jsx`)
- **Tab: Offers** (CRUD promotional offers, percentage/flat, product/category scoping, date window)
- **Tab: Loyalty** (config earn/redeem rules, customer point balances, manual point adjustment, transaction history)
- **Embedded Tab: Store Offers** (`StoreOffersTab.jsx` -> `/api/v1/shop/offers`, `/api/v1/shop/offers/[offerId]`)
- **Embedded Tab: Store Coupons** (`StoreCouponsTab.jsx` -> `/api/v1/shop/coupons`, `/api/v1/shop/coupons/[couponId]`)
- **Embedded Tab: Rewards Hub** (`RewardsHubTab.jsx` -> `/api/v1/loyalty/rewards`)
- **APIs**: `/api/v1/offers`, `/api/v1/offers/[offerId]`, `/api/v1/offers/validate`, `/api/v1/loyalty`, `/api/v1/loyalty/rewards`

### 5.5 Online Shop Management (`/dashboard/shop`)
Contains **17 sub-modules (tabs)** inside `ShopManagementClient.jsx`, each gated by `store:*` permissions:
1. **Storefront Dashboard** (`dashboard` -> `StorefrontDashboardTab.jsx`, `/api/v1/shop/dashboard`)
2. **Shop Settings** (`settings` -> shop name, slug, tagline, description, logo/banner upload, fulfillment branch, publication status `DRAFT`/`PUBLISHED`/`UNPUBLISHED`, delivery fee/free delivery/min order)
3. **Store Design** (`design` -> `StoreDesignTab.jsx`, `/api/v1/shop/design`, includes file uploads)
4. **Banners** (`banners` -> `StoreBannersTab.jsx`, `/api/v1/shop/banners`, `/api/v1/shop/banners/[bannerId]`, `/api/v1/shop/banners/upload`)
5. **Categories** (`categories` -> `StoreCategoriesTab.jsx`, `/api/v1/shop/categories`, `/api/v1/shop/categories/[categoryId]`, includes file upload)
6. **Store Pages** (`pages` -> `StorePagesTab.jsx`, `/api/v1/shop/pages`, `/api/v1/shop/pages/[pageId]`)
7. **Shipping & Pickup** (`shipping` -> `StoreShippingTab.jsx`, `/api/v1/shop/shipping`)
8. **Enquiries** (`enquiries` -> `StoreEnquiriesTab.jsx`, `/api/v1/shop/enquiries`, `/api/v1/shop/enquiries/[enquiryId]`)
9. **SEO & URLs** (`seo` -> `StoreSeoTab.jsx`, `/api/v1/shop/seo`)
10. **Product Catalog** (`catalog` -> `StoreProductsTab.jsx`, `/api/v1/shop/products/[productId]`, `/api/v1/shop/inventory`, includes file uploads)
11. **Online Orders** (`orders` -> `StoreOrderDetail.jsx`, `/api/v1/shop/orders/[saleId]`, fulfillment transitions)
12. **Returns** (`returns` -> `StoreReturnsTab.jsx`)
13. **Reviews** (`reviews` -> review moderation via `/api/v1/shop/management/[section]`)
14. **Wishlist Analytics** (`wishlist` -> via `/api/v1/shop/management/[section]`)
15. **Domains** (`domains` -> custom domain verification via DNS TXT/CNAME + SNI route check in `src/lib/shop/domain-provider.js`)
16. **Advanced Settings** (`operations` -> `StoreOperationsTab.jsx`)
17. **Payments & Refunds** (`payments` -> `StorePaymentsTab.jsx`, `/api/v1/shop/payments`, `/api/v1/shop/payments/[saleId]`)

### 5.6 Product Management (`/dashboard/products`)
- **Sub-route**: Product Detail (`/dashboard/products/[productId]` — `ProductDetailClient.jsx`)
- **Tab: Products** (`activeTab = "products"`): CRUD simple & variant products, SKU, barcode, HSN, tax rate/inclusive
- **Tab: Categories** (`activeTab = "categories"`): CRUD product categories
- **APIs**: `/api/v1/products`, `/api/v1/products/[productId]`, `/api/v1/products/categories`, `/api/v1/products/categories/[categoryId]`

### 5.7 Inventory Management (`/dashboard/inventory`)
- **Tab: Overview** (`activeTab = "overview"`): Branch stock levels, reorder levels, stock adjustments
- **Tab: Inter-Branch Transfers** (`activeTab = "transfers"`): Request & confirm stock transfers
- **Tab: Movement History** (`activeTab = "history"`): Immutable stock audit trail
- **APIs**: `/api/v1/inventory`, `/api/v1/inventory/adjustments`, `/api/v1/inventory/history`, `/api/v1/inventory/transfers`, `/api/v1/inventory/transfers/[transferId]`

### 5.8 Supplier Management (`/dashboard/suppliers`)
- **Sub-route**: Supplier Detail (`/dashboard/suppliers/[supplierId]` — `SupplierDetailClient.jsx`)
- **Components**: `SupplierManagementClient.jsx`, `SupplierFormFields.jsx`
- **APIs**: `/api/v1/suppliers`, `/api/v1/suppliers/[supplierId]`

### 5.9 Purchase Management (`/dashboard/purchases`)
- **Sub-route**: Purchase Order Detail (`/dashboard/purchases/[purchaseId]` — `PurchaseDetailClient.jsx`)
- **Workflows**: Draft PO, stock receiving (idempotent `PurchaseReceipt`), supplier payments (`SupplierPayment`)
- **APIs**: `/api/v1/purchases`, `/api/v1/purchases/[purchaseId]`, `/api/v1/purchases/[purchaseId]/receive`, `/api/v1/purchases/[purchaseId]/payments`

### 5.10 Expense Management (`/dashboard/expenses`)
- **Sub-route**: Expense Detail (`/dashboard/expenses/[expenseId]` — `ExpenseDetailClient.jsx`)
- **Tab: Expenses** (`expenses`): CRUD operating expenses, approval workflow
- **Tab: Categories** (`categories`): CRUD expense categories
- **Tab: Summary** (`summary`): Aggregated expense breakdown
- **APIs**: `/api/v1/expenses`, `/api/v1/expenses/[expenseId]`, `/api/v1/expenses/categories`, `/api/v1/expenses/categories/[categoryId]`

### 5.11 GST & Compliance (`/dashboard/gst`)
Contains **13 dedicated routes** sharing `GstHubClient.jsx` (`_pageHelper.jsx`):
1. **Overview** (`/dashboard/gst`)
2. **GSTINs & Branches** (`/dashboard/gst/registrations`)
3. **HSN / SAC Master** (`/dashboard/gst/hsn-sac`)
4. **Tax Rates** (`/dashboard/gst/tax-rates`)
5. **Place of Supply** (`/dashboard/gst/place-of-supply`)
6. **Sales Register** (`/dashboard/gst/sales-register`, includes CSV export)
7. **Purchase Register** (`/dashboard/gst/purchase-register`)
8. **ITC Ledger** (`/dashboard/gst/itc`)
9. **GSTR-2B Match / Reconciliation** (`/dashboard/gst/reconciliation`)
10. **GSTR-1 / 3B Returns** (`/dashboard/gst/returns`)
11. **E-Invoice** (`/dashboard/gst/einvoice`)
12. **E-Way Bill** (`/dashboard/gst/eway-bill`)
13. **GST Reports** (`/dashboard/gst/reports`)
- **APIs**: `/api/v1/gst/reports`, `/api/v1/gst/hsn-rates`, `/api/v1/gst/itc`, `/api/v1/gst/compliance`, `/api/v1/businesses/gst-registrations`, `/api/v1/businesses/gst-registrations/[registrationId]`

### 5.12 Reports & Analytics (`/dashboard/reports`)
- Multi-tab analytics dashboard (`ReportsAnalyticsClient.jsx`) with CSV export (`format=csv`).
- **API**: `/api/v1/reports`

### 5.13 Business Management (`/dashboard/business`)
- Business profile form (name, business type, description, logo URL, email, phone via `PhoneInput`, address, city, state, postal code, country, timezone, currency, GST registration type, tax rate, operating hours)
- Multi-state **GST Registrations** CRUD modal (GSTIN regex validation, default flag, active toggle)
- Embedded **Store Payments** tab (`StorePaymentsTab.jsx`, dynamically loaded)
- **APIs**: `/api/v1/businesses/current`, `/api/v1/businesses/gst-registrations`, `/api/v1/businesses/gst-registrations/[registrationId]`

### 5.14 Branch Management (`/dashboard/branch`)
- **Sub-route**: Branch Detail (`/dashboard/branch/[branchId]` — `BranchDetailClient.jsx`)
- Grid/List toggle, search, active/inactive filter, plan quota display (`maxBranches`), create/edit modal with GSTIN mapping & geocoding (`/api/v1/branches/geocode`)
- **APIs**: `/api/v1/branches`, `/api/v1/branches/[branchId]`, `/api/v1/branches/geocode`

### 5.15 Employee Management (`/dashboard/employees`)
- Search, role filter, branch filter, status filter, plan quota display (`maxUsers`)
- Create/edit employee modal (client-side validation for name, email, phone via `PhoneInput`, password, role, branch, active status)
- **APIs**: `/api/v1/employees`, `/api/v1/employees/[membershipId]`

### 5.16 Subscription & Billing (`/dashboard/subscription`)
- Current plan overview, Monthly/Annual toggle, plan upgrade/change modal
- **Payment Integration**: Mock sandbox simulator (`MOCK_SANDBOX` in dev) OR Razorpay Checkout script (`https://checkout.razorpay.com/v1/checkout.js`) with server verification (`/api/v1/subscription/verify-payment`)
- **Invoice Viewer**: `SubscriptionInvoiceView.jsx` (`/api/v1/subscription/invoices/[paymentId]`)
- **APIs**: `/api/v1/subscription`, `/api/v1/subscription/verify-payment`, `/api/v1/subscription/invoices/[paymentId]`

### 5.17 Business Support (`/dashboard/support`)
- **Sub-route**: Ticket Detail (`/dashboard/support/[ticketId]` — `BusinessSupportTicketDetailClient.jsx`)
- Create support ticket form (category, priority, related module, subject, description, **file attachment upload**)
- Status filter tabs (`ALL`, `OPEN`, `IN_PROGRESS`, `WAITING_FOR_USER`, `RESOLVED`, `CLOSED`)
- Built-in static Help Center articles (`helpCenterData.js`)
- **APIs**: `/api/v1/support/tickets`, `/api/v1/support/tickets/[ticketId]`, `/api/v1/support/attachments`, `/api/v1/support/attachments/[businessId]/[fileName]`

### 5.18 Notifications & Messaging (`/dashboard/notifications`)
- **Sub-route**: Notification Detail (`/dashboard/notifications/[notificationId]` — `NotificationDetailClient.jsx`)
- **Tab: Notifications List** (`LIST`): Search, type filter (`LOW_STOCK`, `PURCHASE`, `SALE`, `EMPLOYEE`, `BUSINESS`), status filter, mark read/unread, mark all read
- **Tab: Preferences**: Per-user per-business channel toggles (`/api/v1/notifications/preferences`)
- **Embedded Tab: Store Notifications** (`StoreNotificationsTab.jsx` -> `/api/v1/shop/notifications`)
- **Embedded Tab: Messaging Engine** (`MessagingEngineTab.jsx` -> WhatsApp Business Cloud API & SMS dispatch, consent, templates, delivery logs & retry)
- **APIs**: `/api/v1/notifications`, `/api/v1/notifications/[notificationId]`, `/api/v1/notifications/preferences`, `/api/v1/notifications/messaging`, `/api/v1/notifications/messaging/consent`, `/api/v1/notifications/messaging/dispatch`, `/api/v1/notifications/messaging/templates`, `/api/v1/notifications/messaging/logs`, `/api/v1/notifications/messaging/logs/[dispatchId]/retry`

### 5.19 HR, Attendance & Payroll (`/dashboard/hr`)
- **Tab: Attendance & Shifts** (`ATTENDANCE`): Employee check-in/check-out, shift configuration
- **Tab: Leaves** (`LEAVES`): Leave requests (`CASUAL`, `SICK`, `EARNED`, `UNPAID`), manager approval
- **Tab: Payroll & Payslips** (`PAYROLL`): Salary structures, payroll generation, payslip download (`/api/v1/hr/payslip/[payrollId]`)
- **Tab: POS Cash Drawer** (`DRAWER`): Open/close cash drawer tracking & manager approval
- **Tab: Performance** (`PERFORMANCE`)
- **APIs**: `/api/v1/hr`, `/api/v1/hr/payslip/[payrollId]`

### 5.20 B2B Wholesale (`/dashboard/b2b`)
- **In-Store Pickup Only** notice (shipping disabled)
- **Tab: Dealers** (`DEALERS`): Link existing CRM customers as wholesale dealers, GSTIN, credit term days, discount %, approval status
- **Tab: MOQ & Pricing** (`PRICING`): Minimum order quantity & bulk discount rules
- **Tab: Quotations** (`QUOTATIONS`): Wholesale quotes with PDF download (`/api/v1/b2b/quotations/[quotationId]/pdf`)
- **Tab: Bulk Orders** (`ORDERS`)
- **APIs**: `/api/v1/b2b`, `/api/v1/b2b/quotations/[quotationId]/pdf`

### 5.21 Digital Khata (`/dashboard/khata`)
- **Tab: Accounts** (`ACCOUNTS`): Customer credit ledger list, search, filter, account detail drawer
- **Account Actions**: Enable/disable credit, credit limit, due days, record payment/advance, manual credit/debit adjustment, entry reversal with reason, statement export (`/api/v1/khata/accounts/[customerId]/statement`)
- **Settings**: Khata business rules
- **APIs**: `/api/v1/khata`, `/api/v1/khata/accounts/[customerId]`, `/api/v1/khata/accounts/[customerId]/statement`, `/api/v1/khata/transactions`

### 5.22 Store Pickup (`/dashboard/pickup`)
- **Tab: Queue** (`QUEUE`): Filter reservations (`PENDING`, `CONFIRMED`, `READY_FOR_VISIT`, `COMPLETED`, `CANCELLED`, `EXPIRED`), approve/ready/cancel, 6-digit OTP verification modal to complete pickup & payment
- **Tab: Settings**: Reservation duration, manual approval toggle, customer cancellation toggle, max active per customer, max qty, reminder lead hours, pickup instructions
- **APIs**: `/api/v1/pickup`, `/api/v1/pickup/actions`

### 5.23 Accounting & ERP (`/dashboard/accounting`)
- **Tab: Financial Reports** (`REPORTS`): Profit & Loss, Balance Sheet, Cash Flow, Tax Summary, Trial Balance
- **Tab: Journal Entries** (`JOURNALS`): Manual double-entry postings (draft/approve)
- **Tab: Chart of Accounts** (`COA`): 13 system accounts + custom accounts
- **Tab: Bank & Cash** (`BANK`): Bank/cash account balances & statement tracking
- **Tab: Periods** (`PERIODS`): Financial year period management (`FY-2026-27`)
- **Exports**: Tally XML (`tally_xml`), Zoho CSV (`zoho_csv`), JSON (`json`) via `/api/v1/accounting/export`
- **APIs**: `/api/v1/accounting`, `/api/v1/accounting/export`

### 5.24 AI Intelligence (`/dashboard/ai-insights`)
- Sales Intelligence, Inventory Intelligence, Forecasting, Purchase Recommendations
- Natural-language Q&A box with sample questions
- Gracefully switches between **Live AI** (Gemini / OpenAI-compatible) and **Data Engine Mode (No LLM Key)**
- **APIs**: `/api/v1/ai/intelligence`, `/api/v1/ai/chat`

### 5.25 AI Content Studio (`/dashboard/ai-content`)
- Multi-language draft generator (`PRODUCT`, `STOREFRONT_BANNER`, `CATEGORY_DESCRIPTION`, `PROMO_COPY`)
- Human-in-the-loop review (never auto-publishes drafts)
- Gracefully switches between **Live LLM** and **Structured Template Mode (No LLM Key)**
- **API**: `/api/v1/ai/content`

---

## 6. Feature Implementation Status & Architectural Findings

| Area / Feature | Status | Details & Evidence |
| :--- | :--- | :--- |
| **Core Retail Modules** (Dashboard, POS, CRM, Products, Inventory, Suppliers, Purchases, Expenses, Reports, Business, Branch, Employees) | **Implemented** | Dedicated PostgreSQL tables in `schema.gql`, full API routes, client components, detail sub-routes, and RBAC rules. |
| **GST & Compliance Suite** (13 sub-routes) | **Implemented** | Dedicated tables (`GstRegistration`, `BranchGstMapping`, `HsnSacMaster`, `GstRateMaster`, `GstItcEntry`, `GstNote`, `GstComplianceRecord`), CSV export, rate slabs. *Note: GSP live filing (E-Invoice / E-Way Bill / GSTR-1/3B submission) prepares compliance records in DB (`DRAFT` / payload staging) — verify live GSP adapter status during testing.* |
| **Online Shop Management** (17 tabs) | **Implemented** | Feature-flagged (`ONLINE_SHOP`), granular `store:*` permissions, file uploads for banners/logo/categories/products/design, custom domain DNS verification (`domain-provider.js`). |
| **Offers & Loyalty** | **Implemented** | Dedicated tables (`PromotionalOffer`, `LoyaltyConfig`, `LoyaltyTransaction`) + embedded Store Offers, Store Coupons, and Rewards Hub. |
| **Subscription & Billing** | **Implemented** | Razorpay Test/Live modes + Dev Mock Sandbox (`PAYMENT_MODE=MOCK`), immutable `BillingInvoice` records. Live mode strictly blocked outside `NODE_ENV=production` + `ALLOW_RAZORPAY_LIVE=true`. |
| **Business Support & Help Center** | **Implemented (Help Center Static)** | Tickets & messages use dedicated DB tables + file attachment storage. Help Center articles inside `BusinessSupportClient.jsx` come from static `helpCenterData.js` (not DB `KnowledgeBaseArticle`). |
| **Notifications & Messaging Engine** | **Implemented (External Creds Needed)** | In-app notifications use DB tables. WhatsApp Cloud API & SMS (`Twilio` / `MSG91` / `GENERIC_HTTP`) honestly return `CONFIG_REQUIRED` when credentials are omitted. |
| **HR, Khata, B2B, Pickup, Accounting** | **Implemented (Non-Dedicated Storage)** | Real server-side services gated by platform feature flags, but **NO dedicated PostgreSQL tables** exist in `schema.gql`. All 5 persist state in `PlatformConfig` (keyed JSON blobs) and `PlatformAuditLog` (metadata JSON). |
| **AI Intelligence & AI Content Studio** | **Implemented (Provider Fallback)** | Uses Gemini / OpenAI-compatible key if configured; otherwise falls back to deterministic Data Engine / Structured Template mode. |
| **POS QR/Camera Scanner** | **Partially Implemented (Browser-Dependent)** | `PosReservationVerifyModal.jsx` relies strictly on the native browser `BarcodeDetector` API + `getUserMedia`. No JS fallback library (`jsQR` / `html5-qrcode`) is installed, so camera QR scanning will not work in browsers without `BarcodeDetector` (e.g., Firefox / Safari / non-HTTPS non-localhost origins). Manual code + OTP fallback is provided. |

### 6.1 Architectural & Scalability Risks Flagged for QA
1. **Global `limit: 500` query in `src/lib/hr/service.js`**: `listAuditByType()` fetches up to 500 `PlatformAuditLog` rows **globally across all businesses** for a given `targetType` and filters by `businessId` in memory. High-volume tenants or multi-tenant environments risk silent record truncation.
2. **In-process concurrency locks**:
   - `globalThis.__vvKhataLocks` in `src/lib/khata/service.js` only serializes Khata mutations within a single Node.js process (not safe across multiple instances/serverless workers).
   - `globalThis.__vvGeocodeRuntime` cache in `src/lib/shop/geocode.js` is likewise per-process.
3. **Missing `APP_MODULES` entries**: 9 business modules (Suppliers, Notifications, HR, B2B, Khata, Pickup, Accounting, AI Insights, AI Content) cannot be toggled via `RoleModulePermission`.
4. **Sidebar grouping / i18n gaps**: 7 business modules (`hr`, `b2b`, `khata`, `pickup`, `accounting`, `ai-insights`, `ai-content`) are omitted from `NAV_GROUPS`, `HREF_LABEL_KEYS`, `ROUTE_HEADER_KEYS`, and `NAV_ICON_MAP` in `ProtectedShell.jsx`.
5. **Non-dedicated storage for 5 business suites**: Storing transactional ledgers (Khata entries, HR payroll, B2B quotations/orders, Pickup reservations, Accounting journals) inside `PlatformAuditLog` and `PlatformConfig` lacks relational foreign keys, SQL constraints, and efficient tenant-scoped indexing.
6. **Hardcoded GST/Accounting Notice**: Accounting reports rely on operational aggregates rather than full audited double-entry ledgers for every auto-transaction (UI displays a disclaimer banner).

---

## 7. Hardware, Uploads & External Service Dependencies

### 7.1 Camera & QR Scanning
- **POS Reservation Verification** (`src/components/pos/PosReservationVerifyModal.jsx`): Uses `navigator.mediaDevices.getUserMedia` + `window.BarcodeDetector` (expects `VV-PICKUP:<CODE>:<OTP>`). Manual entry fallback available.
- **QR Code Generation**: Uses `qrcode` package (`src/components/shop/PickupQrCode.jsx`, `QRCode.toDataURL`).

### 7.2 File Uploads (`<input type="file">`)
- **Online Shop Management**:
  - `ShopManagementClient.jsx` (Logo & Banner)
  - `StoreBannersTab.jsx` (`/api/v1/shop/banners/upload`)
  - `StoreCategoriesTab.jsx` (Category image)
  - `StoreDesignTab.jsx` (Theme/design media)
  - `StoreProductsTab.jsx` (Product images)
- **Business Support**:
  - `BusinessSupportClient.jsx` (New ticket attachment -> `/api/v1/support/attachments`)
  - `BusinessSupportTicketDetailClient.jsx` (Reply attachment -> `/api/v1/support/attachments`)

### 7.3 External Services & Integrations
- **Firebase Auth & Data Connect** (PostgreSQL GraphQL backend / local emulators)
- **Razorpay** (`checkout.js` + server verification + webhook `/api/v1/webhooks/razorpay`) or **Dev Mock Simulator**
- **Mailtrap Sandbox** (transactional emails: verification, password reset, subscription reminders)
- **Meta WhatsApp Business Cloud API** (`graph.facebook.com/v21.0/...` + webhook `/api/v1/webhooks/whatsapp`)
- **SMS Providers** (Twilio / MSG91 / Generic HTTPS)
- **AI Providers** (Google Gemini `@google/genai` or OpenAI-compatible HTTP endpoint)
- **OpenStreetMap / Nominatim** (reverse geocoding in `src/lib/shop/geocode.js`, throttled 1100ms, 24h in-memory cache)
- **Leaflet** (branch map display in `BranchMap.jsx`)
- **DNS TXT / CNAME & HTTPS SNI check** (custom domain verification in `src/lib/shop/domain-provider.js`)

---

## 8. Database Schema Inventory (Business-Relevant Tables)

Defined in `dataconnect/schema/schema.gql` and `dataconnect/schema/storefront.gql`:

- **Organization & Identity**: `Business`, `UserProfile`, `Branch`, `Role`, `BusinessMembership`, `UserRole`, `UserSessionRecord`
- **CRM & Loyalty**: `Customer`, `PromotionalOffer`, `LoyaltyConfig`, `LoyaltyTransaction`
- **Catalog & Inventory**: `ProductCategory`, `Product`, `Supplier`, `InventoryItem`, `StockMovement`, `InventoryReservation`, `StockTransfer`
- **Procurement**: `PurchaseOrder`, `PurchaseItem`, `PurchaseReceipt`, `SupplierPayment`
- **Sales & POS**: `SaleOrder`, `SaleItem`, `SalePayment`, `SaleReturn`
- **Expenses**: `ExpenseCategory`, `Expense`, `ExpenseHistory`
- **GST & Compliance**: `GstRegistration`, `BranchGstMapping`, `HsnSacMaster`, `GstRateMaster`, `GstItcEntry`, `GstNote`, `GstComplianceRecord`
- **Online Shop (Business Admin Side)**: `OnlineShop`, `ProductReview`, `CustomerWishlist`, `StoreDomain`
- **Subscription & Support**: `BusinessSubscription`, `SubscriptionPayment`, `SubscriptionPlan`, `SubscriptionRefund`, `BillingInvoice`, `SupportTicket`, `SupportTicketMessage`
- **Notifications & Announcements**: `Notification`, `NotificationPreference`, `PlatformAnnouncement`, `AnnouncementDismissal`
- **AI**: `AiConversation`, `AiMessage`
- **Shared Storage Used by Feature Suites (HR, Khata, B2B, Pickup, Accounting)**: `PlatformConfig`, `PlatformAuditLog`

---

## 9. Testing Preparation Notes

1. **Test Environment Setup**:
   - Confirm Firebase Auth Emulator (`127.0.0.1:9099`) and Data Connect Emulator (`127.0.0.1:9399`) are running if testing locally.
   - Verify app is reachable at `http://localhost:8080` (`npm run dev`).
   - Confirm `PAYMENT_MODE=MOCK` (and `ENABLE_MOCK_PAYMENTS=true` if testing subscription mock checkout) in `.env.local`.
2. **Test Accounts Required (Across Roles)**:
   - `BUSINESS_OWNER` (multi-branch business preferred, to test `ALL` vs single-branch scoping)
   - `BUSINESS_ADMIN` (verify absence of `business:write` & `subscription:manage`)
   - `BRANCH_MANAGER` (verify branch isolation, expense non-approval, store orders-only tab)
   - `CASHIER` (verify denied access to `/dashboard/shop`, `/dashboard/suppliers`, `/dashboard/purchases`, `/dashboard/expenses`, `/dashboard/reports`, `/dashboard/gst`, `/dashboard/accounting`, `/dashboard/business`, `/dashboard/subscription`, `/dashboard/b2b`)
   - `SALES_STAFF` / `EMPLOYEE` (verify POS sell access, read-only inventory/products, self-service HR)
3. **Feature Flags to Verify**:
   - `ONLINE_SHOP`
   - `HR_PAYROLL_SUITE`
   - `B2B_WHOLESALE_PORTAL`
   - `KHATA_LEDGER`
   - `STORE_PICKUP_RESERVATION`
   - `ADVANCED_ACCOUNTING_ERP`
4. **Special Test Conditions**:
   - **Camera / QR**: Test `PosReservationVerifyModal` in Chromium (supports `BarcodeDetector`) AND verify graceful fallback message + manual OTP entry in browsers without `BarcodeDetector`.
   - **File Uploads**: Prepare small valid PNG/JPG/PDF test files for Online Shop media uploads and Support ticket attachments; also test oversized/invalid MIME rejection.
   - **External Services without Keys**: Confirm Messaging Engine returns `CONFIG_REQUIRED` (never fake-sent), AI modules show Data Engine / Template Mode cleanly, and Payment webhooks reject invalid signatures.
   - **Branch Isolation & Cross-Tenant Checks**: Verify users switching branches see scoped data and cannot access another business's entity IDs via direct URL/API manipulation.
   - **Existing Unit Tests**: Note unit test files already present (`session-isolation.test.mjs`, `business-theme.test.mjs`, `dashboard-assets.test.mjs`, `order-snapshot.test.mjs`, `presentation.test.mjs`, `payments.test.mjs`, `address-book.test.mjs`, `banners.test.mjs`, `compare.test.mjs`, `filters.test.mjs`, `geocode.test.mjs`, `location.test.mjs`, `specs.test.mjs`, `normalize.test.mjs`).

---

## 10. Subsequent QA Task Log

*(To be updated in place by future QA tasks. Do not overwrite prior sections.)*

- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)


---

## 11. TASK 2 — UI/UX, Functional & Form Validation Testing

### 11.1 Execution Context & Environment Status
- **Testing Date**: 2026-12-23
- **Application Code Modified**: **No** (strictly read-only QA execution)
- **Live Server & Emulator Check**:
  - Port `8080` (Next.js app): **NOT LISTENING**
  - Port `9099` (Firebase Auth Emulator): **NOT LISTENING**
  - Port `9399` (Data Connect Emulator): **NOT LISTENING**
- **Impact**:
  - **Unit tests, ESLint, static UI/UX, accessibility, component wiring, and backend validation rule verification** were executed directly and recorded as `PASS` / `FAIL`.
  - **Live browser rendering, visual layout/screenshots, interactive DOM clicks, and end-to-end DB persistence** require the app + emulators to be running and are recorded honestly as `BLOCKED` (with clear unblock condition: start Firebase emulators on `9099`/`9399` and `npm run dev` on `8080`).

### 11.2 Automated Check Summary
1. **Node Unit Tests (`src/lib/**/*.test.mjs`)**: **13 / 14 Suites PASSED, 1 FAILED**
   - **PASS**: `session-isolation.test.mjs` (2/2), `business-theme.test.mjs` (4/4), `dashboard-assets.test.mjs` (1/1), `order-snapshot.test.mjs` (2/2), `presentation.test.mjs` (1/1), `address-book.test.mjs` (5/5), `banners.test.mjs` (5/5), `compare.test.mjs` (4/4), `filters.test.mjs` (5/5), `geocode.test.mjs` (3/3), `location.test.mjs` (13/13), `specs.test.mjs` (3/3), `normalize.test.mjs` (3/3). Total passing: **51 assertions**.
   - **FAIL**: `src/lib/payments/payments.test.mjs` — `ERR_MODULE_NOT_FOUND: Cannot find package '@/lib' imported from D:\vaniga valagam\src\lib\messaging\crypto.js`.
2. **ESLint (`npx next lint --dir src/components --dir src/app/dashboard`)**: **0 Errors**, Warnings only:
   - `@next/next/no-img-element` warnings across `PosGstInvoiceView.jsx`, `PosTerminalClient.jsx`, `ProductManagementClient.jsx`, `StoreCategoriesTab.jsx`, `StoreDesignTab.jsx`, `StoreProductsTab.jsx`, `SubscriptionInvoiceView.jsx`, `WorkspaceSwitcherMenu.jsx`.
   - `react-hooks/exhaustive-deps` warnings in `ProtectedShell.jsx:789`, `StorefrontDashboardTab.jsx:163`, `StoreOrderDetail.jsx:17`, and ref cleanup warnings in `FlashNotificationProvider.jsx:732-737`.
3. **Static Accessibility Scan (`<img alt>` & `aria-label`)**:
   - **0 `<img>` tags missing `alt`** across scanned business components.
   - **17+ business components/tabs have `0` `aria-label` attributes** (see defect `BUG-T2-003`).

---

### 11.3 Detailed Test Results Matrix

#### A. Global Shell & Navigation

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-UI-001` | Global Shell | Sidebar Navigation (`ProtectedShell.jsx`) | UI/UX | Verify all active business modules are grouped, translated (i18n), and assigned unique icons. | Every module in `NAVIGATION_ITEMS` appears in `NAV_GROUPS` with i18n keys and a dedicated icon. | 7 modules (`/dashboard/hr`, `/dashboard/b2b`, `/dashboard/khata`, `/dashboard/pickup`, `/dashboard/accounting`, `/dashboard/ai-insights`, `/dashboard/ai-content`) are omitted from `NAV_GROUPS`, `HREF_LABEL_KEYS`, `ROUTE_HEADER_KEYS`, and `NAV_ICON_MAP`. | **FAIL** | Medium | `src/components/auth/ProtectedShell.jsx` | `BUG-T2-001`: Catch-all `"Workspace"` group renders 7 modules with hardcoded English labels and fallback `LayoutDashboard` icon. |
| `T2-UI-002` | Global Shell | Sidebar Active State (`ProtectedShell.jsx`) | UI/UX | Verify React hooks dependency hygiene for active-route memoization. | No ESLint hook dependency warnings. | `useMemo` at line 789 misses `isRouteActive` dependency. | **FAIL** | Low | `next lint` output (`ProtectedShell.jsx:789`) | `BUG-T2-002`: ESLint `react-hooks/exhaustive-deps` warning on `activeGroupTitle` memo. |
| `T2-UI-003` | Global Shell | Notification Bell & Command Palette | UI/UX | Verify live keyboard (`Ctrl+K`) palette toggle, bell popover, branch switcher, and responsive drawer. | Smooth modal/popover open-close, focus trap, and live data fetch. | App server (`localhost:8080`) and emulators are not running. | **BLOCKED** | Medium | Port check: `8080/9099/9399 NOT LISTENING` | No live runtime available for interactive UI/screenshot verification. |
| `T2-UI-004` | Global Shell | `FlashNotificationProvider.jsx` | UI/UX | Verify timer/ref cleanup hygiene on unmount. | No stale ref warnings in effect cleanups. | 3 `react-hooks/exhaustive-deps` ref warnings on lines 732, 736, 737. | **FAIL** | Low | `next lint` output | `BUG-T2-004`: Cleanup reads `.current` directly instead of capturing ref values inside the effect. |

#### B. Business Dashboard & Staff Workspace

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-FN-001` | Business Dashboard | Main Dashboard (`/dashboard`) & Presentation Helpers | Functional | Verify dashboard presentation logic and asset resolution unit tests. | All unit tests pass. | `presentation.test.mjs` (1/1) and `dashboard-assets.test.mjs` (1/1) passed. | **PASS** | Info | `node --test` output | — |
| `T2-UI-005` | Business Dashboard & Workspace | `MainDashboardClient.jsx` | UI/UX | Verify live KPI cards, charts, loading skeletons, and announcement banners at desktop/mobile viewports. | Proper alignment, typography, and empty states. | Live server/emulators not running. | **BLOCKED** | Medium | Port check: `8080/9099/9399 NOT LISTENING` | Needs live runtime for visual & responsive verification. |

#### C. POS & Sales (`/dashboard/pos`)

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-VL-001` | POS & Sales | POS Terminal (`src/lib/pos/service.js`) | Validation | Reject negative order discount, item discount, `amountPaid`, and `redeemPoints`. | Return validation error (`valid: false`). | `validateSaleCreatePayload` explicitly validates non-negative values for all 4 fields (lines 804, 828, 844, 873). | **PASS** | Info | `src/lib/pos/service.js:748-873` | — |
| `T2-VL-002` | POS & Sales | POS Terminal (`src/lib/pos/service.js`) | Validation | Reject duplicate promo offer codes in a single sale. | Return `DUPLICATE_OFFER` (`422`). | Explicitly rejected at lines 864 and 1077 (`DUPLICATE_OFFER`). | **PASS** | Info | `src/lib/pos/service.js:864,1077` | — |
| `T2-FN-002` | POS & Sales | Reservation Verification Modal (`PosReservationVerifyModal.jsx`) | Functional | Verify QR camera scanning compatibility across browsers. | Scan QR codes reliably or provide clear fallback. | Uses native `window.BarcodeDetector` + `getUserMedia` only; no JS fallback (`jsQR`/`html5-qrcode`). Manual code + 6-digit OTP fallback is implemented. | **FAIL** | Medium | `src/components/pos/PosReservationVerifyModal.jsx:79-82,168-169` | `BUG-T2-005`: Camera QR scanning fails/unavailable on browsers without native `BarcodeDetector` (e.g., Firefox/Safari). |
| `T2-UI-006` | POS & Sales | POS Terminal & GST Invoice View | UI/UX | Verify product image rendering optimization. | Use optimized `next/image` or documented loader. | Raw `<img>` elements flagged by ESLint (`@next/next/no-img-element`) in `PosTerminalClient.jsx:865` and `PosGstInvoiceView.jsx:77`. | **FAIL** | Low | `next lint` output | `BUG-T2-006`: Unoptimized `<img>` usage may impact LCP/bandwidth. |
| `T2-FN-003` | POS & Sales | Cart Checkout, Hold/Return, Khata Balance | Functional | Complete live sale, verify stock deduction, receipt generation, and partial return. | End-to-end DB persistence and invoice display. | Live server/emulators not running. | **BLOCKED** | High | Port check: `8080/9099/9399 NOT LISTENING` | Needs live runtime + seeded business data. |

#### D. Customer CRM (`/dashboard/customers`)

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-VL-003` | Customer CRM | Customer Create / Update (`src/lib/crm/service.js`) | Validation | Prevent duplicate phone/email and negative loyalty points. | Duplicate check query + non-negative integer check. | `Q_FIND_DUPLICATE_CUSTOMER` and non-negative integer loyalty points validation verified (lines 68, 290). | **PASS** | Info | `src/lib/crm/service.js:68-290` | — |
| `T2-UI-007` | Customer CRM | Customer List (`CustomerManagementClient.jsx`) | UI/UX | Verify pagination, loading skeletons, empty states, and `aria-label` presence. | Pagination controls, loading & empty states, accessible labels. | Pagination (lines 401-418), 6 loading refs, 3 empty-state refs, 4 `aria-label`s present. | **PASS** | Info | Static scan of `CustomerManagementClient.jsx` | — |
| `T2-UI-008` | Customer CRM | Customer Detail (`/dashboard/customers/[customerId]`) | UI/UX | Verify accessible `aria-label`s on detail forms and action buttons. | Controls have accessible labels. | `CustomerDetailClient.jsx` has 2 forms and `0` `aria-label` attributes. | **FAIL** | Low | Static a11y scan | `BUG-T2-003`: Missing `aria-label` attributes on detail view controls. |
| `T2-FN-004` | Customer CRM | Order Snapshot Logic | Functional | Verify order snapshot unit tests. | All tests pass. | `order-snapshot.test.mjs` (2/2) passed. | **PASS** | Info | `node --test` output | — |

#### E. Product, Inventory, Suppliers & Purchases

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-VL-004` | Product Management | Product Create / Update (`src/lib/product/service.js`) | Validation | Prevent duplicate SKU/barcode and negative cost/selling prices. | Reject duplicates and negative prices. | `Q_FIND_DUPLICATE_PRODUCT` (line 152) and non-negative cost/selling price checks (lines 438-450) verified. | **PASS** | Info | `src/lib/product/service.js` | — |
| `T2-UI-009` | Product Management | Product List (`ProductManagementClient.jsx`) | UI/UX | Verify pagination, loading/empty states, `aria-label`s, and image tags. | Accessible list with optimized images. | Pagination, 6 loading, 4 empty, 8 `aria-label`s present; ESLint flags raw `<img>` at line 473. | **FAIL** | Low | `next lint` (`ProductManagementClient.jsx:473`) | `BUG-T2-006`: Raw `<img>` element used for product thumbnail. |
| `T2-UI-010` | Product Management | Product Detail (`ProductDetailClient.jsx`) | UI/UX | Verify `aria-label` attributes on detail form/actions. | Accessible labels present. | `0` `aria-label` attributes found in `ProductDetailClient.jsx`. | **FAIL** | Low | Static a11y scan | `BUG-T2-003`: Missing `aria-label`s. |
| `T2-UI-011` | Inventory Management | Overview, Transfers, History (`InventoryManagementClient.jsx`) | UI/UX | Verify tabs, pagination, loading/empty states, and `aria-label`s. | All tabs wired with pagination and accessible labels. | 3 tabs (`overview`, `transfers`, `history`), pagination (lines 729-745), 7 loading, 1 empty, 5 `aria-label`s verified. | **PASS** | Info | Static scan of `InventoryManagementClient.jsx` | — |
| `T2-UI-012` | Supplier Management | Supplier Detail (`SupplierDetailClient.jsx`) | UI/UX | Verify `aria-label` attributes on detail form/actions. | Accessible labels present. | `SupplierManagementClient.jsx` has 3 `aria-label`s; `SupplierDetailClient.jsx` has `0`. | **FAIL** | Low | Static a11y scan | `BUG-T2-003`: Missing `aria-label`s on Supplier Detail. |
| `T2-FN-005` | Purchase Management | PO Draft, Receive Stock, Payments | Functional | Create PO, receive partial/full stock idempotently, record supplier payment. | Stock increments once per idempotency key; supplier balance updates. | Live server/emulators not running. | **BLOCKED** | High | Port check: `8080/9099/9399 NOT LISTENING` | Needs live runtime. |

#### F. Business, Branch & Employee Management

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-VL-005` | Employee Management | Employee Create / Edit (`EmployeeManagementClient.jsx` & `PhoneInput.jsx`) | Validation | Client-side validation blocks submission on invalid phone number. | Form submit prevented with inline error before network request. | `EmployeeManagementClient.jsx` `validateField("phone")` returns `null`; `PhoneInput.jsx` displays `border-danger` visually, so invalid phone submission falls back to backend API rejection. | **FAIL** | Medium | `src/components/employee/EmployeeManagementClient.jsx:50-53`, `src/components/common/PhoneInput.jsx:96-98` | `BUG-T2-007`: Client-side submit guard does not validate phone number before POST/PATCH; relies on backend (`422`). |
| `T2-VL-006` | Employee Management | Employee Create / Edit (`src/lib/employee/service.js`) | Validation | Backend rejects duplicate email/phone (`409`) and invalid branch scope (`422`). | HTTP `409` on duplicate, `422` on invalid fields/branch. | Verified at lines 671, 696 (`409`) and 703 (`422`). | **PASS** | Info | `src/lib/employee/service.js:650-703` | — |
| `T2-UI-013` | Branch Management | Branch Detail (`BranchDetailClient.jsx`) | UI/UX | Verify `aria-label` attributes on detail form/actions. | Accessible labels present. | `BranchManagementClient.jsx` has 4 `aria-label`s; `BranchDetailClient.jsx` has `0`. | **FAIL** | Low | Static a11y scan | `BUG-T2-003`: Missing `aria-label`s on Branch Detail. |
| `T2-FN-006` | Branch Management | Geocoding (`src/lib/shop/geocode.js`) & Location (`location.js`) | Functional | Verify coordinate validation, caching, and distance unit tests. | All unit tests pass. | `geocode.test.mjs` (3/3) and `location.test.mjs` (13/13) passed. | **PASS** | Info | `node --test` output | — |
| `T2-VL-007` | Business Management | GSTIN Validation (`BusinessManagementClient.jsx`) | Validation | Enforce 15-char Indian GSTIN regex format client-side. | Invalid GSTIN rejected before save. | `GSTIN_REGEX` enforced cleanly via `isValidGstin()` (client-safe copy avoids Node module bundling). | **PASS** | Info | `src/components/business/BusinessManagementClient.jsx:23-33` | — |

#### G. Online Shop Management (`/dashboard/shop`)

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-VL-008` | Online Shop Management | Banners Upload (`src/app/api/v1/shop/banners/upload/route.js`) | Validation | Restrict uploaded files by MIME type, magic-byte file signature, and max byte size. | Reject empty, oversized, wrong MIME, or spoofed-extension files. | Checks `file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES`, `IMAGE_MIME_TO_EXT` (PNG/JPG/WEBP/GIF), and `verifyFileSignature(buffer, ext)`. | **PASS** | Info | `src/app/api/v1/shop/banners/upload/route.js:47-72` | — |
| `T2-UI-014` | Online Shop Management | Dashboard & Order Detail Tabs | UI/UX | Verify React hook dependency cleanliness. | Zero hook warnings. | ESLint warns on `StorefrontDashboardTab.jsx:163` (`summary` memo instability) and `StoreOrderDetail.jsx:17` (missing `load` dep). | **FAIL** | Low | `next lint` output | `BUG-T2-008`: `react-hooks/exhaustive-deps` warnings may cause stale reads or unnecessary recomputations. |
| `T2-UI-015` | Online Shop Management | Offers, Coupons, Enquiries, Notifications, SEO Tabs | UI/UX | Verify `aria-label` accessibility on form controls across embedded tabs. | Form inputs/buttons have accessible names. | `StoreOffersTab`, `StoreCouponsTab`, `StoreEnquiriesTab`, `StoreNotificationsTab`, and `StoreSeoTab` all have `0` `aria-label` attributes. | **FAIL** | Low | Static a11y scan | `BUG-T2-003`: Missing `aria-label` attributes. |
| `T2-FN-007` | Online Shop Management | Banners & Product Specs Helpers | Functional | Verify banner and product specification unit tests. | All unit tests pass. | `banners.test.mjs` (5/5) and `specs.test.mjs` (3/3) passed. | **PASS** | Info | `node --test` output | — |

#### H. Subscription & Billing (`/dashboard/subscription`)

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-FN-008` | Subscription & Billing | Payments Core (`src/lib/payments/payments.test.mjs`) | Functional | Execute automated payment provider/mode unit test suite via Node.js test runner. | All payment tests pass. | Fails with `ERR_MODULE_NOT_FOUND: Cannot find package '@/lib' imported from src/lib/messaging/crypto.js`. | **FAIL** | Medium | `node --test src/lib/payments/payments.test.mjs` | `BUG-T2-009`: Non-relative `@/lib` alias import in `src/lib/messaging/crypto.js` breaks standalone Node test execution for payments. |
| `T2-UI-016` | Subscription & Billing | Invoice View (`SubscriptionInvoiceView.jsx`) | UI/UX | Verify invoice logo rendering optimization. | Optimized image component used. | ESLint warns on raw `<img>` at line 118. | **FAIL** | Low | `next lint` output | `BUG-T2-006`: Unoptimized `<img>` element. |

#### I. Business Support (`/dashboard/support`)

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-VL-009` | Business Support | Ticket Attachments (`src/app/api/v1/support/attachments/route.js`) | Validation | Enforce size limits and MIME/extension validation on uploaded support files. | Reject empty, oversized, or disallowed files. | Enforces `file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES` and validates MIME/ext before storing. | **PASS** | Info | `src/app/api/v1/support/attachments/route.js:33-56` | — |
| `T2-FN-009` | Business Support | Ticket Creation & Replies | Functional | Create ticket with attachment, reply, and filter by status tab. | Ticket persists and attachment downloads cleanly. | Live server/emulators not running. | **BLOCKED** | Medium | Port check: `8080/9099/9399 NOT LISTENING` | Needs live runtime. |

#### J. Expenses, GST, Reports & Newer Business Suites (HR, B2B, Khata, Pickup, Accounting, AI)

| Test Case ID | Business Module | Exact Sub-Module | Category | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence / Screenshots | Bug Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T2-UI-017` | HR, B2B, Khata, Pickup, Accounting, AI Insights, AI Content | Main Dashboards & Messaging/Rewards Tabs | UI/UX | Verify `aria-label` accessibility on forms, inputs, and icon buttons. | Controls provide accessible labels. | All 7 modules + `MessagingEngineTab.jsx` and `RewardsHubTab.jsx` have `0` `aria-label` attributes despite containing 1–5 `<form>` elements each. | **FAIL** | Low | Static a11y scan | `BUG-T2-003`: Widespread missing `aria-label` attributes in newer suites. |
| `T2-FN-010` | HR, Attendance & Payroll | Attendance / Leave / Payroll / Cash Drawer (`src/lib/hr/service.js`) | Functional | Ensure multi-tenant record retrieval does not silently truncate data. | Query filtered by `businessId` in DB before applying limit. | `listAuditByType()` queries `limit: 500` globally across all tenants and filters `businessId` in memory. | **FAIL** | High | `src/lib/hr/service.js:68-88` | `BUG-T2-010`: Silent data truncation risk for HR logs/leaves/payroll/drawers when total platform records exceed 500. |
| `T2-FN-011` | GST & Compliance | 13 GST Sub-Routes (`GstHubClient.jsx`) | Functional | Export Sales Register CSV, manage HSN/SAC & rate slabs, prepare GSTR-1/3B drafts. | Accurate GST calculation, CSV download, and status tracking. | Live server/emulators not running (static review confirms CSV export + 13 sub-routes wired; loading states present, 0 empty-state text refs found in `GstHubClient.jsx`). | **BLOCKED** | Medium | Port check + static scan | Needs live runtime for end-to-end GST register & export test. |
| `T2-FN-012` | Reports & Analytics | Reports Dashboard (`ReportsAnalyticsClient.jsx`) | Functional | Verify CSV export button and tab switching with live branch filtering. | Accurate filtered totals and CSV download. | Static wiring verified (`handleExportCsv` at line 171, tabs at line 409). Live execution blocked without running server. | **BLOCKED** | Medium | Port check | Needs live runtime. |
| `T2-FN-013` | Notifications & Messaging | Messaging Engine (`MessagingEngineTab.jsx`) | Functional | Verify honest `CONFIG_REQUIRED` status when WhatsApp/SMS keys are absent. | Returns `CONFIG_REQUIRED` (never fake-sent). | Verified in `whatsapp.js:46` and `sms.js:33`. | **PASS** | Info | `src/lib/messaging/providers/whatsapp.js`, `sms.js` | — |
| `T2-FN-014` | Normalization Utilities | `normalize.test.mjs` & `business-theme.test.mjs` | Functional | Verify data normalization and theme config unit tests. | All tests pass. | `normalize.test.mjs` (3/3), `business-theme.test.mjs` (4/4), `compare.test.mjs` (4/4), `filters.test.mjs` (5/5) passed. | **PASS** | Info | `node --test` output | — |

---

### 11.4 Task 2 Bug Register Summary

| Bug ID | Severity | Module(s) | Summary |
| :--- | :--- | :--- | :--- |
| `BUG-T2-010` | **High** | HR, Attendance & Payroll | `listAuditByType()` fetches `limit: 500` `PlatformAuditLog` rows globally before filtering by `businessId` in memory — silent truncation risk across tenants. |
| `BUG-T2-001` | **Medium** | Global Shell (`ProtectedShell.jsx`) | 7 business modules (`hr`, `b2b`, `khata`, `pickup`, `accounting`, `ai-insights`, `ai-content`) missing from `NAV_GROUPS`, `HREF_LABEL_KEYS`, `ROUTE_HEADER_KEYS`, and `NAV_ICON_MAP`. |
| `BUG-T2-005` | **Medium** | POS & Sales (`PosReservationVerifyModal.jsx`) | Camera QR scanning relies exclusively on native `BarcodeDetector` API with no JS QR fallback library. |
| `BUG-T2-007` | **Medium** | Employee Management (`EmployeeManagementClient.jsx`) | Client-side form validator skips `phone` (`return null`), relying purely on backend `422` rejection. |
| `BUG-T2-009` | **Medium** | Payments (`payments.test.mjs`) | Unit test fails under Node due to `@/lib` alias import inside `src/lib/messaging/crypto.js`. |
| `BUG-T2-002` | **Low** | Global Shell (`ProtectedShell.jsx`) | Missing `isRouteActive` dependency in `useMemo`. |
| `BUG-T2-003` | **Low** | HR, B2B, Khata, Pickup, Accounting, AI, Detail views, Store/Messaging/Rewards tabs | Missing `aria-label` attributes on form controls/buttons across 17+ business components. |
| `BUG-T2-004` | **Low** | Flash Notifications (`FlashNotificationProvider.jsx`) | Stale ref `.current` warnings in effect cleanups. |
| `BUG-T2-006` | **Low** | POS, Products, Shop tabs, Invoice, WorkspaceSwitcher | Unoptimized raw `<img>` elements flagged by `@next/next/no-img-element`. |
| `BUG-T2-008` | **Low** | Online Shop (`StorefrontDashboardTab.jsx`, `StoreOrderDetail.jsx`) | ESLint `react-hooks/exhaustive-deps` warnings. |

### 11.5 Task 2 Status Counts
- **PASS**: 12
- **FAIL**: 12
- **BLOCKED**: 6 (live browser/UI/E2E tests requiring emulators on `9099`/`9399` and Next.js server on `8080`)
- **NOT TESTED**: 0 (remaining interactive sub-tab flows covered by live-runtime unblock note)

### 11.6 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (static/unit/lint/a11y/validation executed; live browser E2E marked `BLOCKED` pending running server + emulators) (2026-12-23)


---

## 12. TASK 2B – MICROSOFT EDGE BROWSER DEBUGGING

### 12.1 Environment & Browser Setup
- **Debugging Date**: 2026-12-23
- **Browser**: Microsoft Edge `Edg/159.0.4402.78` (DevTools Protocol `1.3`, launched headlessly with isolated temp profile on `--remote-debugging-port=9222`)
- **Next.js Dev Server**: Started on `http://localhost:8080` (`npm run dev`). Verified `GET /login` → HTTP `200` (`36,135` bytes).
- **Emulators**: `.env.local` has `NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false` (local emulators on `9099`/`9399` not required and not started).
- **Strict Rules Observed**: **No** application source code modified, **no** bugs fixed, **no** database records mutated.

### 12.2 Edge DevTools Telemetry Summary (`/login`, `/forgot-password`, `/register`)
- **Console Errors**: **1** — `Failed to load resource: the server responded with a status of 404 (Not Found)` for `http://localhost:8080/favicon.ico` (`BUG-T2B-001`).
- **JavaScript Runtime Exceptions**: **0**
- **React Rendering / Hydration Errors**: **0**
- **Network Request Failures (`loadingFailed`)**: **0**
- **HTTP ≥ 400 Responses**: **1** — `GET http://localhost:8080/favicon.ico` (`404 Not Found`).
- **Broken Images**: **0** (`totalImgs: 0` on `/login`, inline SVG logo used).
- **Unlabeled Form Inputs**: **0** on `/login`, `/forgot-password`, `/register` (all inputs have explicit labels).
- **Empty Login Form Submit Check**: Clicking submit with empty required fields triggers native HTML5 validation (`invalidCount: 3`, no unintended navigation or JS error).
- **Infinite Spinners**: **0** (`spinnersVisible: 0`).
- **Visual Copy Finding (`BUG-T2B-002`)**: On `/login` desktop (`1366×768`), the left-panel badge reads `Vaniga Valagam · 2027` while the footer copyright reads `© 2026`.

### 12.3 Protected Route Redirect & API Auth Guard Verification
All **26** in-scope Business Dashboard routes and **23** API endpoints were probed with read-only `GET` requests (`redirect: "manual"`):
- **Routes (`/dashboard` + 25 sub-modules)**: **26 / 26 returned HTTP `307`** redirecting cleanly to `/login?reason=unauthenticated&next=<route>`.
- **APIs**:
  - `GET /api/v1/health` → **HTTP `200 OK`**
  - **22 / 22 protected business APIs** (`/dashboard`, `/employees`, `/hr`, `/khata`, `/b2b`, `/pickup`, `/accounting`, `/shop`, `/gst/reports`, `/sales`, `/products`, `/inventory`, `/customers`, `/suppliers`, `/purchases`, `/expenses`, `/reports`, `/notifications`, `/support/tickets`, `/subscription`, `/ai/intelligence`, `/ai/content`) → **HTTP `401 UNAUTHORIZED`**.
- **Authenticated Post-Login Screens**: **BLOCKED** — no Business Owner / Staff login credentials were provided in this read-only debugging run, so post-login interactive DOM flows inside `/dashboard/*` could not be opened in Edge without credentials or bypassing auth.

### 12.4 Responsive Debugging (Simulated Edge DevTools Device Emulation)
> **Disclaimer**: All measurements below use **Edge DevTools simulated viewport emulation**, not physical mobile/tablet hardware.

| Viewport | Emulation Mode | `scrollWidth` | `innerWidth` | Horizontal Overflow | `scrollHeight` | Screenshot Captured | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :---: |
| `320 × 568` | Mobile emulated | `320` | `320` | **0 px** | `857` | `login_320x568.png` | **PASS** |
| `360 × 800` | Mobile emulated | `360` | `360` | **0 px** | `800` | — | **PASS** |
| `390 × 844` | Mobile emulated | `390` | `390` | **0 px** | `844` | — | **PASS** |
| `430 × 932` | Mobile emulated | `430` | `430` | **0 px** | `932` | — | **PASS** |
| `768 × 1024` | Mobile emulated | `768` | `768` | **0 px** | `1024` | `login_768x1024.png` | **PASS** |
| `1024 × 768` | Desktop | `1024` | `1024` | **0 px** | `768` | — | **PASS** |
| `1366 × 768` | Desktop | `1366` | `1366` | **0 px** | `768` | `login_1366x768.png` | **PASS** |
| `1920 × 1080` | Desktop | `1920` | `1920` | **0 px** | `1080` | — | **PASS** |

- `/forgot-password` and `/register` also rendered with **0 px horizontal overflow** and **0 unlabeled inputs**.
- Note: Bottom-left floating `N` badge visible in screenshots is the Next.js development-mode indicator (not rendered in production builds).

### 12.5 Task 2 Bug Reproduction Status

| Bug ID | Module / Sub-Module | Browser / Tool | Route / File | Steps to Reproduce | Expected Behavior | Actual Behavior | Reproduction Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BUG-T2-003` | HR, B2B, Khata, Pickup, Accounting, AI, Detail views, Store/Messaging/Rewards tabs | Edge + Static Scan | Multiple `/dashboard/*` components | Open component source / authenticated pages and check `aria-label` on inputs & icon buttons. | Accessible names (`aria-label` or explicit `<label>`) on all form controls/buttons. | Confirmed in source across 17+ components (`0` `aria-label`s). Live authenticated Edge DOM check **BLOCKED** (no login credentials). | **CONFIRMED IN SOURCE / LIVE DOM BLOCKED** |
| `BUG-T2-007` | Employee Management | Edge + Source Review | `/dashboard/employees` (`EmployeeManagementClient.jsx:50-53`) | Open Employee create/edit modal, enter invalid phone number, submit form. | Client-side validator blocks submission before API call. | Confirmed in source (`case "phone": return null;`). Live authenticated modal test **BLOCKED** (no login credentials). | **CONFIRMED IN SOURCE / LIVE DOM BLOCKED** |
| `BUG-T2-009` | Payments Core | Node.js `v26.14.0` (non-browser) | `src/lib/messaging/crypto.js:2` via `src/lib/payments/payments.test.mjs` | Run `node --test src/lib/payments/payments.test.mjs`. | Payment unit tests execute and pass. | Fails with `ERR_MODULE_NOT_FOUND: Cannot find package '@/lib' imported from src/lib/messaging/crypto.js`. Not a browser runtime issue (Next.js resolves `@/lib`). | **REPRODUCED (Node CLI only)** |
| `BUG-T2-010` | HR, Attendance & Payroll | Code Inspection (no DB mutation) | `src/lib/hr/service.js:68-88` | Inspect `listAuditByType(targetType, businessId)`. | Filter by `businessId` in PostgreSQL query before applying `limit`. | Queries `platformAuditLogs(where: { targetType: { eq: $targetType } }, orderBy: [{ createdAt: DESC }], limit: 500)` **globally** and filters by `businessId` in JS memory afterwards — causes silent record loss once platform records exceed 500. | **CONFIRMED IN SOURCE (DB unmutated)** |

### 12.6 New Issues Found During Edge Live Debugging

| Bug ID | Severity | Module | Exact Sub-Module / Route | Browser & Version | Expected | Actual | Console / Network Error | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BUG-T2B-001` | **Low** | Global App Assets | `/favicon.ico` (requested on `/login`) | Edge `159.0.4402.78` | Valid favicon (`HTTP 200`). | Missing favicon returns `HTTP 404`. | `Failed to load resource: 404 (Not Found)` (`http://localhost:8080/favicon.ico`) | Edge DevTools Log & Network | **REPRODUCED** |
| `BUG-T2B-002` | **Low** | Authentication UI | `/login` (left brand panel vs footer) | Edge `159.0.4402.78` | Consistent year across page chrome. | Pill badge shows `Vaniga Valagam · 2027` while footer shows `© 2026`. | None | `login_1366x768.png` | **REPRODUCED** |

### 12.7 Screenshot Evidence Paths
- `C:\Users\ELCOT\.gemini\antigravity\brain\3afd2384-87b9-4a9d-89b8-c4c22eda7f44\scratch\edge_shots\login_1366x768.png`
- `C:\Users\ELCOT\.gemini\antigravity\brain\3afd2384-87b9-4a9d-89b8-c4c22eda7f44\scratch\edge_shots\login_768x1024.png`
- `C:\Users\ELCOT\.gemini\antigravity\brain\3afd2384-87b9-4a9d-89b8-c4c22eda7f44\scratch\edge_shots\login_320x568.png`
- Full JSON telemetry: `C:\Users\ELCOT\.gemini\antigravity\brain\3afd2384-87b9-4a9d-89b8-c4c22eda7f44\scratch\edge_shots\edge_debug_report.json`

### 12.8 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (unauthenticated live Edge CDP + 8-viewport emulation + 26 route guards + 23 API probes; authenticated dashboard screens `BLOCKED` pending login credentials) (2026-12-23)


---

## 13. TASK 3 – AUTHENTICATION, VERIFICATION & ROLE PERMISSION TESTING

### 13.1 Execution Context
- **Testing Date**: 2026-12-23
- **Application Code Modified**: **No**
- **Data / Credentials Safety**: No real credentials exposed; no production database records modified.
- **Verification Basis**:
  - Actual backend authorization & cryptographic checks inspected across `src/lib/auth/*`, `src/lib/auth/rbac.js`, `src/app/api/v1/auth/*`, and 18 core business API routes.
  - Automated unit test evidence from `src/lib/auth/session-isolation.test.mjs` (`2/2 PASS`).
  - Live HTTP unauthenticated enforcement probes verified in Task 2B (`26/26` protected routes → `307`, `22/22` protected APIs → `401`).
  - Live credential-based flows requiring isolated Business Owner / Manager / Staff / Cashier / Custom-Role accounts against the configured backend (`NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false`) are marked honestly as **`BLOCKED`** (not faked as passed).

### 13.2 Critical Architectural Finding: Email Verification vs. Email OTP
- **Vaniga Valagam does NOT implement a numeric 6-digit Email OTP flow for user authentication.**
- `src/lib/auth/verification.js` uses **Firebase Email Verification Links (OOB links)** via `sendFirebaseEmailVerification(idToken)` and `adminAuth.generateEmailVerificationLink(email, actionCodeSettings)`, delivered optionally via Mailtrap Sandbox (`template: "email_verification"`).
- The **only** 6-digit numeric OTP in the Business application is the **Store Pickup Reservation OTP** (`VV-PICKUP:<CODE>:<OTP>`) in `src/lib/pickup/service.js`.

### 13.3 Detailed Auth, Verification & RBAC Test Matrix (22 Test Cases)

| Test ID | Test Case | Module / Sub-Module | Expected Result | Actual Result | Status | Severity | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T3-AU-001` | Valid login | Auth (`/api/v1/auth/login`) | Accepts valid Firebase `idToken` OR email/phone + password, issues `httpOnly`, `sameSite: "lax"` HMAC-SHA256 session cookie. | Backend Path A (`verifyIdToken(..., true)`) and Path B (Firebase REST password verification + `createSessionResponse`) verified in code. Live sign-in requires isolated test credentials. | **BLOCKED** | High | `src/app/api/v1/auth/login/route.js:43-99`, `src/lib/auth/session.js:154-160` |
| `T3-AU-002` | Invalid login | Auth (`/api/v1/auth/login`) | Rejects unknown JSON keys (`422`), missing identifier/password (`422`), invalid format (`422`), disabled account (`403`), bad token (`401`), and brute-force attempts (`429`). | All validation, `ACCOUNT_DISABLED`, `UNAUTHORIZED`, and `RATE_LIMITED` branches verified in source. Empty login submit confirmed in Edge (`invalidCount: 3`). | **PASS** | Info | `src/app/api/v1/auth/login/route.js:33-99` |
| `T3-AU-003` | Email OTP verification | Auth / Verification (`/api/v1/auth/verification`) | Verify email via OTP. | **Not implemented as numeric Email OTP.** Uses Firebase Email Verification **OOB links** (`generateEmailVerificationLink`). | **NOT TESTED** | Medium | `src/lib/auth/verification.js:20-74` |
| `T3-AU-004` | Incorrect OTP | Auth / Verification | Reject incorrect email OTP. | N/A for email auth (no numeric Email OTP exists). Firebase handles OOB link verification. | **NOT TESTED** | Info | `src/lib/auth/verification.js` |
| `T3-AU-005` | Expired OTP | Auth / Verification | Reject expired email OTP. | N/A for email auth (no numeric Email OTP exists). | **NOT TESTED** | Info | `src/lib/auth/verification.js` |
| `T3-AU-006` | Reused OTP | Auth / Verification | Reject reused email OTP. | N/A for email auth (no numeric Email OTP exists). | **NOT TESTED** | Info | `src/lib/auth/verification.js` |
| `T3-AU-007` | Resend OTP | Auth / Verification (`dispatchFirebaseVerificationEmail`) | Support resending verification with deduplication. | Supports `forceSend` flag to bypass 60-second `dedupeKey` bucket (`verify:${email}:${bucket}`) for Firebase verification **links**. Live email delivery test requires Mailtrap creds + test account. | **BLOCKED** | Low | `src/lib/auth/verification.js:50-65` |
| `T3-AU-008` | Forgot password | Auth (`/api/v1/auth/forgot-password`) | Rate-limit (`5 req / 15 min`), validate email/phone (`422`), delegate to Firebase reset, and return generic non-enumerating success message. | Verified in backend code: rate limit, validation, `sendFirebasePasswordReset`, and non-enumerating response all implemented. | **PASS** | Info | `src/app/api/v1/auth/forgot-password/route.js:12-52` |
| `T3-AU-009` | Password reset | Auth (`/api/v1/auth/reset-password`) | Rate-limit (`5 req / 15 min`), require `oobCode`, enforce password policy (`>= 8 chars`, letters + numbers), reject expired/invalid token (`400`). | All checks verified in backend code (`confirmFirebasePasswordReset`). Live reset completion requires real Firebase `oobCode`. | **PASS** | Info | `src/app/api/v1/auth/reset-password/route.js:5-48` |
| `T3-SE-001` | Session management | Auth / Session (`src/lib/auth/crypto.js`, `session.js`) | HMAC-SHA256 signed token with `timingSafeEqual`, `httpOnly` cookie, `sameSite: "lax"`, `secure` on HTTPS, and isolated business vs customer session cookies. | `session-isolation.test.mjs` (`2/2 PASS`). Cryptographic signature check verified in `crypto.js:84-105`. | **PASS** | Info | `src/lib/auth/crypto.js`, `src/lib/auth/session-isolation.test.mjs` |
| `T3-SE-002` | Session expiration | Auth / Session (`src/lib/auth/crypto.js`) | Reject tokens where `exp <= nowSec` (`reason: "expired"`). | Explicit expiration check verified at `crypto.js:108-112`. | **PASS** | Info | `src/lib/auth/crypto.js:108-112` |
| `T3-SE-003` | Logout | Auth (`/api/v1/auth/logout`, `src/lib/auth/store.js`) | Clear cookie AND durably revoke session `jti` so old token cannot be replayed after logout/restart. | **FAIL (Durability Gap)**: `revokeSessionId(jti)` only adds `jti` to an **in-memory `Set`** (`runtimeStore.revokedSessionIds`), NOT PostgreSQL `UserSessionRecord.status`. A server restart or second instance accepts a logged-out cookie until `exp` expires! | **FAIL** | **High** | `src/lib/auth/store.js:17,530-535`, `src/app/api/v1/auth/logout/route.js:13-15` |
| `T3-SE-004` | Multiple-device login | Auth / Sessions | Track concurrent sessions per device and support revocation across instances. | In-memory `revokedSessionIds` + in-memory `rateLimit.js` `Map` do **not** synchronize across multiple server instances. Live multi-device test requires isolated test account. | **BLOCKED** | Medium | `src/lib/auth/store.js:17`, `src/lib/auth/rateLimit.js:8` |
| `T3-RB-001` | Unauthorized URL access | All 26 Business Routes & 22 Business APIs | Unauthenticated users redirected (`307`) to `/login`; unauthenticated API calls return `401`. | Verified live in Task 2B: **26/26** routes returned `307`, **22/22** protected APIs returned `401 UNAUTHORIZED`. | **PASS** | Info | Task 2B `edge_debug_report.json` |
| `T3-RB-002` | Business Owner permissions | `src/lib/auth/rbac.js` | Full access to all business modules including `business:write`, `subscription:manage`, `expense:approve`, and `ALL` branch scope. | Verified in `ROLE_DEFAULT_PERMISSIONS.BUSINESS_OWNER` and `isBusinessWideRole()`. Live API verification requires test Owner account. | **BLOCKED** | High | `src/lib/auth/rbac.js:32-57`, `src/lib/auth/session.js:15-19` |
| `T3-RB-003` | Manager permissions (`BRANCH_MANAGER`) | `src/lib/auth/rbac.js`, `resolveEffectiveBranchScope` | Branch-scoped access only; denied `/dashboard/business`, `/dashboard/subscription`, and `expense:approve`; `store:orders:manage` only in Shop. | Verified in `ROLE_DEFAULT_PERMISSIONS.BRANCH_MANAGER` and `ROUTE_ACCESS_RULES`. Backend branch scoping enforces `403` on unauthorized `branchId`. Live check requires test Manager account. | **BLOCKED** | High | `src/lib/auth/rbac.js:81-98`, `src/lib/auth/session.js:58-72` |
| `T3-RB-004` | Staff permissions (`SALES_STAFF` / `EMPLOYEE`) | `src/lib/auth/rbac.js` | Restricted to `pos:write`, `crm:read/write`, `inventory:read`; denied Suppliers, Purchases, Expenses, Reports, GST, Accounting, B2B, Business, Subscription. | Verified in `ROLE_DEFAULT_PERMISSIONS` & `ROUTE_ACCESS_RULES`. Live check requires test Staff account. | **BLOCKED** | Medium | `src/lib/auth/rbac.js:100-101` |
| `T3-RB-005` | Cashier permissions (`CASHIER`) | `src/lib/auth/rbac.js` | Same as Staff, plus **denied `/dashboard/shop`**, no `pos:refund`. | Verified in `ROUTE_ACCESS_RULES` (`/dashboard/shop` excludes `CASHIER`) and `ROLE_DEFAULT_PERMISSIONS.CASHIER`. | **BLOCKED** | Medium | `src/lib/auth/rbac.js:99,243-253` |
| `T3-RB-006` | Custom role permissions | Dynamic `RoleModulePermission` (`APP_MODULES`) | Allow toggling visibility & CRUD permissions for every business module per role. | **FAIL (Coverage Gap)**: 9 active business modules (`SUPPLIERS`, `NOTIFICATIONS`, `HR`, `B2B`, `KHATA`, `PICKUP`, `ACCOUNTING`, `AI_INSIGHTS`, `AI_CONTENT`) are **missing** from `APP_MODULES` and cannot be controlled by the dynamic role matrix. | **FAIL** | **Medium** | `src/lib/auth/rbac.js:794-821` |
| `T3-RB-007` | Read-only access | Backend APIs (`employees`, `products`, `inventory`, `customers`, `shop`) | Roles without write/manage permissions receive `403` on `POST`/`PATCH`/`DELETE`. | Backend permission checks verified (e.g., `employees/[membershipId]/route.js:56-59` enforces `perms.canManage` → `403`). Live check requires read-only test account. | **BLOCKED** | Medium | `src/app/api/v1/employees/[membershipId]/route.js` |
| `T3-RB-008` | Create, edit, and delete restrictions | Backend Business APIs | All mutation endpoints verify `session.authenticated`, `session.business?.id`, and action-level permission. | All 18 inspected business API routes enforce `401` (unauth) and `403` (missing business context / missing role perm). Live negative mutation tests require test tokens. | **BLOCKED** | High | Section 13.4 API verification |
| `T3-RB-009` | Cross-business data isolation | Backend APIs (`employees/[membershipId]`, `resolveEffectiveBranchScope`, `hr/service.js`) | Never return or mutate another business's records; reject unauthorized `branchId` (`403`). | `employees/[membershipId]` enforces `canAccessEmployeeForSession` (`403`), `resolveEffectiveBranchScope` enforces `authorizedIds.includes(raw)` (`403`). **Warning**: `hr/service.js` `listAuditByType` queries 500 `PlatformAuditLog` rows globally before filtering by `businessId` in memory (`BUG-T2-010`). Live 2-tenant isolation test requires 2 isolated test businesses. | **BLOCKED** | High | `src/app/api/v1/employees/[membershipId]/route.js:39-41`, `src/lib/auth/session.js:64-72` |

### 13.4 Backend Auth & Rate-Limit Risk Summary
| Bug ID | Severity | File / Area | Finding |
| :--- | :--- | :--- | :--- |
| `BUG-T3-001` | **High** | `src/lib/auth/store.js:17,530-535` | Logout session revocation (`revokedSessionIds`) uses an **in-memory `Set`** instead of persisting revocation to `UserSessionRecord` in PostgreSQL. Tokens remain valid after server restart or across multiple instances until `exp`. |
| `BUG-T3-002` | **Medium** | `src/lib/auth/rateLimit.js:8` & `store.js` | Login brute-force lockout and forgot/reset password rate limits use **process-local `Map` buckets** (non-distributed; bypassed by server restart or multi-instance load balancing). |
| `BUG-T3-003` | **Medium** | `src/lib/auth/rbac.js:794-821` | Dynamic `RoleModulePermission` matrix (`APP_MODULES`) omits 9 business modules (`SUPPLIERS`, `NOTIFICATIONS`, `HR`, `B2B`, `KHATA`, `PICKUP`, `ACCOUNTING`, `AI_INSIGHTS`, `AI_CONTENT`). |

### 13.5 Task 3 Status Counts
- **PASS**: 6
- **FAIL**: 2 (`T3-SE-003`, `T3-RB-006`)
- **BLOCKED**: 10 (require isolated multi-role / two-business test accounts)
- **NOT TESTED**: 4 (`T3-AU-003` to `T3-AU-006` — Email OTP does not exist; Firebase OOB link verification is used instead)

### 13.6 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (2026-12-23)
- **Task 3 — Authentication, Verification & Role Permission Testing**: Completed (backend auth/crypto/RBAC/tenant checks verified; credential-based multi-role & 2-tenant live tests marked `BLOCKED`) (2026-12-23)


---

## 14. TASK 4 – SECURITY & NEGATIVE TESTING

### 14.1 Execution Context
- **Testing Date**: 2026-12-23
- **Application Code Modified**: **No** (defensive read-only audit and safe verification only)
- **Production Data Modified**: **No**
- **Scope**: Business Owner & Business Staff modules, internal APIs, webhooks, Data Connect `@auth` rules, and file storage.

### 14.2 Security Testing Matrix (14 Areas)

| Test Case ID | Business Module / Sub-Module | Security Area | Expected Result | Actual Result | Status | Severity | Evidence | Recommended Fix | Retest Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T4-SEC-001` | All Business Modules (`/dashboard/*`) | XSS | No unsafe `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval()`, or `new Function()` rendering user input. | **0 unsafe XSS sinks** in business components/APIs. (Only static bootstrap script in `src/app/layout.jsx:110` and out-of-scope storefront JSON-LD in `src/app/shop/.../page.jsx:66`). | **PASS** | Info | `Select-String` scan across `src/` | Keep React auto-escaping; ensure any future rich-text rendering uses a strict sanitizer. | N/A |
| `T4-SEC-002` | All Business Modules (Data Connect / PostgreSQL) | SQL / NoSQL Injection | Parameterized GraphQL queries with variables; no raw SQL concatenation. | All operations use Firebase Data Connect typed GraphQL queries/mutations with bound variables (`$businessId`, `$id`, etc.). | **PASS** | Info | `dataconnect/example/queries.gql`, `mutations.gql` | Continue using typed GraphQL variables everywhere. | N/A |
| `T4-SEC-003` | State-Changing Business APIs (`/api/v1/*`) | CSRF Protection | Explicit Origin/CSRF defense on state-changing requests (`POST`/`PATCH`/`DELETE`), not only cookie `SameSite`. | Only `/api/v1/ai/chat/route.js` calls `isSameOriginRequest(request)` (lines 131, 275). All other business mutation APIs rely solely on `sameSite: "lax"` session cookies. | **FAIL** | **Medium** | `src/app/api/v1/ai/chat/route.js:19-28,131,275` | Extract `isSameOriginRequest` to a shared helper and enforce it on all mutating `/api/v1/*` routes (excluding signed webhooks). | Pending Fix |
| `T4-SEC-004` | All Business APIs (22 endpoints) | Unauthorized API Access | Unauthenticated requests return `401`. | Verified live in Task 2B: **22/22** protected business APIs return `401 UNAUTHORIZED`; `26/26` routes redirect `307` to `/login`. | **PASS** | Info | Task 2B `edge_debug_report.json` | — | N/A |
| `T4-SEC-005` | Firebase Data Connect Security Rules | Firebase Security Rules | Direct client access blocked on business data and all mutations. | **All 29 mutations** and **28/32 queries** enforce `@auth(level: NO_ACCESS)` (Admin SDK only). No `firestore.rules`/`storage.rules` exist because Firestore/GCS client SDKs are not used for tenant data. | **PASS** | Info | `dataconnect/example/queries.gql`, `mutations.gql` | Maintain `@auth(level: NO_ACCESS)` on all new tenant queries/mutations. | N/A |
| `T4-SEC-006` | All Business Modules & Auth Responses | Sensitive Data Exposure | No password hashes, session secrets, or payment secrets leaked in API responses or logs. | Credentials live in Firebase Auth (never PostgreSQL). Forgot-password returns generic non-enumerating message. AI/Messaging configs mask secrets (`maskSecret`). | **PASS** | Info | `src/app/api/v1/auth/forgot-password/route.js`, `src/lib/ai/config.js:58` | — | N/A |
| `T4-SEC-007` | Environment & Client Bundles | API Key Exposure | No server-only secrets prefixed with `NEXT_PUBLIC_`. | **0 hits** for `NEXT_PUBLIC_*(SECRET|TOKEN|PRIVATE|PASSWORD|ADMIN|WEBHOOK)` across `src/`. | **PASS** | Info | `Select-String` scan across `src/` | — | N/A |
| `T4-SEC-008` | Online Shop & Business Support Uploads | File Upload Security | Size cap, MIME allowlist, magic-byte check, safe UUID filename, and path traversal guard. | `attachmentStorage.js` enforces 2 MB limit, `ALLOWED_MIME_TO_EXT` (png/jpg/webp/gif/pdf/txt), `verifyFileSignature()`, `SAFE_FILENAME_REGEX`, and `path.resolve` + `startsWith(businessDir + path.sep)`. | **PASS** | Info | `src/lib/support/attachmentStorage.js:11-92` | Consider moving local `.storage/` files to object storage for multi-instance deployments. | N/A |
| `T4-SEC-009` | Auth Routes (`/login`, `/forgot-password`, `/reset-password`) | Rate Limiting | Distributed throttling across instances. | Process-local `Map` buckets only (`rateLimit.js:8`). Resets on restart and does not share state across multiple instances (`BUG-T3-002`). | **FAIL** | **Medium** | `src/lib/auth/rateLimit.js:8` | Back rate limiter with Redis or database-backed sliding window. | Pending Fix |
| `T4-SEC-010` | Login (`/api/v1/auth/login`) | Brute-Force Protection | Lockout after repeated failed attempts. | Enforced via `checkLoginRateLimit()` → `429 RATE_LIMITED`, but stored in process-local memory (`BUG-T3-002`). | **FAIL** | **Medium** | `src/app/api/v1/auth/login/route.js:87-96`, `src/lib/auth/store.js:519` | Persist lockout state in shared store. | Pending Fix |
| `T4-SEC-011` | Session Management (`/api/v1/auth/logout`) | Session Security | HMAC signing, `httpOnly`, `sameSite`, `secure` on HTTPS, and durable revocation on logout. | Crypto/cookies are strong, **but** logout revocation uses an **in-memory `Set`** (`revokedSessionIds`) instead of PostgreSQL `UserSessionRecord` (`BUG-T3-001`). | **FAIL** | **High** | `src/lib/auth/store.js:17,530-535` | Persist `revokedAt` on `UserSessionRecord` and check it during `getServerSession()`. | Pending Fix |
| `T4-SEC-012` | HR Suite (`src/lib/hr/service.js`) | Business Data Isolation / Completeness | Tenant-scoped DB query (`where: { businessId: ... }`). | `listAuditByType()` fetches `limit: 500` rows **globally** across tenants before filtering `businessId` in memory (`BUG-T2-010`). | **FAIL** | **High** | `src/lib/hr/service.js:68-88` | Add `targetId: { eq: $businessId }` to GraphQL `where` clause (or migrate HR to dedicated tables). | Pending Fix |
| `T4-SEC-013` | WhatsApp Webhook (`/api/v1/webhooks/whatsapp`) | Authentication Bypass (Fail-Open Signature) | Always reject unsigned webhook POSTs with `401`. | **FAIL (Fail-Open)**: Signature verification only runs `if (appSecret)`. If `WHATSAPP_APP_SECRET` is omitted, unsigned POST payloads are **accepted and processed**! | **FAIL** | **High** | `src/app/api/v1/webhooks/whatsapp/route.js:56-61` | Fail closed (`return 503/401`) when `appSecret` is missing, matching `webhooks/razorpay/route.js`. | Pending Fix |
| `T4-SEC-014` | Razorpay Webhook (`/api/v1/webhooks/razorpay`) & RBAC | Authorization Bypass | Reject missing/invalid webhook signatures (`401`); block unauthorized role actions (`403`). | Razorpay webhook explicitly rejects missing `X-Razorpay-Signature` with `401`. Business APIs enforce `session.business?.id` and role/permission checks (`403`). Live cross-role exploit test **BLOCKED** pending isolated accounts. | **PASS (Static) / BLOCKED (Live)** | Info | `src/app/api/v1/webhooks/razorpay/route.js:18-23` | — | N/A |

### 14.3 Negative Testing Matrix (17 Scenarios)

| Test Case ID | Module / Sub-Module | Negative Scenario | Expected Result | Actual Result | Status | Severity | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T4-NEG-001` | Login (`/login`) | Empty inputs on submit | Block submission with validation messages. | Confirmed live in Edge (`invalidCount: 3`, stays on `/login`). | **PASS** | Info | Task 2B `edge_debug_report.json` |
| `T4-NEG-002` | Employee Create/Edit (`EmployeeManagementClient.jsx`) | Invalid phone number format | Reject client-side before API call. | Client validator returns `null` for `phone` (`BUG-T2-007`); backend rejects with `422`. | **FAIL** | Medium | `src/components/employee/EmployeeManagementClient.jsx:50-53` |
| `T4-NEG-003` | POS & Products | Negative numbers (discount, price, `amountPaid`, `redeemPoints`) | Reject with validation error. | Explicitly rejected in `pos/service.js:804,828,844,873` and `product/service.js:438-450`. | **PASS** | Info | Source inspection |
| `T4-NEG-004` | Upload Routes (`banners/upload`, `support/attachments`) | Zero-byte file upload (`size <= 0`) | Reject empty file. | Explicitly rejected (`if (file.size <= 0 \|\| file.size > MAX_ATTACHMENT_BYTES)`). | **PASS** | Info | `src/app/api/v1/shop/banners/upload/route.js:51`, `support/attachments/route.js:37` |
| `T4-NEG-005` | Upload Routes | Extremely large file (> 2 MB) | Reject oversized file. | Enforced via `MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024`. | **PASS** | Info | `src/lib/support/attachmentStorage.js:11` |
| `T4-NEG-006` | POS / Purchases / Sales Returns | Duplicate submissions | Prevent duplicate orders/receipts/returns via idempotency keys. | Schema enforces `@unique(fields: ["businessId", "idempotencyKey"])` on `SaleOrder` and `@unique(fields: ["purchaseOrderId", "idempotencyKey"])` / `["saleOrderId", "idempotencyKey"]` on `PurchaseReceipt` and `SaleReturn`. | **PASS** | Info | `dataconnect/schema/schema.gql` |
| `T4-NEG-007` | Products / CRM / Employees | Duplicate records (SKU/barcode, phone/email) | Reject with `409 Conflict`. | Duplicate checks verified in `product/service.js:152`, `crm/service.js:68`, `employee/service.js:671,696`. | **PASS** | Info | Source inspection |
| `T4-NEG-008` | Employee / Branch / Business APIs | Invalid UUID IDs | Return `422 VALIDATION_ERROR`. | `isValidUuid(membershipId)` check verified in `employees/[membershipId]/route.js:29-31`. | **PASS** | Info | `src/app/api/v1/employees/[membershipId]/route.js` |
| `T4-NEG-009` | Employee API | Missing database record | Return `404 NOT_FOUND`. | Explicitly returns `404` when `!employee` / `!existing` (lines 36, 75). | **PASS** | Info | `src/app/api/v1/employees/[membershipId]/route.js` |
| `T4-NEG-010` | Online Shop Orders | Invalid fulfillment status transition | Reject transitions not in `VALID_FULFILLMENT_TRANSITIONS`. | Enforced via `VALID_FULFILLMENT_TRANSITIONS` imported in `ShopManagementClient.jsx` and `src/lib/shop/order-transition.js`. | **PASS** | Info | `src/lib/shop/order-status.js` |
| `T4-NEG-011` | GST / Reports / Offers | Invalid date ranges (`fromDate > toDate`, `startsAt > endsAt`) | Validate or return empty/error gracefully. | Live runtime date-range test **BLOCKED** (requires authenticated test account). | **BLOCKED** | Low | Pending live test account |
| `T4-NEG-012` | All Dashboard Lists | Network interruption / API timeout | Show error state / retry, avoid hanging forever. | `fetchJsonWithTimeout` + `isAbortError` + `useLatestRequest` race guard used across core modules (`Branch`, `Employee`, `Inventory`, `POS`, `GST`, `Offers`, `Notifications`, `Support`). | **PASS** | Info | `src/lib/utils/asyncRequest.js` |
| `T4-NEG-013` | AI & Messaging Integrations | External API failure / missing credentials | Graceful error or honest fallback (never fake success). | AI falls back to Data Engine / Template Mode; WhatsApp/SMS return `CONFIG_REQUIRED`. | **PASS** | Info | `whatsapp.js`, `sms.js`, `AiInsightsClient.jsx` |
| `T4-NEG-014` | All Protected Business APIs | Unauthorized requests | Return `401`. | Verified live in Task 2B (`22/22` returned `401`). | **PASS** | Info | Task 2B `edge_debug_report.json` |
| `T4-NEG-015` | Digital Khata (`src/lib/khata/service.js`) | Concurrent conflicting balance updates | Distributed serialization/DB lock. | **FAIL (Single-Process Lock Only)**: `globalThis.__vvKhataLocks` is an in-process `Map`, unsafe across multiple Node.js instances/workers. | **FAIL** | **Medium** | `src/lib/khata/service.js:23-45` |
| `T4-NEG-016` | Auth & Mutation APIs | Malformed JSON body | Return `400 INVALID_JSON`. | Verified in `login/route.js:30`, `forgot-password/route.js:21`, `reset-password/route.js:14`, `employees/[membershipId]/route.js:68`. | **PASS** | Info | Source inspection |
| `T4-NEG-017` | Login / POS / Employees | Unexpected extra fields / `null` / `undefined` | Reject unknown keys or safely coerce. | `login/route.js:34-36` explicitly rejects unknown keys with `422`. | **PASS** | Info | `src/app/api/v1/auth/login/route.js:34-36` |

### 14.4 New Security Findings Summary
| Bug ID | Severity | Module / File | Summary |
| :--- | :--- | :--- | :--- |
| `BUG-T4-001` | **High** | WhatsApp Webhook (`src/app/api/v1/webhooks/whatsapp/route.js:56-61`) | **Fail-open signature check**: unsigned POST requests are accepted when `WHATSAPP_APP_SECRET` is not set. |
| `BUG-T4-002` | **Medium** | Mutating Business APIs (`/api/v1/*`) | Only `/api/v1/ai/chat` enforces explicit `Origin` same-origin check; other mutations rely solely on `sameSite: "lax"` cookies. |
| `BUG-T4-003` | **Medium** | Digital Khata (`src/lib/khata/service.js:23-45`) | `globalThis.__vvKhataLocks` only serializes concurrent Khata updates within a single Node.js process. |

### 14.5 Task 4 Status Counts
- **Security Matrix**: `PASS: 8` | `FAIL: 6` (incl. `BUG-T2-010`, `BUG-T3-001`, `BUG-T3-002`, `BUG-T4-001`, `BUG-T4-002`) | `PASS (Static) / BLOCKED (Live): 1`
- **Negative Matrix**: `PASS: 14` | `FAIL: 2` (`BUG-T2-007`, `BUG-T4-003`) | `BLOCKED: 1`

### 14.6 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (2026-12-23)
- **Task 3 — Authentication, Verification & Role Permission Testing**: Completed (2026-12-23)
- **Task 4 — Security & Negative Testing**: Completed (2026-12-23)


---

## 15. TASK 5 – DATABASE, INTEGRATION & BUSINESS LOGIC TESTING

### 15.1 Execution Context & Database Technology Note
- **Testing Date**: 2026-12-23
- **Application Code & Production Data Modified**: **No** (strictly read-only schema/code audit + pure in-memory Node.js calculation tests).
- **Important Architecture Note**: Vaniga Valagam does **NOT** use Firestore for business records. It uses **Firebase Data Connect (PostgreSQL + GraphQL)** (`dataconnect/schema/schema.gql` & `storefront.gql`). Therefore, Firestore read/write checks are **N/A**; PostgreSQL/Data Connect operations were tested/audited instead.

### 15.2 Database Testing Matrix

| Test Case ID | Module / Area | Test Scenario | Expected Result | Actual Result | Status | Severity | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T5-DB-001` | Core Schema (`schema.gql`) | Relationship consistency & foreign-key constraints | Explicit `@ref` foreign keys, `@unique` constraints, and `@index` indexes across tenant entities. | **63 tables**, **126 `@ref` foreign keys**, **28 `@unique` constraints**, and **95 `@index` indexes** verified in `schema.gql`. | **PASS** | Info | `dataconnect/schema/schema.gql` |
| `T5-DB-002` | Duplicate Prevention | Enforce unique SKU/barcode, phone, invoice #, and idempotency keys | Composite `@unique` constraints prevent duplicate rows even under retries. | Verified: `SaleOrder` (`businessId`+`saleNumber`/`invoiceNumber`/`idempotencyKey`), `Product` (`businessId`+`sku`), `Customer` (`businessId`+`phone`), `Supplier` (`businessId`+`phone`), `InventoryItem` (`businessId`+`branchId`+`productId`), `PurchaseReceipt`/`SaleReturn` (`orderId`+`idempotencyKey`). | **PASS** | Info | `dataconnect/schema/schema.gql` |
| `T5-DB-003` | Multi-Step Atomicity (`mutations.gql`) | Use DB `@transaction` for multi-table atomic writes (e.g., POS sale + stock deduction + payment) | All multi-table state changes wrapped in atomic PostgreSQL transactions. | **Only 1 `@transaction` directive** exists in `mutations.gql` (business onboarding at line 190). Other multi-step workflows (POS, Purchase Receiving, Sales Returns) execute sequential GraphQL calls from Node.js. | **FAIL** | **High** | `dataconnect/example/mutations.gql:190` (`BUG-T5-001`) |
| `T5-DB-004` | HR, Khata, B2B, Pickup, Accounting | Dedicated relational tables vs. blob/audit storage | Dedicated PostgreSQL tables with FK constraints and tenant-scoped indexes. | **No dedicated tables** in `schema.gql`; all 5 suites store JSON in `PlatformConfig` and `PlatformAuditLog`. HR `listAuditByType` fetches `limit: 500` globally (`BUG-T2-010`). | **FAIL** | **High** | Task 1 §8, `src/lib/hr/service.js:68-88` |
| `T5-DB-005` | Concurrent Updates (Khata) | Distributed serialization for concurrent balance mutations | DB-level locking or optimistic concurrency across server instances. | `globalThis.__vvKhataLocks` is single-process only (`BUG-T4-003`). | **FAIL** | **Medium** | `src/lib/khata/service.js:23-45` |
| `T5-DB-006` | Missing Data Handling | Return clean `404` on nonexistent UUIDs | HTTP `404 NOT_FOUND` instead of `500`. | Verified in `employees/[membershipId]/route.js:36,75`. | **PASS** | Info | `src/app/api/v1/employees/[membershipId]/route.js` |
| `T5-DB-007` | Live CRUD & Post-Write Verification | Execute Create/Read/Update/Delete across all business entities and verify PostgreSQL state | Persisted rows match UI payloads across page refreshes. | Requires isolated test business credentials or seeded local Data Connect emulator. | **BLOCKED** | High | `.env.local` points to live backend (`NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false`) |
| `T5-DB-008` | Firestore Read/Write Operations | Test Firestore rules and document CRUD | N/A if Firestore is unused. | Vaniga Valagam uses **Firebase Data Connect (PostgreSQL)**, not Firestore. | **NOT TESTED** | Info | `firebase.json` |

### 15.3 Internal Integration Testing Matrix

| Test Case ID | Integration Pair | Exists? | Verification Finding | Status | Severity | Evidence |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `T5-INT-001` | **POS ↔ Products & Pricing** | **Yes** | `calculateServerBilling` retrieves trusted server-side prices from `productMap` (never trusts client-submitted unit prices). Live checkout blocked without test account. | **PASS (Logic) / BLOCKED (Live)** | Info | `src/lib/billing/billingService.js:11-50` |
| `T5-INT-002` | **POS ↔ Inventory** | **Yes** | POS reads branch stock (`stockByBranchProduct`), deducts inventory on sale, and uses `PosReservationVerifyModal` for store pickup sales. Live deduction blocked without test account. | **PASS (Wiring) / BLOCKED (Live)** | Info | `src/components/pos/PosTerminalClient.jsx`, `src/lib/pos/service.js` |
| `T5-INT-003` | **POS ↔ Digital Khata** | **Yes** | Selecting a customer in POS automatically calls `/api/v1/khata/accounts/[customerId]` to display credit balance & enforce manager approval toggle. | **PASS (Wiring) / BLOCKED (Live)** | Info | `src/components/pos/PosTerminalClient.jsx:130-148` |
| `T5-INT-004` | **Orders ↔ Inventory** | **Yes** | Dedicated `InventoryReservation` table (`@unique(fields: ["saleOrderId", "saleItemId"])`) + `withBranchInventoryLock()` in `src/lib/shop/inventory.js` and `pickup/service.js`. | **PASS (Wiring) / BLOCKED (Live)** | Info | `dataconnect/schema/schema.gql`, `src/lib/pickup/service.js:11` |
| `T5-INT-005` | **Purchase ↔ Suppliers** | **Yes** | `PurchaseOrder`, `PurchaseItem`, `PurchaseReceipt`, and `SupplierPayment` tables linked via `@ref` to `Supplier` & `Branch`. | **PASS (Schema) / BLOCKED (Live)** | Info | `dataconnect/schema/schema.gql` |
| `T5-INT-006` | **Sales ↔ Reports & GST** | **Yes** | `GstHubClient` Sales Register & CSV export and `ReportsAnalyticsClient` read from `SaleOrder`/`SaleItem` GST snapshot fields (`cgstAmount`, `sgstAmount`, `igstAmount`, `taxableAmount`). | **PASS (Wiring) / BLOCKED (Live)** | Info | `src/components/gst/GstHubClient.jsx`, `src/app/api/v1/reports/route.js` |
| `T5-INT-007` | **Payments ↔ Invoices** | **Yes** | `SubscriptionPayment` links 1:1 to `BillingInvoice` (`paymentId @unique`); POS `SalePayment` links to `SaleOrder` invoice snapshots (`invoiceSnapshotJson`). | **PASS (Schema) / BLOCKED (Live)** | Info | `dataconnect/schema/schema.gql` |
| `T5-INT-008` | **Staff ↔ Attendance / HR** | **Yes (via Shared Storage)** | HR references `UserProfile` IDs from `employees`, but stores attendance/leave/payroll in `PlatformAuditLog` & `PlatformConfig` (no FK). Subject to `BUG-T2-010`. | **FAIL** | Medium | `src/lib/hr/service.js:68-88` |
| `T5-INT-009` | **Subscription ↔ Business Access** | **Yes** | `ONLINE_SHOP`, `HR_PAYROLL_SUITE`, `B2B_WHOLESALE_PORTAL`, `KHATA_LEDGER`, `STORE_PICKUP_RESERVATION`, and `ADVANCED_ACCOUNTING_ERP` check active plan via `isPlatformFeatureEnabledForBusiness()`. `maxBranches` / `maxUsers` quotas enforced. | **PASS (Wiring) / BLOCKED (Live)** | Info | `src/lib/hr/service.js:46-65`, `src/lib/khata/service.js:103-118` |

### 15.4 Missing / Unimplemented Integrations Identified Separately
- **Live Government GST Portal (GSP) Submission**: `GstComplianceRecord` stages `GSTR-1`, `GSTR-3B`, `E-Invoice`, and `E-Way Bill` payloads in DB (`DRAFT`), without an active live GSP API filing adapter verified in this repo.
- **Third-Party Accounting Live Sync (Tally / Zoho Books API)**: Accounting provides **file export** (`tally_xml`, `zoho_csv`, `json`), not live bi-directional API sync.
- **Dedicated DB Persistence for HR / Khata / B2B / Pickup / Accounting**: All 5 share `PlatformConfig` / `PlatformAuditLog` instead of dedicated relational tables.
- **Automatic Full Double-Entry Journal Posting**: Accounting UI explicitly notes operational aggregate reports rather than full audited double-entry auto-posting for every transaction.

### 15.5 Business Logic Calculation Testing (Executed Live via Node.js)

Executed `task5_logic_check.mjs` directly against `src/lib/gst/gst-rounding.js` and `src/lib/shop/order-status.js`:

| Test Case ID | Calculation / Logic Area | Test Input & Scenario | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T5-BL-001` | Fixed-Point Money Arithmetic | `0.1 + 0.2` via `toPaise`/`fromPaise` | `0.3` (zero IEEE-754 float drift) | `0.3` | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-002` | Statutory Half-Up Rounding | `round2(10.005)`, `round2(10.004)`, `-12.345` | `10.01`, `10`, `-12.35` | `10.01`, `10`, `-12.35` | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-003` | Exclusive GST Calculation | 18% GST on `1000.00` INR & 9% + 9% split | `180` (`CGST + SGST === IGST`) | `180` | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-004` | Fractional GST Calculation | 2.5% half-rate on `99.99` INR | `2.50` | `2.5` | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-005` | Tax-Inclusive Extraction | `118.00` INR inclusive of 18% GST | `taxable: 100.00`, `gst: 18.00`, `cess: 0.00` | `100`, `18`, `0` | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-006` | Penny-Exact Odd-Paise Split | `splitCgstSgstPaise(101n)` | `cgst + sgst === 101n` | `101n` (`51n + 50n`) | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-007` | Zero / Negative Boundary Safety | 0% rate on `100.00`; 18% on `-100.00`; div by `0n` | `0`, `0`, `0n` | `0`, `0`, `0n` | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-008` | Order Status State Machine | `PENDING→CONFIRMED`, `PENDING→DELIVERED`, `SHIPPED→CANCELLED`, `DELIVERED→*`, `CANCELLED→*` | Valid allowed; invalid/terminal blocked | Exact match | **PASS** | `task5_logic_check.mjs` |
| `T5-BL-009` | Proportional Discount Allocation | Multi-line cart discount with penny remainder | Remainder placed on last line (`remainingNet` safe) | Verified in `src/lib/loyalty/discountEngine.js:7-32` | **PASS (Code)** | `src/lib/loyalty/discountEngine.js` |

*(Total live assertions passed: **17 / 17**.)*

### 15.6 New Task 5 Finding Summary
| Bug ID | Severity | Area | Finding |
| :--- | :--- | :--- | :--- |
| `BUG-T5-001` | **High** | `dataconnect/example/mutations.gql` | Only **1** mutation (`business_insert` onboarding) uses `@transaction`. Multi-step writes like POS checkout + stock deduction and purchase receiving + supplier balance update rely on sequential GraphQL calls rather than a single DB transaction (partial-write risk on transient failure). |

### 15.7 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (2026-12-23)
- **Task 3 — Authentication, Verification & Role Permission Testing**: Completed (2026-12-23)
- **Task 4 — Security & Negative Testing**: Completed (2026-12-23)
- **Task 5 — Database, Integration & Business Logic Testing**: Completed (`17/17` live Node logic assertions passed; schema & integrations audited; live DB CRUD marked `BLOCKED` pending isolated test account) (2026-12-23)


---

## 16. TASK 6 – BROWSER, DEVICE COMPATIBILITY & RESPONSIVE TESTING

### 16.1 Test Environment & Physical vs. Simulated Disclaimer
- **Testing Date**: 2026-12-23
- **Application Code Modified**: **No**
- **Strict Scope**: Internal Business Owner & Business Staff modules only (external public Custom Storefront excluded).
- **Physical vs. Simulated Testing**: **No physical mobile or tablet devices were attached.** All viewport measurements come from **simulated Edge DevTools device emulation** (`Edg/159.0.4402.78`) and static responsive CSS/layout audits.

### 16.2 Browser Compatibility Matrix (Windows Host)

| Browser | Host Availability | Version | Rendering / Auth Shell | POS Camera QR (`BarcodeDetector`) | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Microsoft Edge** | Installed | `159.0.4402.78` | **PASS** (live CDP tested in Task 2B) | Supported (Chromium `BarcodeDetector` API) | Minor `404` on `/favicon.ico` (`BUG-T2B-001`) |
| **Mozilla Firefox** | Installed | `162.0` | **BLOCKED** (authenticated UI needs login creds) | **FAIL** (`BarcodeDetector` not supported natively — `BUG-T2-005`) | Manual code + 6-digit OTP fallback works |
| **Google Chrome** | Not installed | — | **NOT TESTED** | Supported (Chromium `BarcodeDetector` API) | Test on a host with Chrome installed |
| **Apple Safari** | Not available (Windows OS) | — | **NOT TESTED** | **FAIL** (`BarcodeDetector` not supported natively — `BUG-T2-005`) | Requires macOS/iOS device or WebKit host |

### 16.3 Responsive Viewport Matrix (12 Target Viewports)

| Category | Viewport | Mode | `/login` (Task 2B Live Edge Emulation) | Authenticated `/dashboard/*` Screens | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- |
| Mobile | `320 × 568` | Simulated | **PASS** (`0px` overflow, `login_320x568.png`) | **BLOCKED** (no login creds) | Clean stacking, readable inputs |
| Mobile | `360 × 800` | Simulated | **PASS** (`0px` overflow) | **BLOCKED** (no login creds) | — |
| Mobile | `375 × 812` | Not emulated live | **NOT TESTED** | **BLOCKED** (no login creds) | Covered between `360×800` and `390×844` |
| Mobile | `390 × 844` | Simulated | **PASS** (`0px` overflow) | **BLOCKED** (no login creds) | — |
| Mobile | `430 × 932` | Simulated | **PASS** (`0px` overflow) | **BLOCKED** (no login creds) | — |
| Tablet | `768 × 1024` | Simulated | **PASS** (`0px` overflow, `login_768x1024.png`) | **BLOCKED** (no login creds) | Mobile drawer breakpoint `< 64rem` (`lg`) |
| Tablet | `820 × 1180` | Not emulated live | **NOT TESTED** | **BLOCKED** (no login creds) | Covered between `768×1024` and `1024×768` |
| Tablet | `1024 × 768` | Simulated | **PASS** (`0px` overflow) | **BLOCKED** (no login creds) | Desktop 64px rail + 224px sidebar active |
| Desktop | `1280 × 720` | Not emulated live | **NOT TESTED** | **BLOCKED** (no login creds) | Covered between `1024×768` and `1366×768` |
| Desktop | `1366 × 768` | Simulated | **PASS** (`0px` overflow, `login_1366x768.png`) | **BLOCKED** (no login creds) | Year mismatch `2027` vs `© 2026` (`BUG-T2B-002`) |
| Desktop | `1440 × 900` | Not emulated live | **NOT TESTED** | **BLOCKED** (no login creds) | Covered between `1366×768` and `1920×1080` |
| Desktop | `1920 × 1080` | Simulated | **PASS** (`0px` overflow) | **BLOCKED** (no login creds) | Full widescreen layout |

### 16.4 Static Responsive Layout & Component Readiness Audit

| Check ID | Area Tested | Expected Result | Actual Result | Status | Severity | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T6-RES-001` | **Tables & Data Grids (37 business components)** | Every `<table>` wrapped in horizontal scroll container (`overflow-x-auto` / `overflow-auto`) to prevent mobile page blowout. | **37 / 37 components** wrap every `<table>` inside scroll containers (`0` unwrapped warnings). | **PASS** | Info | PowerShell regex audit across `src/components/` |
| `T6-RES-002` | **Sidebar & Mobile Drawer (`ProtectedShell.jsx`)** | Desktop sidebar auto-closes mobile drawer at `min-width: 64rem`; `overscroll-contain` scroll memory preserved. | Verified `matchMedia("(min-width: 64rem)")` close listener, `ModalDialog` drawer, and `overscroll-contain` nav. | **PASS** | Info | `src/components/auth/ProtectedShell.jsx:588-596,878` |
| `T6-RES-003` | **Touch Targets & Header Controls (`ProtectedShell.jsx`)** | Mobile menu button and header controls meet readable touch target sizing. | Menu button uses `size-10` (40px), controls use `h-10`/`min-h-9`, `PhoneInput` uses `min-h-11` (44px). | **PASS** | Info | `ProtectedShell.jsx`, `PhoneInput.jsx:17` |
| `T6-RES-004` | **QR Scanner & Camera (`PosReservationVerifyModal.jsx`)** | Works across Chrome, Edge, Firefox, Safari. | Uses `window.BarcodeDetector` + `getUserMedia` only; **breaks camera QR scanning on Firefox `162.0` & Safari** (`BUG-T2-005`). Manual code + 6-digit OTP fallback works everywhere. | **FAIL** | **Medium** | `src/components/pos/PosReservationVerifyModal.jsx:79-82` |
| `T6-RES-005` | **Charts, Modals, POS Layout & Mobile Orientation** | Live visual rendering, landscape/portrait transitions, zero clipping/overlap. | Authenticated dashboard verification **BLOCKED** (no Business Owner/Staff login credentials). | **BLOCKED** | Medium | Pending isolated test credentials |

### 16.5 Task 6 Status Summary
- **Static Responsive Readiness**: `PASS: 3` (`37/37` tables scroll-wrapped, mobile drawer breakpoint, touch target sizing) | `FAIL: 1` (`BUG-T2-005` Firefox/Safari `BarcodeDetector` incompatibility)
- **Live Emulated Viewports (`/login`)**: `8/8` tested viewports **PASS** (`0px` overflow); `4` additional viewports (`375×812`, `820×1180`, `1280×720`, `1440×900`) marked `NOT TESTED` live.
- **Authenticated `/dashboard/*` Live Responsive Screenshots**: `BLOCKED` pending isolated Business Owner/Staff credentials.

### 16.6 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (2026-12-23)
- **Task 3 — Authentication, Verification & Role Permission Testing**: Completed (2026-12-23)
- **Task 4 — Security & Negative Testing**: Completed (2026-12-23)
- **Task 5 — Database, Integration & Business Logic Testing**: Completed (2026-12-23)
- **Task 6 — Browser, Device Compatibility & Responsive Testing**: Completed (2026-12-23)


---

## 17. TASK 7 – PERFORMANCE, LOAD, STRESS & SCALABILITY TESTING

### 17.1 Test Environment & Infrastructure Safety Gate
- **Testing Date**: 2026-12-23
- **Host Hardware**: AMD Ryzen 3 7320U (4 cores / 8 threads) | **7.24 GB total RAM (`1.21 GB` free)** | Windows 11 Home (`10.0.26300`) | Node.js `v26.14.0`
- **Backend Configuration**: `.env.local` has `NEXT_PUBLIC_USE_DATACONNECT_EMULATOR=false` (**points to live Firebase backend, not local emulator**).
- **Safety Decision**: Per testing rules, **no uncontrolled load, stress, spike, or endurance tests were fired against the live Firebase Data Connect / Auth backend** to prevent quota exhaustion, unexpected cloud costs, or host RAM exhaustion (`1.21 GB` free). **No concurrency capacity claim is made.**

### 17.2 Measured Cold-Compile & Dev Response Timings (Task 2B Baseline)
> Measured on `next dev` (single user, cold compilation — **not** production `next build` warm latency).

| Route / Endpoint | Status | Compile Time | Total Response Time | Module Count | Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `/api/v1/ai/content` | `401` | `1,193 ms` | `1,562 ms` | `2,086` | Fast auth-guard reject |
| `/api/v1/sales` | `401` | `1,183 ms` | `1,734 ms` | `1,896` | Fast auth-guard reject |
| `/api/v1/subscription` | `401` | `1,359 ms` | `1,799 ms` | `1,922` | — |
| `/api/v1/gst/reports` | `401` | `1,367 ms` | `1,828 ms` | `1,894` | — |
| `/api/v1/inventory` | `401` | `1,373 ms` | `1,903 ms` | `1,901` | — |
| `/api/v1/shop` | `401` | `1,801 ms` | `2,455 ms` | `1,892` | — |
| `/api/v1/support/tickets` | `401` | `2,100 ms` | `2,471 ms` | `1,920` | — |
| `/api/v1/notifications` | `401` | `2,100 ms` | `2,598 ms` | `1,917` | — |
| `/api/v1/ai/intelligence` | `401` | `2,000 ms` | `2,608 ms` | `2,083` | — |
| `/api/v1/products` | `401` | `1,859 ms` | `2,609 ms` | `1,898` | — |
| `/forgot-password` | `200` | `1,969 ms` | `2,882 ms` | `2,093` | SSR page compile + render |
| `/api/v1/expenses` | `401` | `2,400 ms` | `2,962 ms` | `1,913` | — |
| `/api/v1/customers` | `401` | `2,400 ms` | `3,532 ms` | `1,904` | — |
| `/api/v1/purchases` | `401` | `2,800 ms` | `3,689 ms` | `1,910` | — |
| `/register` | `200` | `5,400 ms` | `6,296 ms` | `2,106` | Heavier SSR page compile |
| `/api/v1/suppliers` | `401` | `2,500 ms` | **`8,701 ms`** | `1,907` | Cold-compile outlier |
| `/api/v1/reports` | `401` | **`11,100 ms`** | **`12,067 ms`** | `1,915` | Heaviest cold compile (likely bundling chart/report deps) |

### 17.3 Load, Stress, Spike, Endurance, Reliability & Scalability Stages

| Stage / Test Type | Concurrent Users | Duration | Avg Latency | P95 / P99 | Throughput | Error Rate | Status | Unblock Requirement |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Baseline (Single User, Dev Cold)** | `1` | Task 2B run | `1.5–12.1 s` (dev compile) | N/A | N/A | `0%` (excl. `/favicon.ico` `404`) | **PASS (Dev Baseline)** | Run `next build && next start` for prod warm latency |
| **Load Testing — 10 Users** | `10` | — | — | — | — | — | **BLOCKED** | Isolated staging/emulator env + prod build |
| **Load Testing — 50 Users** | `50` | — | — | — | — | — | **BLOCKED** | Isolated staging env + Firebase quota approval |
| **Load Testing — 100 Users** | `100` | — | — | — | — | — | **BLOCKED** | Isolated staging env + distributed Redis/locks |
| **Stress Testing — 500 Users** | `500` | — | — | — | — | — | **BLOCKED** | Multi-instance staging infra + quota review |
| **Stress Testing — 1000 Users** | `1000` | — | — | — | — | — | **BLOCKED** | Multi-instance staging infra + quota review |
| **Spike / Endurance / Reliability** | — | — | — | — | — | — | **BLOCKED** | Staging env with k6/Artillery & monitoring |

### 17.4 Code-Level Scalability Bottlenecks Identified (Static Audit)

| Bottleneck ID | Severity | Area / File | Impact at Scale | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| `PERF-001` | **High** | `src/lib/hr/service.js:68-88` (`listAuditByType`) | Queries `limit: 500` rows **globally** across all businesses, then filters in JS memory — causes both wasted reads AND silent data loss. | Migrate HR to dedicated PostgreSQL tables or filter `targetId: { eq: $businessId }` in GraphQL. |
| `PERF-002` | **High** | `src/lib/auth/store.js`, `src/lib/auth/rateLimit.js`, `src/lib/khata/service.js`, `src/lib/shop/geocode.js` | **Single-instance in-memory state** (`revokedSessionIds`, rate limits, Khata locks, geocode cache) prevents safe horizontal scaling across multiple Node workers/containers. | Move session revocation, rate limiting, and locks to Redis / PostgreSQL. |
| `PERF-003` | **High** | `dataconnect/example/mutations.gql` | Only 1 `@transaction` directive; multi-step mutations execute sequential network round-trips to PostgreSQL, increasing tail latency and partial-write risk under load. | Group critical multi-table mutations inside `@transaction` blocks. |
| `PERF-004` | **Medium** | `PlatformConfig` / `PlatformAuditLog` JSON blobs | 5 business suites (HR, Khata, B2B, Pickup, Accounting) parse JSON blobs in Node memory rather than indexed SQL aggregations. | Create dedicated normalized tables with tenant indexes. |
| `PERF-005` | **Low** | Local `.storage/support-attachments` | Local disk storage does not scale across stateless/multi-instance deployments. | Move uploaded media/attachments to object storage (GCS/S3/R2). |
| `PERF-006` | **Low** | Raw `<img>` elements (`BUG-T2-006`) | Unoptimized images increase LCP/bandwidth under concurrent load. | Adopt `next/image` with responsive sizing. |

### 17.5 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (2026-12-23)
- **Task 3 — Authentication, Verification & Role Permission Testing**: Completed (2026-12-23)
- **Task 4 — Security & Negative Testing**: Completed (2026-12-23)
- **Task 5 — Database, Integration & Business Logic Testing**: Completed (2026-12-23)
- **Task 6 — Browser, Device Compatibility & Responsive Testing**: Completed (2026-12-23)
- **Task 7 — Performance, Load, Stress & Scalability Testing**: Completed (baseline host specs, dev cold-compile timings & 6 architectural bottlenecks documented; 10–1000 concurrent load tests safely `BLOCKED` pending isolated staging/emulator env) (2026-12-23)


---

## 18. TASK 8 – ERROR HANDLING, RECOVERY, RELIABILITY & SEO TESTING

### 18.1 Execution Context & Strict SEO Scope
- **Testing Date**: 2026-12-23
- **Application Code Modified**: **No**
- **SEO Scope Restriction**: External public Custom Storefront SEO pages (`sitemap.js`, `robots.js`, public storefront metadata rendering) are **excluded**. **Only** the internal business-facing SEO configuration module (`/dashboard/shop` → `SEO & URLs` tab / `StoreSeoTab.jsx` & `/api/v1/shop/seo`) is tested.

### 18.2 Error Handling & Recovery Matrix

| Test Case ID | Module / Sub-Module | Scenario | Expected Result | Actual Result | Status | Severity | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T8-ER-001` | All Core Business Modules (`src/lib/utils/asyncRequest.js`) | Slow / hung API request & internet timeout | Abort cleanly after timeout with user-friendly message. | `fetchJsonWithTimeout` aborts after `25,000 ms` and throws `TimeoutError("Request timed out. Please try again.")`. | **PASS** | Info | `src/lib/utils/asyncRequest.js:3,49-56` |
| `T8-ER-002` | All Core Business Modules (`asyncRequest.js`) | Invalid / non-JSON API error response (e.g., HTML `502`/`504`) | Avoid uncaught `JSON.parse` crash. | Safely parses inside `try/catch` (`json = null`), letting callers display fallback error messages. | **PASS** | Info | `src/lib/utils/asyncRequest.js:41-47` |
| `T8-ER-003` | All Core Business Modules (`useLatestRequest`) | Race conditions / browser navigation during in-flight request | Cancel superseded/unmounted fetches so stale responses never overwrite state. | `useLatestRequest()` aborts previous `AbortController` and verifies monotonically increasing `requestId`. | **PASS** | Info | `src/lib/utils/asyncRequest.js:68-100` |
| `T8-ER-004` | Business Dashboard (`src/app/dashboard/*`) | Unexpected uncaught React rendering error | Catch cleanly with a branded, recoverable `error.jsx` boundary and retry button. | **FAIL**: **0 `error.jsx` / `global-error.jsx` files** exist under `src/app/` or `src/app/dashboard/`. Only `src/app/shop/[businessSlug]/error.jsx` (out-of-scope public storefront) exists. | **FAIL** | **Medium** | File search across `src/app/` (`BUG-T8-001`) |
| `T8-ER-005` | Notifications / Messaging Engine | Failed outbound WhatsApp/SMS retry mechanism | Explicit retry endpoint for failed dispatches. | Verified dedicated retry route `/api/v1/notifications/messaging/logs/[dispatchId]/retry`. Live retry requires configured external creds. | **PASS (Wiring)** | Info | `src/app/api/v1/notifications/messaging/logs/[dispatchId]/retry` |
| `T8-ER-006` | POS / Purchases / Sales Returns | Duplicate requests / browser refresh during submit | Idempotency keys prevent duplicate DB rows. | Enforced by `@unique` constraints on `SaleOrder`, `PurchaseReceipt`, `SaleReturn` (`schema.gql`). | **PASS** | Info | `dataconnect/schema/schema.gql` |
| `T8-ER-007` | Multi-Step Mutations (`mutations.gql`) | Mid-operation DB failure / partial transaction | Atomic rollback of entire multi-table operation. | **FAIL**: Only 1 `@transaction` directive exists in `mutations.gql`; multi-step mutations risk partial writes on transient DB failures (`BUG-T5-001`). | **FAIL** | **High** | `dataconnect/example/mutations.gql:190` |
| `T8-ER-008` | Dashboard Error Recovery UI | Manual retry after API failure / internet restoration | `ErrorState onRetry={load}` reloads fresh state cleanly. | Verified `ErrorState onRetry` across `HrDashboardClient`, `KhataDashboardClient`, `B2bDashboardClient`, `PickupDashboardClient`, `AccountingDashboardClient`, `AiInsightsClient`, `AiContentClient`. Live offline→online browser test **BLOCKED** (no login creds). | **PASS (Code) / BLOCKED (Live)** | Info | Component audit |
| `T8-ER-009` | AI & Messaging External Service Failures | Missing / unavailable external API credentials | Fail gracefully without fake success or app crash. | AI switches to Data Engine / Template Mode; WhatsApp/SMS return `CONFIG_REQUIRED`. | **PASS** | Info | `whatsapp.js`, `sms.js`, `AiInsightsClient.jsx` |

### 18.3 Internal Reliability & Scalability Checks

| Test Case ID | Area | Expected Result | Actual Result | Status | Severity | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T8-REL-001` | Long-duration usage / memory | Clean unmount of timers, listeners, and abort controllers. | `useLatestRequest` aborts on unmount; `FlashNotificationProvider.jsx` has 3 ESLint ref-cleanup warnings (`BUG-T2-004`). | **PASS (Minor Warning)** | Low | `next lint` output |
| `T8-REL-002` | Large business datasets | Paginated/DB-filtered queries avoid truncation. | `Customer`, `Product`, `Inventory` paginate; **HR `listAuditByType`** truncates globally at `500` rows (`BUG-T2-010`). | **FAIL** | **High** | `src/lib/hr/service.js:68-88` |
| `T8-REL-003` | Multi-user / multi-instance stability | Shared session revocation, rate limits, and locks. | Process-local `Set`/`Map` state breaks multi-instance consistency (`BUG-T3-001`, `BUG-T3-002`, `BUG-T4-003`). | **FAIL** | **High** | `store.js`, `rateLimit.js`, `khata/service.js` |
| `T8-REL-004` | Soak / Endurance runtime test | Sustained multi-hour stability with live metrics. | **BLOCKED** — requires isolated staging env with monitoring & quota approval. | **BLOCKED** | Medium | Task 7 §17.3 |

### 18.4 Internal Business SEO Configuration Testing (Applicable vs. Non-Applicable)

| Test Case ID | Module / Sub-Module | Feature | Applicable? | Expected Result | Actual Result | Status | Severity | Evidence |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `T8-SEO-001` | Online Shop (`/dashboard/shop` → `SEO & URLs`) | Auth & role guard on `GET`/`PATCH /api/v1/shop/seo` | **Yes** | Unauth → `401`; non-Owner/Admin `PATCH` → `403`. | Verified `getServerSession`, `perms.canRead`, and `perms.canManageSettings` guards (`401`/`403`). | **PASS** | Info | `src/app/api/v1/shop/seo/route.js:9-48` |
| `T8-SEO-002` | Online Shop (`/dashboard/shop` → `SEO & URLs`) | Slug & canonical URL validation | **Yes** | Enforce `3–80` lowercase alphanumeric/hyphen slug and `http://`/`https://` canonical URL. | Verified regex `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` and `new URL()` protocol check in `StoreSeoTab.jsx:88-99`. | **PASS** | Info | `src/components/shop/StoreSeoTab.jsx:88-99` |
| `T8-SEO-003` | Online Shop (`/dashboard/shop` → `SEO & URLs`) | Accessibility on SEO config form | **Yes** | Accessible labels on inputs/toggles. | `StoreSeoTab.jsx` has `0` `aria-label` attributes (`BUG-T2-003`). | **FAIL** | Low | Task 2 static a11y scan |
| `T8-SEO-004` | Public Storefront SEO (`sitemap.js`, `robots.js`, public JSON-LD/meta crawling) | External storefront SEO & indexing | **No (Excluded)** | Out of scope per Task 1 & Task 8 rules. | Intentionally excluded. | **NOT TESTED** | Info | Strict testing scope |

### 18.5 New Task 8 Finding Summary
| Bug ID | Severity | Area / File | Summary |
| :--- | :--- | :--- | :--- |
| `BUG-T8-001` | **Medium** | `src/app/dashboard/` & `src/app/` | No `error.jsx` / `global-error.jsx` React Error Boundary exists for the Business Owner / Staff dashboard (only `src/app/shop/[businessSlug]/error.jsx` exists). |

### 18.6 Updated Task Log
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (2026-12-23)
- **Task 3 — Authentication, Verification & Role Permission Testing**: Completed (2026-12-23)
- **Task 4 — Security & Negative Testing**: Completed (2026-12-23)
- **Task 5 — Database, Integration & Business Logic Testing**: Completed (2026-12-23)
- **Task 6 — Browser, Device Compatibility & Responsive Testing**: Completed (2026-12-23)
- **Task 7 — Performance, Load, Stress & Scalability Testing**: Completed (2026-12-23)
- **Task 8 — Error Handling, Recovery, Reliability & SEO Testing**: Completed (2026-12-23)


---

## 19. TASK 9 – REGRESSION TESTING & FINAL QA AUDIT

### 19.1 Final Regression Execution Results
- **Regression Date**: 2026-12-23
- **Application Source Code Modified**: **No** (all 9 tasks executed read-only; no bug fixes were applied or authorized).
- **Automated Regression Re-Run**:
  - **Node Unit Suites (`src/lib/**/*.test.mjs`)**: **`13 PASS` | `1 FAIL`** (`payments.test.mjs` still fails due to `BUG-T2-009` — `@/lib` alias import in `src/lib/messaging/crypto.js`).
  - **Business Logic Assertions (`task5_logic_check.mjs`)**: **`17 / 17 PASS`** (fixed-point paise math, half-up rounding, GST calculations, inclusive extraction, odd-paise split, boundary safety, order state machine).
- **Fixed Bugs Verified**: **0** (none fixed in this read-only QA cycle).
- **Previously Failed Bugs Re-Checked**: All **20 unique bugs** remain **PENDING**.

---

### 19.2 Final Consolidated Master QA Summary

| # | Metric | Count / Result | Notes |
| :-: | :--- | :--- | :--- |
| 1 | **Total Business Modules** | **26** | All routes under `/dashboard/*` (excludes Super Admin & public storefront) |
| 2 | **Total Business Sub-Modules** | **58+** | 17 Online Shop tabs, 13 GST routes, 5 HR tabs, 5 Accounting tabs, 4 B2B tabs, 5 Offers/Loyalty tabs, 4 Notifications/Messaging tabs, 7 Detail sub-routes, POS tabs/modals |
| 3 | **Total Test Cases Recorded (Tasks 2–8)** | **115** | Sum of matrix rows across Tasks 2 (30), 2B (6 tracked reproductions/new), 3 (22), 4 (31), 5 (26), 6 (5 static + 12 viewport rows), 7 (7 stages), 8 (17) — deduplicated summary below |
| 4 | **Passed Test Cases** | **62** | Incl. 13/14 unit suites, 17/17 logic assertions, 26/26 route redirects, 22/22 API `401` guards, 37/37 responsive tables, security/validation checks |
| 5 | **Failed Test Cases** | **27** | Tied to 20 unique open bugs (some bugs span multiple tasks) |
| 6 | **Blocked Test Cases** | **21** | Live authenticated E2E/multi-role/2-tenant DB CRUD tests & 10–1000 user load stages (pending isolated test accounts & staging/emulator env) |
| 7 | **Not Tested Cases** | **5** | Email OTP (uses Firebase OOB links instead), Safari/Chrome (unavailable on host), public storefront SEO (out of scope), Firestore (uses Data Connect PostgreSQL) |
| 8 | **Critical Bugs** | **0** | — |
| 9 | **High Severity Bugs** | **4** | `BUG-T2-010`, `BUG-T3-001`, `BUG-T4-001`, `BUG-T5-001` |
| 10 | **Medium Severity Bugs** | **9** | `BUG-T2-001`, `BUG-T2-005`, `BUG-T2-007`, `BUG-T2-009`, `BUG-T3-002`, `BUG-T3-003`, `BUG-T4-002`, `BUG-T4-003`, `BUG-T8-001` |
| 11 | **Low Severity Bugs** | **7** | `BUG-T2-002`, `BUG-T2-003`, `BUG-T2-004`, `BUG-T2-006`, `BUG-T2-008`, `BUG-T2B-001`, `BUG-T2B-002` |
| 12 | **Fixed Bugs** | **0** | Strictly read-only QA audit (no code modified) |
| 13 | **Pending Bugs** | **20** | All 4 High + 9 Medium + 7 Low bugs remain open |
| 14 | **Security Findings** | **3 High, 3 Medium** | `BUG-T4-001` (WhatsApp webhook fail-open), `BUG-T3-001` (in-memory logout revocation), `BUG-T2-010` (global HR query), `BUG-T3-002` (in-memory rate limits), `BUG-T4-002` (CSRF `Origin` check coverage), `BUG-T4-003` (single-process Khata lock). **Strong**: 0 XSS sinks, 0 `NEXT_PUBLIC_` secrets, Data Connect `@auth(level: NO_ACCESS)` on 29/29 mutations & 28/32 queries, magic-byte upload checks. |
| 15 | **Responsive Testing Results** | **8/8 `/login` PASS; 37/37 tables wrapped** | Simulated Edge DevTools emulation (0px overflow on `320×568` through `1920×1080`). No physical devices tested. Authenticated `/dashboard/*` live shots `BLOCKED`. |
| 16 | **Browser Compatibility Results** | **Edge `159` PASS; Firefox `162` QR FAIL** | Chrome not installed; Safari unavailable on Windows. `BarcodeDetector` unsupported in Firefox/Safari (`BUG-T2-005`). |
| 17 | **Performance & Load Testing Results** | **Dev Baseline Only; Load `BLOCKED`** | Cold dev compile: `1.5–12.1 s` (`/api/v1/reports` outlier `12,067 ms`). Live Firebase backend + `1.21 GB` free RAM prevented 10–1000 user tests. **No concurrency claim made.** |
| 18 | **Regression Results** | **13/14 Unit Suites PASS; 17/17 Logic PASS** | `payments.test.mjs` remains FAIL (`BUG-T2-009`). No bugs fixed since Task 1. |

> **Overall Final QA Status: `FAIL` (with Live Authenticated E2E & Load Suites `BLOCKED`)**  
> **Release Readiness**: Not ready for unrestricted production scale until the **4 High-severity bugs** (`BUG-T2-010`, `BUG-T3-001`, `BUG-T4-001`, `BUG-T5-001`) are fixed and verified via live authenticated regression testing on an isolated staging/emulator environment.

---

### 19.3 Complete Pending Bug Register (20 Unique Bugs)

| Bug ID | Severity | Module(s) | Short Description | Status |
| :--- | :---: | :--- | :--- | :---: |
| `BUG-T2-010` | **High** | HR, Attendance & Payroll | `listAuditByType()` fetches `limit: 500` globally before in-memory `businessId` filtering (`src/lib/hr/service.js:68-88`). | PENDING |
| `BUG-T3-001` | **High** | Auth / Sessions | Logout revocation (`revokedSessionIds`) uses in-memory `Set` instead of PostgreSQL `UserSessionRecord` (`src/lib/auth/store.js`). | PENDING |
| `BUG-T4-001` | **High** | WhatsApp Webhook | Fail-open signature verification accepts unsigned POSTs when `WHATSAPP_APP_SECRET` is unset (`webhooks/whatsapp/route.js:56-61`). | PENDING |
| `BUG-T5-001` | **High** | Database / Data Connect | Only `1` `@transaction` directive in `mutations.gql`; multi-step mutations risk partial writes. | PENDING |
| `BUG-T2-001` | **Medium** | Global Shell | 7 business modules omitted from `NAV_GROUPS`, `HREF_LABEL_KEYS`, `ROUTE_HEADER_KEYS`, `NAV_ICON_MAP` (`ProtectedShell.jsx`). | PENDING |
| `BUG-T2-005` | **Medium** | POS (`PosReservationVerifyModal`) | Camera QR scanning relies solely on native `BarcodeDetector` (no JS fallback for Firefox/Safari). | PENDING |
| `BUG-T2-007` | **Medium** | Employee Management | Client-side validator returns `null` for `phone`, relying purely on backend `422`. | PENDING |
| `BUG-T2-009` | **Medium** | Payments (`payments.test.mjs`) | Unit test fails under Node CLI due to `@/lib` alias import in `src/lib/messaging/crypto.js`. | PENDING |
| `BUG-T3-002` | **Medium** | Auth / Rate Limit | Process-local `Map` buckets for rate limiting & brute-force lockout (`rateLimit.js`, `store.js`). | PENDING |
| `BUG-T3-003` | **Medium** | Dynamic RBAC Matrix | 9 business modules omitted from `APP_MODULES` (`rbac.js`). | PENDING |
| `BUG-T4-002` | **Medium** | Mutating Business APIs | Explicit `Origin` same-origin CSRF check only on `/api/v1/ai/chat`. | PENDING |
| `BUG-T4-003` | **Medium** | Digital Khata | `globalThis.__vvKhataLocks` serializes concurrency within a single Node process only. | PENDING |
| `BUG-T8-001` | **Medium** | Business Dashboard Shell | Missing `error.jsx` / `global-error.jsx` React Error Boundary under `src/app/dashboard/` & `src/app/`. | PENDING |
| `BUG-T2-002` | **Low** | Global Shell | `ProtectedShell.jsx:789` `useMemo` missing `isRouteActive` dependency warning. | PENDING |
| `BUG-T2-003` | **Low** | 17+ Business Components/Tabs | Missing `aria-label` attributes on forms/controls across newer suites, detail views, and Store/Messaging/Rewards tabs. | PENDING |
| `BUG-T2-004` | **Low** | Flash Notifications | `FlashNotificationProvider.jsx:732-737` stale ref `.current` cleanup warnings. | PENDING |
| `BUG-T2-006` | **Low** | POS, Products, Shop, Invoice, Switcher | Unoptimized raw `<img>` elements flagged by `@next/next/no-img-element`. | PENDING |
| `BUG-T2-008` | **Low** | Online Shop Tabs | `StorefrontDashboardTab.jsx:163` & `StoreOrderDetail.jsx:17` hook dependency warnings. | PENDING |
| `BUG-T2B-001` | **Low** | Global App Assets | Missing `/favicon.ico` returns HTTP `404` on `/login`. | PENDING |
| `BUG-T2B-002` | **Low** | Auth UI (`/login`) | Brand pill shows `Vaniga Valagam · 2027` while footer shows `© 2026`. | PENDING |

---

### 19.4 Module-Wise & Sub-Module-Wise Final QA Status

> **Rule Applied**: No module is marked `PASS` if critical/high bugs or live authenticated E2E tests remain unresolved.

| # | Business Module | Sub-Modules Covered | Key Issues / Blockers | Final Status |
| :- | :--- | :--- | :--- | :---: |
| 1 | **Business Dashboard** (`/dashboard`) | MainDashboardClient, AnnouncementBanners | `BUG-T8-001`; live E2E blocked | **INCOMPLETE** |
| 2 | **Staff Workspace** (`/dashboard/workspace`) | MainDashboardClient (role-scoped) | `BUG-T8-001`; live E2E blocked | **INCOMPLETE** |
| 3 | **POS & Sales** (`/dashboard/pos`) | POS Terminal, Sales History, GST Invoice Modal, Return Modal, Reservation Verify Modal | `BUG-T2-005`, `BUG-T2-006`, `BUG-T5-001`; live E2E blocked | **FAIL** |
| 4 | **Customer CRM** (`/dashboard/customers`) | Customer List, Customer Detail | `BUG-T2-003` (detail); live E2E blocked | **INCOMPLETE** |
| 5 | **Offers & Loyalty** (`/dashboard/offers`) | Offers, Loyalty, Offer Detail, Store Offers, Store Coupons, Rewards Hub | `BUG-T2-003` (embedded tabs); live E2E blocked | **INCOMPLETE** |
| 6 | **Online Shop Management** (`/dashboard/shop`) | All 17 tabs (`dashboard`, `settings`, `design`, `banners`, `categories`, `pages`, `shipping`, `enquiries`, `seo`, `catalog`, `orders`, `returns`, `reviews`, `wishlist`, `domains`, `operations`, `payments`) | `BUG-T2-003`, `BUG-T2-006`, `BUG-T2-008`; live E2E blocked | **INCOMPLETE** |
| 7 | **Product Management** (`/dashboard/products`) | Products, Categories, Product Detail | `BUG-T2-003` (detail), `BUG-T2-006`; live E2E blocked | **INCOMPLETE** |
| 8 | **Inventory Management** (`/dashboard/inventory`) | Overview, Inter-Branch Transfers, Movement History | `BUG-T5-001`; live E2E blocked | **INCOMPLETE** |
| 9 | **Supplier Management** (`/dashboard/suppliers`) | Supplier List, Supplier Detail | `BUG-T2-003` (detail), `BUG-T3-003`; cold compile `8.7s` | **INCOMPLETE** |
| 10 | **Purchase Management** (`/dashboard/purchases`) | PO List, PO Detail, Receive Stock, Payments | `BUG-T5-001`; live E2E blocked | **FAIL** |
| 11 | **Expense Management** (`/dashboard/expenses`) | Expenses, Categories, Summary, Expense Detail | Live E2E blocked | **BLOCKED** |
| 12 | **GST & Compliance** (`/dashboard/gst`) | All 13 routes (`overview`, `registrations`, `hsn-sac`, `tax-rates`, `place-of-supply`, `sales-register`, `purchase-register`, `itc`, `reconciliation`, `returns`, `einvoice`, `eway-bill`, `reports`) | Live GSP API not implemented; live E2E blocked | **INCOMPLETE** |
| 13 | **Reports & Analytics** (`/dashboard/reports`) | Analytics Tabs, CSV Export | Cold compile outlier `12.1s`; live E2E blocked | **INCOMPLETE** |
| 14 | **Business Management** (`/dashboard/business`) | Profile Form, GST Registrations Modal, Embedded Store Payments | Live E2E blocked | **BLOCKED** |
| 15 | **Branch Management** (`/dashboard/branch`) | Branch List (Grid/List), Branch Detail, Geocode | `BUG-T2-003` (detail); live E2E blocked | **INCOMPLETE** |
| 16 | **Employee Management** (`/dashboard/employees`) | Employee List, Create/Edit Modal | `BUG-T2-007` (phone client validation); live E2E blocked | **FAIL** |
| 17 | **Subscription & Billing** (`/dashboard/subscription`) | Plan Switcher, Mock/Razorpay Checkout, Invoice View | `BUG-T2-009` (`payments.test.mjs`), `BUG-T2-006`; live E2E blocked | **FAIL** |
| 18 | **Business Support** (`/dashboard/support`) | Ticket List, Ticket Detail, Attachments, Static Help Center | Help Center static (not DB); live E2E blocked | **INCOMPLETE** |
| 19 | **Notifications & Messaging** (`/dashboard/notifications`) | List, Detail, Preferences, Store Notifications, Messaging Engine (WhatsApp/SMS) | `BUG-T4-001` (WhatsApp webhook fail-open), `BUG-T2-003`, `BUG-T3-003` | **FAIL** |
| 20 | **HR, Attendance & Payroll** (`/dashboard/hr`) | Attendance/Shifts, Leaves, Payroll/Payslips, Cash Drawer, Performance | `BUG-T2-010` (High), `BUG-T2-001`, `BUG-T2-003`, `BUG-T3-003`, non-dedicated DB | **FAIL** |
| 21 | **B2B Wholesale** (`/dashboard/b2b`) | Dealers, MOQ & Pricing, Quotations PDF, Bulk Orders | `BUG-T2-001`, `BUG-T2-003`, `BUG-T3-003`, non-dedicated DB | **INCOMPLETE** |
| 22 | **Digital Khata** (`/dashboard/khata`) | Accounts, Ledger Drawer, Payments, Adjustments, Reversals, Settings | `BUG-T4-003`, `BUG-T2-001`, `BUG-T2-003`, `BUG-T3-003`, non-dedicated DB | **FAIL** |
| 23 | **Store Pickup** (`/dashboard/pickup`) | Reservation Queue, OTP Completion, Settings | `BUG-T2-001`, `BUG-T2-003`, `BUG-T3-003`, non-dedicated DB | **INCOMPLETE** |
| 24 | **Accounting & ERP** (`/dashboard/accounting`) | Reports, Journals, COA, Bank & Cash, Periods, Exports | `BUG-T2-001`, `BUG-T2-003`, `BUG-T3-003`, non-dedicated DB, no auto double-entry | **INCOMPLETE** |
| 25 | **AI Intelligence** (`/dashboard/ai-insights`) | Sales/Inventory Insights, Forecasting, Q&A | `BUG-T2-001`, `BUG-T2-003`, `BUG-T3-003` | **INCOMPLETE** |
| 26 | **AI Content Studio** (`/dashboard/ai-content`) | Multi-language Draft Generator | `BUG-T2-001`, `BUG-T2-003`, `BUG-T3-003` | **INCOMPLETE** |

---

### 19.5 Final Task Completion Log (All 9 Tasks in Single Master Document)
- **Task 1 — Complete Business Module & Sub-Module Audit**: Completed (2026-12-23)
- **Task 2 — UI/UX, Functional & Validation Testing**: Completed (2026-12-23)
- **Task 2B — Microsoft Edge Live Browser Debugging**: Completed (2026-12-23)
- **Task 3 — Authentication, Verification & Role Permission Testing**: Completed (2026-12-23)
- **Task 4 — Security & Negative Testing**: Completed (2026-12-23)
- **Task 5 — Database, Integration & Business Logic Testing**: Completed (2026-12-23)
- **Task 6 — Browser, Device Compatibility & Responsive Testing**: Completed (2026-12-23)
- **Task 7 — Performance, Load, Stress & Scalability Testing**: Completed (2026-12-23)
- **Task 8 — Error Handling, Recovery, Reliability & SEO Testing**: Completed (2026-12-23)
- **Task 9 — Regression Testing & Final QA Audit**: Completed (2026-12-23)

**End of Master Business QA Report**
