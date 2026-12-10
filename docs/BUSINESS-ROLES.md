# Vaniga Valagam – Business Roles & Operational Responsibilities

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Related Documentation:** [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md)

---

## 1. Business Responsibilities vs. Application User Permissions

Vaniga Valagam separates **organizational business roles** from **application RBAC permissions**:

- **Business Responsibilities (Operational Accountability):** Define *what* a person is accountable for in day-to-day SaaS, CRM, and retail operations—such as approving supplier budgets, managing store staff schedules, resolving customer escalations, or auditing physical stock.
- **Application User Permissions (Technical RBAC):** Define *which* `/api/v1/*` endpoints, UI screens, and data scopes (`tenantId`, `storeId`) a user account can access in the software (e.g., `PLATFORM_ADMIN`, `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `INVENTORY_MANAGER`, `ACCOUNTANT`).

> **Key Principle:** A single individual in a small business may hold multiple business responsibilities (e.g., Business Owner acting as both Branch Manager and Financial Approver), while larger multi-branch enterprises assign distinct individuals to each business role. Application permissions are granted to match the least-privilege scope required for those assigned duties.

### Role Mapping Overview
| Business Role | Primary Application RBAC Role | Data Scope |
| :--- | :--- | :--- |
| SaaS Platform Administrator | `PLATFORM_ADMIN` | Platform-wide (Tenant lifecycle only; no tenant operational data unless authorized) |
| Business Owner | `TENANT_ADMIN` | Entire Tenant (all branches) |
| Retail Operations Lead | `TENANT_ADMIN` or `STORE_MANAGER` | Tenant-wide or assigned branches |
| Branch / Store Manager | `STORE_MANAGER` | Assigned `storeId`(s) |
| Sales & CRM Associate | `SALES_ASSOCIATE` | Assigned `storeId`(s) + tenant CRM |
| Inventory Controller | `INVENTORY_MANAGER` | Tenant catalog & assigned/all `storeId`(s) |
| Procurement / Purchase Officer | `INVENTORY_MANAGER` | Tenant suppliers & purchase orders |
| Finance / Accounts Officer | `ACCOUNTANT` | Entire Tenant (financial & reporting scope) |

---

## 2. SaaS Platform Administration

**Accountability:** Overall health, onboarding, and subscription governance of the Vaniga Valagam SaaS platform.

- **Tenant Onboarding & Lifecycle:** Provision new business tenants, manage subscription tiers, and handle tenant suspension or offboarding.
- **Platform Governance:** Monitor system health (`/api/v1/health`), enforce platform-wide compliance policies, and oversee service availability.
- **Boundary:** Platform administrators do **not** participate in a tenant's daily retail sales, pricing, customer outreach, or inventory decisions.

---

## 3. Business Ownership

**Accountability:** Strategic direction, profitability, governance, and policy setting for a tenant business.

- **Organization Setup:** Configure business profile, base currency, tax rules, and brand-wide pricing/discount policies.
- **Expansion & Governance:** Authorize opening or closing retail branches, appoint store managers, and define approval thresholds.
- **Executive Oversight:** Review consolidated sales, inventory valuation, and CRM conversion performance across all branches.

---

## 4. Retail Operations

**Accountability:** Standardized execution of merchandising, pricing, promotions, and customer experience across the business.

- **Catalog & Merchandising:** Define product categories, SKUs, retail prices, tax classifications, and seasonal promotions.
- **Omnichannel Consistency:** Align POS, phone, and online order workflows so pricing, loyalty points, and return policies remain consistent across channels.
- **Operational Standards:** Establish store opening/closing checklists, billing standards, and service-level expectations.

---

## 5. Branch Management

**Accountability:** Multi-location coordination, branch performance benchmarking, and inter-branch resource balancing.

- **Branch Lifecycle:** Coordinate setup of new store locations (codes, addresses, timezones, tax registrations).
- **Inter-Branch Stock Balancing:** Authorize stock transfers between branches to address regional demand or stockouts.
- **Cross-Branch Reporting:** Compare revenue, shrinkage, and customer retention across branches to identify underperforming locations.

---

## 6. Store Management

**Accountability:** Day-to-day operations, staff supervision, customer escalations, and financial/stock integrity within a specific store (`storeId`).

- **Daily Store Execution:** Oversee POS operations, cash/payment reconciliation, and local order fulfillment.
- **Local Escalations:** Approve exception discounts, order cancellations, and customer refunds within store authority limits.
- **Physical Audit:** Supervise periodic stock counts and investigate inventory discrepancies or damaged goods.

---

## 7. Sales Operations & CRM

**Accountability:** Customer acquisition, pipeline conversion, POS checkout, and post-sale relationship management.

- **Lead & Deal Management:** Capture leads, log customer interactions (calls, visits, inquiries), and advance deals through pipeline stages.
- **POS & Order Processing:** Assist customers, apply approved promotions, create orders, and record payments accurately.
- **Customer Retention:** Maintain accurate customer profiles, segment VIP/wholesale buyers, and manage follow-up tasks.

---

## 8. Inventory Operations

**Accountability:** Stock accuracy, replenishment readiness, warehouse/backroom organization, and shrinkage control.

- **Stock Tracking:** Monitor real-time stock levels per branch and flag low-stock items before stockouts occur.
- **Stock Adjustments:** Record damaged, expired, returned, or audited stock adjustments with mandatory reason codes and notes.
- **Transfer Execution:** Pack, dispatch, and verify receipt of inter-branch inventory transfers.

---

## 9. Purchase Management

**Accountability:** Supplier relationships, procurement planning, cost control, and inbound stock verification.

- **Supplier Management:** Maintain approved vendor records, payment terms, and contact details.
- **Procurement:** Draft and issue Purchase Orders (POs) based on reorder thresholds and branch demand.
- **Receiving Verification:** Reconcile delivered quantities and unit costs against Purchase Orders before confirming stock receipt into branch inventory.

---

## 10. Financial Management

**Accountability:** Revenue accounting, payment reconciliation, tax compliance, and financial reporting.

- **Payment & Refund Control:** Reconcile cash, card, and digital order payments; audit refunds and voided transactions.
- **Payables & Valuation:** Track purchase order costs, supplier payables, and overall inventory valuation.
- **Financial Reporting:** Produce periodic sales, tax, margin, and cash-flow summaries for business ownership.

---

## 11. Employee Management

**Accountability:** Workforce onboarding, role assignment, branch allocation, and operational accountability.

- **Staff Onboarding & Offboarding:** Provision employee accounts, assign business roles, and revoke access immediately upon departure.
- **Branch Assignment:** Map employees to specific store locations (`storeId`) so staff only access operational data for their assigned branch(es).
- **Performance & Auditability:** Track sales attribution, interaction logs, and stock adjustment accountability by user identity.

---

## 12. Core Business Workflows

### 12.1 Procure-to-Stock Workflow
```mermaid
flowchart LR
    LowStock["Low-Stock Alert (Inventory Ops)"] --> CreatePO["Create Purchase Order (Purchase Mgmt)"]
    CreatePO --> ApprovePO["Approve PO Budget (Business Owner / Finance)"]
    ApprovePO --> SupplierDeliver["Supplier Delivery to Branch"]
    SupplierDeliver --> ReceivePO["Verify & Receive PO (Store / Inventory Ops)"]
    ReceivePO --> StockUpdated["Branch Inventory Incremented & Ledger Recorded"]
```

### 12.2 Lead-to-Cash (CRM & POS) Workflow
```mermaid
flowchart LR
    Lead["Capture Lead (Sales Ops)"] --> Qualify["Log Interactions & Qualify Deal (Sales Ops)"]
    Qualify --> Convert["Convert to Customer & Create Order (Sales Ops)"]
    Convert --> Payment["Record Payment (Sales Ops / Store Mgmt)"]
    Payment --> Reconcile["Reconcile Revenue & Tax (Financial Mgmt)"]
```

### 12.3 Inter-Branch Stock Transfer Workflow
```mermaid
flowchart TD
    Request["Branch Stock Shortage Identified (Store Mgmt)"] --> Review["Review Source Branch Surplus (Branch / Inventory Ops)"]
    Review --> Approve["Approve Transfer (Branch / Inventory Lead)"]
    Approve --> Dispatch["Decrement Source Branch & Record Ledger"]
    Dispatch --> Receive["Increment Destination Branch & Confirm Receipt"]
```

---

## 13. Responsibility Matrix (RACI)

**Legend:** **R** = Responsible (executes), **A** = Accountable (final sign-off), **C** = Consulted, **I** = Informed, **—** = Not involved.

| Operational Activity | Platform Admin | Business Owner | Branch / Store Mgr | Sales Ops | Inventory Ops | Purchase Mgmt | Finance |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Provision / Suspend Tenant | **A / R** | I | — | — | — | — | — |
| Configure Tax, Currency & Branches | — | **A / R** | C | — | — | — | C |
| Manage Staff Roles & Branch Access | — | **A** | **R** (local) | — | — | — | — |
| Maintain Product Catalog & Pricing | — | **A** | C | I | **R** | C | C |
| Manage Customers, Leads & Deals | — | I | **A** | **R** | — | — | — |
| Process POS Orders & Payments | — | I | **A** | **R** | I | — | C |
| Approve Refunds & High Discounts | — | **A** | **R** | C | — | — | C |
| Adjust Stock (Damage / Audit) | — | I | **A** | — | **R** | — | I |
| Transfer Stock Between Branches | — | **A** | C | — | **R** | — | I |
| Create & Issue Purchase Orders | — | **A** | C | — | C | **R** | C |
| Receive Purchase Order Deliveries | — | I | **A** | — | **R** | C | I |
| Reconcile Payments & Financial Reports | — | **A** | C | — | I | C | **R** |

---

## 14. Business Approval Processes

To protect revenue, inventory accuracy, and multi-branch governance, sensitive operational actions require explicit business approval before execution:

| Process | Trigger Condition | Initiator | Approver | Verification / Audit Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **New Branch Opening** | Expanding to a new physical or online store | Retail / Branch Ops | Business Owner | Store code, address, timezone, and initial manager assigned |
| **Employee Access & Role Elevation** | New hire or promotion to `STORE_MANAGER` / `TENANT_ADMIN` | Store Manager | Business Owner | Assigned `storeId`(s) and least-privilege RBAC role verified |
| **Exceptional Discounts & Refunds** | Refund or manual discount exceeding associate threshold | Sales Associate | Store Manager (or Business Owner above store limit) | Original order reference, reason note, and audit log entry |
| **Inventory Write-Offs (Damage/Loss)** | Negative stock adjustment (`DAMAGE` / `AUDIT`) | Inventory Ops | Store Manager / Business Owner | Mandatory reason code, quantity delta, and explanatory notes |
| **Inter-Branch Stock Transfer** | Moving stock from Branch A to Branch B | Store Manager / Inventory Ops | Branch Manager / Inventory Lead | Source & destination `storeId`, SKU quantities, dual ledger entries |
| **Purchase Order Issuance** | New PO exceeding standard reorder budget | Purchase Officer | Business Owner / Finance | Approved supplier, itemized cost, and target receiving branch |
