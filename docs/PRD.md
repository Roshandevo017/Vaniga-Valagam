# Vaniga Valagam – Product Requirements Document (PRD)

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [DEFINE-SYSTEM.md](file:///d:/vaniga%20valagam/docs/DEFINE-SYSTEM.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), [PAYMENT-FLOW.md](file:///d:/vaniga%20valagam/docs/PAYMENT-FLOW.md), [DEPLOYMENT.md](file:///d:/vaniga%20valagam/docs/DEPLOYMENT.md)

---

## 1. Project Overview and Vision

### Overview
**Vaniga Valagam** is a multi-tenant SaaS **CRM & Retail Management System** built to unify customer relationship management, retail catalog administration, branch-level inventory control, supplier procurement, Point-of-Sale (POS) billing, invoicing, expense tracking, and analytics in a single web platform.

### Vision
To empower small, growing, and multi-branch retail businesses with enterprise-grade operational visibility, zero-leakage multi-tenant security, and fast, intuitive POS and CRM workflows without the complexity of stitching together disconnected tools.

---

## 2. Business Problems and Solutions

| Business Problem | Vaniga Valagam Solution |
| :--- | :--- |
| **Disconnected CRM & POS tools** lead to lost customer history and missed repeat sales. | Unified `customers`, `leads`, `deals`, and `sales` linked under one tenant profile. |
| **Inventory overselling & untracked shrinkage** across branches. | Atomic PostgreSQL `@transaction` stock deductions via Firebase Data Connect and an immutable `inventory_ledger`. |
| **Lack of branch-level accountability** for stock, cash, and expenses. | Strict `branch_id` partitioning for inventory, sales, invoices, payments, purchases, and expenses. |
| **Manual procurement & delayed restocking** cause frequent stockouts. | Automated low-stock alerts (`reorder_level`), supplier management, and atomic Purchase Order receiving. |
| **Insecure or ad-hoc multi-store access** for staff. | Role-Based Access Control (RBAC) paired with explicit user-to-branch assignments. |

---

## 3. Project Objectives

1. **Unified Operations:** Consolidate CRM, Retail Catalog, Inventory, Purchasing, POS/Invoicing, Expenses, and Reporting in one Next.js application.
2. **Strict Multi-Tenant & Branch Isolation:** Guarantee zero cross-tenant data leakage (`business_id`) and enforce branch-level operational boundaries (`branch_id`).
3. **ACID Data Integrity:** Prevent negative stock, duplicate payments, and orphaned financial records using Firebase Data Connect `@transaction` operations on PostgreSQL.
4. **Role-Aligned Governance:** Align software permissions (`PLATFORM_ADMIN`, `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `INVENTORY_MANAGER`, `ACCOUNTANT`) with organizational responsibilities.
5. **Scalable SaaS Monetization:** Support `FREE`, `BASIC`, and `PREMIUM` subscription tiers with monthly and annual billing cycles.

---

## 4. Target Users

- **SaaS Platform Administrators (`PLATFORM_ADMIN`):** Manage tenant onboarding, subscriptions, and platform health.
- **Business Owners (`TENANT_ADMIN`):** Configure company settings, branches, staff roles, pricing, and review consolidated analytics.
- **Branch / Store Managers (`STORE_MANAGER`):** Oversee daily store operations, local staff, stock audits, refunds, and branch performance.
- **Sales & CRM Associates (`SALES_ASSOCIATE`):** Manage leads, deals, customer interactions, and process POS orders/payments.
- **Inventory & Purchase Managers (`INVENTORY_MANAGER`):** Maintain product catalogs, suppliers, purchase orders, stock adjustments, and inter-branch transfers.
- **Accountants / Finance Officers (`ACCOUNTANT`):** Reconcile payments, invoices, refunds, branch expenses, and financial reports.

---

## 5. Functional Requirements

### 5.1 Authentication & Access Control
- **FR-01:** Users must authenticate via verified tokens/sessions before accessing any protected route or `/api/v1/*` endpoint.
- **FR-02:** Every API request must enforce RBAC permissions and validate `business_id` and assigned `branch_id`(s) server-side.

### 5.2 Multi-Branch & Employee Management
- **FR-03:** `TENANT_ADMIN` must be able to create, update, and deactivate branches within their subscription plan's `max_branches` quota.
- **FR-04:** `TENANT_ADMIN` must be able to invite users, assign roles (`user_roles`), assign branch access (`user_branches`), and link HR `employees` profiles.

### 5.3 CRM & Sales Pipeline
- **FR-05:** Sales staff must be able to create, search, segment (`RETAIL`, `WHOLESALE`, `VIP`), and update customer profiles.
- **FR-06:** Sales staff must be able to manage leads (`NEW` → `CONTACTED` → `QUALIFIED` → `CONVERTED` / `LOST`), pipeline deals, and customer interaction logs.

### 5.4 Retail Catalog & Inventory
- **FR-07:** Authorized users must be able to manage hierarchical categories and products with tenant-unique SKUs, pricing, tax rates, and `reorder_level`.
- **FR-08:** Inventory must be tracked per `(branch_id, product_id)` with non-negative `quantity_on_hand` and `reserved_quantity`.
- **FR-09:** All stock changes (sales, PO receipts, adjustments, inter-branch transfers) must append an immutable `inventory_ledger` record.

### 5.5 Suppliers & Purchase Orders
- **FR-10:** Authorized users must be able to manage suppliers and create Purchase Orders (`DRAFT`, `ORDERED`, `RECEIVED`, `CANCELLED`).
- **FR-11:** Receiving a Purchase Order must atomically increment the receiving branch's `inventory` and record `PURCHASE_RECEIPT` ledger entries.

### 5.6 POS, Orders, Invoices & Payments
- **FR-12:** POS and order creation must validate stock availability, snapshot product pricing/tax, deduct `inventory`, and generate a 1:1 `invoices` record atomically.
- **FR-13:** Payments (`CASH`, `CARD`, `UPI`, `BANK_TRANSFER`) and refunds must support partial/split settlement, enforce `Idempotency-Key`, and update `sales.payment_status` and `invoices.status`.

### 5.7 Expenses, Notifications & Reporting
- **FR-14:** Branch expenses must be recorded by category, amount, date, and branch.
- **FR-15:** Users must receive targeted in-app notifications (e.g., low-stock alerts, PO receipts) with read/unread state.
- **FR-16:** Authorized roles must be able to view paginated/filtered reports for sales summaries, inventory valuation, and CRM pipeline metrics.

---

## 6. Non-Functional Requirements

- **Security:** HTTPS/TLS 1.2+ in transit; parameterized queries via Firebase Data Connect (SQL injection prevention); zero raw card storage; sanitized production errors; audit logging of state-changing actions.
- **Performance:** Paginated API responses (`limit <= 100`) backed by composite `(business_id, branch_id)` and time-series PostgreSQL indexes.
- **Reliability & Data Integrity:** ACID transactions for all multi-table retail/stock writes; automated daily PostgreSQL backups and Point-in-Time Recovery (PITR) in production.
- **Maintainability:** Strict adherence to the approved stack (Next.js, Tailwind CSS, Firebase Data Connect, PostgreSQL) and documented API/Schema contracts.
- **Governance:** Strict compliance with [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md) (no automatic git push or deployment without explicit user approval).

---

## 7. Complete Module Requirements

| Module | Core Capabilities |
| :--- | :--- |
| **SaaS & Subscriptions** | Business registration, plan selection (`FREE`, `BASIC`, `PREMIUM`), quota enforcement, renewals, upgrades/downgrades |
| **Branches & Employees** | Branch CRUD, unique branch codes, timezone/address config, employee profiles & branch assignment |
| **Users & RBAC** | User lifecycle, role assignments, branch-level access restrictions |
| **CRM** | Customers, loyalty points, tags, leads, deals, and interaction history |
| **Retail Catalog** | Categories, products, SKUs, barcodes, unit/cost pricing, tax rates, soft archival |
| **Inventory** | Branch stock levels, adjustments (`RESTOCK`, `DAMAGE`, `RETURN`, `AUDIT`), inter-branch transfers, ledger |
| **Suppliers & Purchases** | Supplier directory, PO creation, PO receiving into branch stock |
| **POS, Sales & Invoices** | Multi-channel orders (`POS`, `ONLINE`, `PHONE`), line-item discounts/taxes, 1:1 tax invoices |
| **Payments & Refunds** | Multi-method payments, split/partial payments, idempotent writes, full/partial refunds |
| **Expenses** | Branch-scoped operational expense tracking by category and date |
| **Notifications & Reports** | Low-stock & operational alerts; sales, inventory valuation, and CRM pipeline reports |

---

## 8. SaaS Business Model

Vaniga Valagam operates on a **tiered B2B SaaS subscription model** (detailed in [PAYMENT-FLOW.md](file:///d:/vaniga%20valagam/docs/PAYMENT-FLOW.md)):
- **Free (`FREE`):** Entry tier for single-branch micro-retailers (1 branch, up to 2 users, core POS & customer directory).
- **Basic (`BASIC`):** Paid monthly or annual tier for growing businesses (up to 3 branches, up to 10 users, full CRM, multi-branch inventory & POs).
- **Premium (`PREMIUM`):** Paid monthly or annual tier for multi-branch enterprises (custom/unlimited branches and users, inter-branch transfers, advanced consolidated analytics).
- **Quota Enforcement:** The backend enforces `max_branches` and `max_users` during branch/user creation and plan downgrades.

---

## 9. Multi-Tenant Architecture Requirements

- **Logical Isolation:** Every tenant-owned PostgreSQL table includes `business_id` (`NOT NULL`), and all Firebase Data Connect operations require server-resolved `businessId`.
- **Composite Uniqueness:** Business keys (`sku`, `code`, `order_number`, `invoice_number`, `phone`) are unique per `business_id`, allowing independent tenants to operate without naming collisions.
- **Branch Partitioning:** Operational stock, POS sales, invoices, payments, purchases, and expenses are further partitioned by `branch_id` while sharing tenant-wide catalog and customer definitions.

---

## 10. User Experience Requirements

- **Consistent Design System:** Built with **Tailwind CSS** using unified design tokens for typography, spacing, status badges, and accessible contrast.
- **Responsive Dual-Mode UI:**
  - **Back-Office Workspace:** Sidebar navigation, filterable/paginated data tables, KPI cards, and slide-over drawers/modals for CRM, Catalog, Inventory, and Reports.
  - **POS Checkout View:** Touch-friendly, high-contrast product grid, barcode/SKU quick search, live cart totals, and fast payment recording.
- **Clear Feedback:** Immediate inline form validation, loading skeletons, empty states, and actionable error messages aligned with `/api/v1/*` error codes.

---

## 11. Project Scope

### In-Scope
- Full-stack Next.js web application (UI + `/api/v1/*` backend).
- Tailwind CSS responsive design system.
- Firebase Data Connect schema, queries, mutations, and `@transaction` operations.
- PostgreSQL multi-tenant database with all 11 core modules.
- Gateway-agnostic SaaS subscription lifecycle and retail POS payment recording.

### Out-of-Scope
- Native iOS/Android mobile apps or offline-first local database syncing.
- Direct hardware driver integration for proprietary fiscal printers or payment terminals.
- Specific third-party payment gateway integration until a provider is explicitly selected.
- Full double-entry general ledger accounting or statutory government e-filing.

---

## 12. Future Enhancements

- **Payment Gateway Adapter:** Plug-in integration once a specific payment gateway is selected for automated online SaaS billing and customer payment links.
- **Customer Loyalty & Promotions Engine:** Automated points redemption, tiered discounts, and coupon campaigns.
- **Automated Reorder Suggestions:** Predictive Purchase Order drafting based on sales velocity and supplier lead times.
- **Export & Scheduled Digests:** Scheduled CSV/PDF financial summaries and automated email/SMS notifications.

---

## 13. Project Success Criteria

1. **Zero Cross-Tenant Leakage:** 100% of API endpoints and Data Connect operations enforce `business_id` and `branch_id` isolation in automated security tests.
2. **Transactional Accuracy:** 0 occurrences of negative inventory or duplicate payment records under concurrent POS checkout and retry scenarios.
3. **Complete Module Coverage:** All core CRM, Retail, Inventory, Purchasing, POS, Expense, Subscription, and Reporting workflows operate end-to-end against PostgreSQL.
4. **Production Readiness:** Clean Next.js build, validated PostgreSQL schema, passing test suites, and documented deployment/rollback procedures—released only upon explicit user approval.
