# Vaniga Valagam – User Roles & Access Control Specification

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [SECURITY.md](file:///d:/vaniga%20valagam/docs/SECURITY.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md)

---

## 1. Role Hierarchy

Vaniga Valagam enforces a strict hierarchical and scoped Role-Based Access Control (RBAC) model separating **Platform Governance**, **Business (Tenant) Administration**, **Branch Operations**, and **Customer Self-Service**.

```mermaid
flowchart TD
    SA["Super Admin (PLATFORM_ADMIN) - Platform Scope"] --> BO["Business Owner (TENANT_ADMIN) - Tenant Scope"]
    BO --> SM["Store Manager (STORE_MANAGER) - Assigned Branch Scope"]
    BO --> IM["Inventory Manager (INVENTORY_MANAGER) - Tenant / Branch Stock Scope"]
    BO --> ACC["Accountant (ACCOUNTANT) - Tenant Financial Scope"]
    SM --> SS["Sales Staff (SALES_ASSOCIATE) - Assigned Branch POS & CRM Scope"]
    SS -.-> CUST["Customer (CUSTOMER) - Own Profile & Invoices Scope"]
```

---

## 2. Business and Branch Access Boundaries

- **Platform Boundary:** Only `Super Admin` operates above individual tenants (`businesses`, `subscriptions`, platform health). Super Admins do not access tenant operational retail/CRM data unless explicitly authorized for support.
- **Business Boundary (`business_id`):** Every tenant role (`Business Owner`, `Store Manager`, `Sales Staff`, `Inventory Manager`, `Accountant`) is strictly bound to one `business_id`. Cross-tenant access is always blocked (`403` / `404`).
- **Branch Boundary (`branch_id` via `user_branches`):**
  - `Business Owner` and `Accountant` have visibility across **all branches** within their `business_id`.
  - `Store Manager` and `Sales Staff` are restricted to their explicitly assigned `branch_id`(s) in `user_branches`.
  - `Inventory Manager` manages the tenant-wide catalog and suppliers, while stock adjustments/transfers are scoped to assigned or authorized branches.
  - `Customer` has access only to their own profile, order history, and invoices within the business they transact with.

---

## 3. Detailed Role Definitions

### 3.1 Super Admin (`PLATFORM_ADMIN`)
- **Scope:** Global SaaS Platform
- **Responsibilities:** Provision and suspend tenant businesses, manage subscription tiers (`FREE`, `BASIC`, `PREMIUM`), monitor `/api/v1/health`, and enforce platform compliance.
- **Accessible Modules:** SaaS Platform, Businesses, Subscriptions, System Health.
- **CRUD Permissions:**
  - **Create:** Tenants (`businesses`), platform `subscriptions`, system `roles`.
  - **Read:** Tenant metadata, subscription status/quotas, platform health metrics.
  - **Update:** Tenant active status, subscription plans/overrides.
  - **Delete:** Soft-deactivate/suspend tenants or cancel subscriptions.
- **Restrictions:** Cannot create retail sales, alter branch inventory, view customer CRM notes, or modify branch expenses.

### 3.2 Business Owner (`TENANT_ADMIN`)
- **Scope:** Entire Tenant (`business_id`, all `branch_id`s)
- **Responsibilities:** Configure business settings, open/manage branches, onboard/offboard employees, assign roles and branches, oversee pricing, approve major purchases/refunds, and review all reports.
- **Accessible Modules:** All Tenant Modules (Business Settings, Subscriptions, Branches, Users/Roles, Employees, CRM, Catalog, Inventory, Suppliers/Purchases, POS/Sales, Invoices, Payments/Refunds, Expenses, Notifications, Reports).
- **CRUD Permissions:**
  - **Create:** Branches, users, employees, categories, products, customers, leads, deals, suppliers, POs, sales, payments, refunds, expenses.
  - **Read:** All records and reports across all branches of the business.
  - **Update:** Business settings, branch details, user roles/branch assignments, catalog pricing, order statuses, subscription upgrades/downgrades.
  - **Delete:** Soft-delete/archive branches, users, employees, categories, products, customers, leads, deals, suppliers.
- **Restrictions:** Cannot access other tenants' data or platform-level `PLATFORM_ADMIN` controls.

### 3.3 Store Manager (`STORE_MANAGER`)
- **Scope:** Assigned Branch(es) (`branch_id` in `user_branches`)
- **Responsibilities:** Supervise daily store operations, manage local store staff, oversee POS billing, approve store-level refunds/discounts, receive purchase orders, and supervise physical stock audits.
- **Accessible Modules:** Assigned Branch Settings, Local Employees/Users (read/local), CRM, Catalog (read), Branch Inventory, Purchase Receiving, POS/Sales, Invoices, Payments/Refunds, Branch Expenses, Notifications, Branch Reports.
- **CRUD Permissions:**
  - **Create:** Customers, leads, deals, interactions, POS sales, payments, refunds (within store limit), stock adjustments (`DAMAGE`/`AUDIT`/`RETURN`), branch expenses.
  - **Read:** Assigned branch inventory, sales, invoices, payments, POs, expenses, local staff, and tenant-wide catalog/customers.
  - **Update:** Assigned branch details, order statuses, lead/deal stages, customer profiles, PO receiving confirmation.
  - **Delete:** Soft-delete customers, leads, deals (within authority); void/cancel local pending orders.
- **Restrictions:** Cannot access unassigned branches, modify tenant-wide subscription plans, delete products/categories globally, or elevate users to `TENANT_ADMIN`.

### 3.4 Sales Staff (`SALES_ASSOCIATE`)
- **Scope:** Assigned Branch(es) (`branch_id` in `user_branches`) + Tenant CRM
- **Responsibilities:** Capture and qualify leads, log customer interactions, manage customer profiles, create POS/retail orders, and record customer payments.
- **Accessible Modules:** CRM (Customers, Leads, Deals, Interactions), Retail Catalog (read-only), Branch Inventory (read-only stock check), POS/Sales, Invoices (read/print), Payments (record), Notifications.
- **CRUD Permissions:**
  - **Create:** Customers, leads, deals, interactions, POS/retail sales, order payments.
  - **Read:** Customers, leads, deals, catalog products/prices, assigned branch stock availability, own/branch sales and invoices.
  - **Update:** Customer profiles, lead/deal stages, interaction notes.
  - **Delete:** None (cannot delete customers, products, orders, invoices, or payments).
- **Restrictions:** Cannot issue refunds without `STORE_MANAGER`+ approval, cannot adjust inventory directly, cannot edit product prices, cannot view financial/expense reports, and cannot access unassigned branches.

### 3.5 Inventory Manager (`INVENTORY_MANAGER`)
- **Scope:** Tenant Catalog & Suppliers + Authorized Branch(es) Inventory
- **Responsibilities:** Maintain product catalog and categories, manage suppliers, issue and receive Purchase Orders, execute stock adjustments, and coordinate inter-branch stock transfers.
- **Accessible Modules:** Retail Catalog (Categories, Products), Inventory & Ledger, Suppliers & Purchase Orders, Notifications, Inventory Valuation Reports.
- **CRUD Permissions:**
  - **Create:** Categories, products, suppliers, purchase orders, stock adjustments, inter-branch transfers.
  - **Read:** Catalog, suppliers, purchase orders, branch stock levels, `inventory_ledger`, inventory valuation reports.
  - **Update:** Product attributes/reorder levels, category details, supplier details, PO statuses/receiving.
  - **Delete:** Soft-archive categories, products, suppliers; cancel `DRAFT` purchase orders.
- **Restrictions:** Cannot process POS customer sales, issue customer payment refunds, record branch expenses, or manage users/subscriptions.

### 3.6 Accountant (`ACCOUNTANT`)
- **Scope:** Entire Tenant (`business_id`, all `branch_id`s) – Financial & Audit Scope
- **Responsibilities:** Reconcile sales payments and refunds, audit tax invoices, track supplier purchase costs, record/verify branch expenses, and generate financial reports.
- **Accessible Modules:** Invoices, Payments & Refunds, Expenses, Sales & Purchase Orders (read-only), Customers & Suppliers (read-only), Financial & Valuation Reports, Notifications.
- **CRUD Permissions:**
  - **Create:** Branch expenses, payment/refund entries (for reconciliation).
  - **Read:** All sales, invoices, payments, refunds, purchase orders, expenses, customers, suppliers, and all financial/tax reports.
  - **Update:** Expense records, invoice/payment reconciliation statuses.
  - **Delete:** None on historical financial records (`sales`, `invoices`, `payments` are immutable/voided only).
- **Restrictions:** Cannot modify product catalog prices, adjust physical inventory stock, manage CRM leads/deals, or manage staff roles/branches.

### 3.7 Customer (`CUSTOMER`)
- **Scope:** Self-Service Only (Own `customer_id` records within a single `business_id`)
- **Responsibilities:** View personal profile details, review past retail orders and tax invoices, check payment status, and track loyalty points.
- **Accessible Modules:** Self-Service Profile, Own Orders, Own Invoices & Receipts, Loyalty Summary.
- **CRUD Permissions:**
  - **Create:** Self-initiated online orders (when online channel is enabled for the business).
  - **Read:** Own customer profile, own `sales`, own `invoices`, own `payments`, and own loyalty points.
  - **Update:** Own contact details (`first_name`, `last_name`, `email`, `phone`).
  - **Delete:** None (cannot delete orders, invoices, or payment records).
- **Restrictions:** Zero access to back-office CRM, other customers' data, inventory quantities, supplier costs, expenses, or analytics reports.

---

## 4. Access Control Matrix (CRUD by Module)

**Legend:** **C** = Create, **R** = Read, **U** = Update, **D** = Delete/Archive, **—** = No Access. *(Scoped by `business_id` and `branch_id` as defined above.)*

| Module | Super Admin | Business Owner | Store Manager | Sales Staff | Inventory Mgr | Accountant | Customer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Businesses & Subscriptions** | C R U D | R U (own) | — | — | — | R (own) | — |
| **Branches** | R | C R U D | R U (assigned) | R (assigned) | R | R | — |
| **Users & Roles** | R (system) | C R U D | R (local) | — | — | — | — |
| **Employees** | — | C R U D | R U (local) | — | — | R | — |
| **CRM (Customers, Leads, Deals)** | — | C R U D | C R U D | C R U | — | R (customers) | R U (own profile) |
| **Catalog (Categories, Products)** | — | C R U D | R | R | C R U D | R | R (public catalog) |
| **Inventory & Transfers** | — | C R U | C R U (assigned) | R (assigned) | C R U | R | — |
| **Suppliers & Purchase Orders** | — | C R U D | R U (receive) | — | C R U D | R | — |
| **POS Orders / Sales** | — | C R U D | C R U (assigned) | C R (assigned) | — | R | C R (own) |
| **Invoices** | — | C R U | C R (assigned) | R (assigned) | — | R U (void) | R (own) |
| **Payments & Refunds** | — | C R U | C R (assigned) | C R (pay only) | — | C R U | R (own) |
| **Expenses** | — | C R U D | C R U (assigned) | — | — | C R U | — |
| **Notifications** | R U | R U | R U | R U | R U | R U | R U (own) |
| **Analytics & Reports** | R (platform) | R (all) | R (branch) | — | R (inventory) | R (financial) | — |
