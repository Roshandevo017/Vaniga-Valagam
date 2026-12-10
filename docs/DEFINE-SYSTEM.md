# Vaniga Valagam – System Definition

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), [DEPLOYMENT.md](file:///d:/vaniga%20valagam/docs/DEPLOYMENT.md)

---

## 1. Complete System Definition

**Vaniga Valagam** is a cloud-based, multi-tenant Software-as-a-Service (SaaS) **Customer Relationship Management (CRM) and Retail Management System** designed for single-store and multi-branch retail businesses. It unifies customer engagement, sales pipeline tracking, product catalog management, branch-level inventory control, supplier procurement, Point-of-Sale (POS) billing, invoicing, expense tracking, and financial reporting inside a single integrated platform.

Built on **Next.js** (frontend and backend), **Tailwind CSS** (UI styling), **Firebase Data Connect** (typed data connectivity), and **PostgreSQL** (relational persistence), Vaniga Valagam enforces strict **business-level tenant isolation (`business_id`)** and **branch-level operational partitioning (`branch_id`)**.

---

## 2. System Purpose

The primary purpose of Vaniga Valagam is to eliminate fragmented spreadsheets and disconnected POS/CRM tools by providing retail businesses with:
- A **single source of truth** for customers, products, stock levels, sales, invoices, and expenses across all branches.
- **Real-time inventory accuracy** backed by atomic database transactions and immutable stock ledgers.
- **Role-based operational governance** that aligns software access with real-world retail and business responsibilities.
- **Multi-tenant SaaS scalability**, allowing independent businesses to operate securely on a shared platform without data leakage.

---

## 3. Core Business Functionality

1. **Multi-Tenant SaaS & Subscription Management:** Business onboarding, subscription plan tracking, seat/branch quota enforcement, and tenant-level currency/tax configuration.
2. **Multi-Branch Retail Operations:** Centralized product catalog and pricing paired with branch-isolated stock, POS sales, and expenses.
3. **CRM & Sales Pipeline:** Customer profiling, segmentation (`RETAIL`, `WHOLESALE`, `VIP`), loyalty tracking, lead capture, deal pipeline management, and interaction logging.
4. **Inventory & Stock Control:** Real-time stock on hand per branch, reserved stock tracking, audited stock adjustments, low-stock alerts, and atomic inter-branch stock transfers.
5. **Supplier & Purchase Management:** Vendor directory, Purchase Order (PO) lifecycle (`DRAFT` → `ORDERED` → `RECEIVED`), and automated stock replenishment upon goods receipt.
6. **POS, Invoicing & Payments:** Fast retail/POS order creation, tax and discount calculation, 1:1 tax invoice generation, multi-method payment recording (`CASH`, `CARD`, `UPI`, `BANK_TRANSFER`), and refunds.
7. **Financial & Expense Tracking:** Branch expense recording and consolidated sales, inventory valuation, and CRM conversion reporting.
8. **Notifications & Auditability:** User-targeted operational alerts and immutable audit trails for stock and financial events.

---

## 4. System Boundaries

```mermaid
flowchart LR
    ExtUser["Users (Owners, Managers, Associates, Accountants)"] --> System["Vaniga Valagam System (Next.js + Tailwind CSS)"]
    ExtAuth["Identity Provider (Authentication Tokens)"] --> System
    System --> DataLayer["Firebase Data Connect + PostgreSQL"]
    ExtPay["External Payment References (POS Terminal / UPI / Bank Ref)"] -.->|Manual / Reference Entry| System
```

### In-Scope (Inside System Boundary)
- Web-based back-office CRM, Inventory, Purchasing, Expense, and Reporting interfaces.
- Web-based POS billing, order management, invoice generation, and payment/refund recording.
- Server-side authentication verification, RBAC authorization, and multi-tenant/branch isolation.
- Relational persistence and ACID transaction management via Firebase Data Connect and PostgreSQL.

### Out-of-Scope (Outside System Boundary)
- Direct hardware driver control for proprietary fiscal printers, cash drawers, or barcode scanner firmware (relies on standard browser/OS input).
- Direct payment gateway card acquiring or bank settlement processing (the system records payment methods, amounts, and external reference numbers).
- Payroll disbursement, statutory tax filing submissions, and general-ledger accounting software replacement.
- Native offline-first mobile applications (the system operates as an online Next.js web application).

---

## 5. Application Components

| Component | Technology | Responsibility |
| :--- | :--- | :--- |
| **Web Frontend** | Next.js (App Router) + Tailwind CSS | Responsive UI for CRM, Catalog, Inventory, POS checkout, Reports, and Admin settings |
| **Backend API Layer** | Next.js Route Handlers (`/api/v1/*`) | Token verification, tenant/branch resolution, RBAC, input validation, idempotency, and response formatting |
| **Data Access Layer** | Firebase Data Connect | Strongly typed queries, mutations, and `@transaction` operations compiled to parameterized SQL |
| **Relational Database** | PostgreSQL | ACID-compliant multi-tenant storage with foreign keys, composite unique constraints, and indexes |

---

## 6. Module Descriptions

1. **SaaS Platform & Subscriptions Module:** Manages `businesses` and `subscriptions` (plan tiers, billing cycles, branch/user quotas).
2. **Branches & Employees Module:** Manages `branches` (codes, addresses, timezones) and `employees` linked to primary branches and optional user accounts.
3. **Users & RBAC Module:** Manages `users`, `roles`, `user_roles`, and `user_branches` to enforce least-privilege access per tenant and branch.
4. **CRM Module:** Manages `customers`, leads, sales pipeline deals, and customer interactions to drive repeat business and conversions.
5. **Retail Catalog Module:** Manages hierarchical `categories` and `products` (SKU, barcode, unit price, cost price, tax rate, reorder level).
6. **Inventory Module:** Manages branch-level `inventory` (`quantity_on_hand`, `reserved_quantity`) and the immutable `inventory_ledger`.
7. **Suppliers & Purchases Module:** Manages `suppliers`, `purchases`, and `purchase_items`, atomically incrementing branch stock upon receiving.
8. **POS, Sales, Invoices & Payments Module:** Manages `sales`, `sale_items`, `invoices` (1:1 with sales), and `payments` (including refunds and idempotency keys).
9. **Expenses Module:** Tracks branch-level operational `expenses` by category and date.
10. **Notifications & Reporting Module:** Delivers user `notifications` (low-stock, PO received, order alerts) and aggregates sales, inventory valuation, and CRM pipeline metrics.

---

## 7. Business Workflows

- **Lead-to-Cash Workflow:** Capture lead → log interactions & qualify deal → convert to customer → create POS/retail order → generate invoice → record payment → reconcile revenue.
- **Procure-to-Stock Workflow:** Detect low stock → create Purchase Order for supplier → approve PO → receive goods at target branch → atomically increment `inventory` and record `inventory_ledger`.
- **Inter-Branch Stock Transfer:** Identify branch shortage → initiate transfer from surplus branch → atomically decrement source branch and increment destination branch with dual ledger entries.
- **Stock Audit & Adjustment:** Conduct physical count → submit adjustment (`DAMAGE`, `RETURN`, `AUDIT`, `RESTOCK`) with mandatory reason → update stock and append ledger entry.

---

## 8. System Inputs and Outputs

### System Inputs
- **User & Session Inputs:** Authentication credentials/tokens, active tenant and branch selection.
- **Master Data Inputs:** Business settings, branch details, staff/role assignments, product definitions, categories, suppliers, and customer profiles.
- **Transactional Inputs:** POS cart items, discounts, payment methods/references, purchase orders, goods receipts, stock adjustments, and branch expenses.
- **Query Inputs:** Pagination (`page`, `limit`), sorting (`sortBy`, `sortOrder`), search keywords, and date-range filters.

### System Outputs
- **UI Views:** Interactive dashboards, paginated tables, POS billing screens, and validation/status feedback.
- **API Responses:** Standardized JSON envelopes (`{ success, data, meta }` or `{ success, error, meta }`) with HTTP status codes (`200`–`503`).
- **Business Artifacts:** Tax invoices, order summaries, inventory ledger histories, low-stock notifications, and aggregated analytical reports.

---

## 9. System Dependencies

- **Next.js Runtime:** Required for Server/Client rendering and executing `/api/v1/*` API Route Handlers.
- **Firebase Authentication / Identity Provider:** Required for issuing and verifying user identity tokens.
- **Firebase Data Connect:** Required as the sole typed query/mutation bridge to PostgreSQL.
- **PostgreSQL Database:** Required for all persistent relational storage and ACID transaction execution.
- **HTTPS / TLS Infrastructure:** Required for secure transport of credentials, tenant data, and POS transactions.

---

## 10. Functional Behaviour

- **Atomic Stock Protection:** Orders and stock transfers fail with `422 Unprocessable Entity` (`INSUFFICIENT_STOCK`) if any requested item would reduce `quantity_on_hand` below zero.
- **Idempotent Financial Writes:** Repeated `POST` payment or order requests carrying the same `Idempotency-Key` do not create duplicate charges or duplicate stock deductions.
- **Snapshot Pricing:** `sale_items` capture `unit_price` and tax at the moment of sale so future catalog price edits never alter historical invoices.
- **Soft-Delete Preservation:** Deactivating products, customers, stores, or suppliers preserves historical `sales`, `invoices`, `purchases`, and `inventory_ledger` integrity.

---

## 11. Operational Requirements

- **Multi-Tenant Security:** Every API request and Data Connect operation must enforce server-resolved `business_id` isolation; cross-tenant access is strictly blocked.
- **Branch Scoping:** Store-level roles (`STORE_MANAGER`, `SALES_ASSOCIATE`) must be restricted to their assigned `branch_id`(s).
- **Performance:** Paginated list endpoints (`limit <= 100`) must leverage composite `(business_id, branch_id)` and time-series indexes for sub-second responses.
- **Availability & Recovery:** Production requires automated daily PostgreSQL snapshots, Point-in-Time Recovery (PITR), and `/api/v1/health` monitoring.
- **Governance:** All code pushes and deployments require explicit user approval per [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md).

---

## 12. System Limitations

- **Online Connectivity Required:** Because all state changes validate against PostgreSQL via Next.js and Firebase Data Connect, POS and back-office operations require an active internet connection.
- **No Native Payment Processing:** Payment card/UPI transactions are executed on external terminals or gateways; Vaniga Valagam records settlement status and reference numbers.
- **No Built-In Accounting Ledger / Tax Filing:** The system tracks sales, invoices, payments, and branch expenses for operational reporting, not full double-entry general ledger accounting or statutory e-filing.
- **Single-Currency per Business:** Each `business` operates in one configured base currency (`businesses.currency`) across its branches.

---

## 13. Expected Outcomes

1. **Unified Retail & CRM Visibility:** Business owners and managers gain real-time visibility into customer interactions, branch sales, stock levels, and expenses in one system.
2. **Zero Overselling & Stock Shrinkage Traceability:** Atomic PostgreSQL transactions and immutable `inventory_ledger` records prevent negative stock and account for every unit moved.
3. **Faster POS & Procurement Cycles:** Standardized order, invoice, and PO receiving workflows reduce manual billing errors and stockout delays.
4. **Enterprise-Grade Tenant Isolation:** Independent retail businesses operate concurrently on the SaaS platform with strict data, role, and branch boundaries.
