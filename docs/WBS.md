# Vaniga Valagam – Work Breakdown Structure (WBS)

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [SOW.md](file:///d:/vaniga%20valagam/docs/SOW.md), [PRD.md](file:///d:/vaniga%20valagam/docs/PRD.md), [ACTION-ENGINEER.md](file:///d:/vaniga%20valagam/docs/ACTION-ENGINEER.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [TESTING.md](file:///d:/vaniga%20valagam/docs/TESTING.md), [DEPLOYMENT.md](file:///d:/vaniga%20valagam/docs/DEPLOYMENT.md)

---

## Priority & Governance Legend

- **Priorities:** `P0` = Critical / Blocker, `P1` = High / Core Feature, `P2` = Medium / Enhancement.
- **Scheduling Note:** No fixed calendar completion dates are assigned; execution follows dependency order and explicit approval checkpoints.
- **Governance:** Every phase adheres strictly to [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md)—never automatically push code or deploy to any environment without explicit user approval.

---

## Phase 1: Project Planning & Requirements Analysis

| Task ID | Task / Subtask | Priority | Dependencies | Deliverable |
| :--- | :--- | :---: | :--- | :--- |
| **1.1** | **Project Planning & Governance Setup** | `P0` | — | Approved governance & baseline |
| 1.1.1 | Define mandatory rules and approval gates | `P0` | — | [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md) |
| 1.1.2 | Establish engineering execution workflow & checkpoints | `P0` | `1.1.1` | [ACTION-ENGINEER.md](file:///d:/vaniga%20valagam/docs/ACTION-ENGINEER.md) |
| 1.1.3 | Define Statement of Work, milestones & exclusions | `P0` | `1.1.1` | [SOW.md](file:///d:/vaniga%20valagam/docs/SOW.md) |
| **1.2** | **Requirements Analysis** | `P0` | `1.1` | Complete functional & system specs |
| 1.2.1 | Document system definition, boundaries & workflows | `P0` | `1.1.1` | [DEFINE-SYSTEM.md](file:///d:/vaniga%20valagam/docs/DEFINE-SYSTEM.md) |
| 1.2.2 | Author Product Requirements Document (PRD) | `P0` | `1.2.1` | [PRD.md](file:///d:/vaniga%20valagam/docs/PRD.md) |
| 1.2.3 | Define business roles, RACI & approval processes | `P0` | `1.2.2` | [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md) |
| 1.2.4 | Define application RBAC roles & CRUD matrix | `P0` | `1.2.3` | [USER-ROLES.md](file:///d:/vaniga%20valagam/docs/USER-ROLES.md) |

---

## Phase 2: Architecture, Database Design & Data Connect Setup

| Task ID | Task / Subtask | Priority | Dependencies | Deliverable |
| :--- | :--- | :---: | :--- | :--- |
| **2.1** | **System & API Architecture** | `P0` | `1.2` | Architecture & API contracts |
| 2.1.1 | Design Next.js frontend/backend & multi-tenant architecture | `P0` | `1.2.2` | [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md) |
| 2.1.2 | Define `/api/v1/*` REST endpoints, envelopes & error codes | `P0` | `2.1.1`, `1.2.4` | [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md) |
| **2.2** | **PostgreSQL Database Design** | `P0` | `2.1.1` | Validated relational schema |
| 2.2.1 | Design SaaS & access tables (`businesses`, `subscriptions`, `branches`, `users`, `roles`, `user_roles`, `user_branches`, `employees`) | `P0` | `2.1.1` | [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md) |
| 2.2.2 | Design CRM & retail catalog tables (`customers`, `categories`, `products`) | `P0` | `2.2.1` | Catalog & CRM table specs |
| 2.2.3 | Design inventory, procurement, sales & finance tables (`inventory`, `inventory_ledger`, `suppliers`, `purchases`, `purchase_items`, `sales`, `sale_items`, `invoices`, `payments`, `expenses`, `notifications`) | `P0` | `2.2.2` | Transactional table specs |
| 2.2.4 | Define composite `business_id` unique keys, `CHECK` constraints & indexes | `P0` | `2.2.3` | Constraint & index specification |
| **2.3** | **Firebase Data Connect Integration** | `P0` | `2.2` | Typed Data Connect layer |
| 2.3.1 | Configure Firebase project & Data Connect service connector | `P0` | `2.2.4` | Data Connect connector config |
| 2.3.2 | Implement typed Queries (`List*`, `Get*`, `Search*`) scoped by `businessId` | `P0` | `2.3.1` | Typed Data Connect queries |
| 2.3.3 | Implement `@transaction` Mutations (orders, PO receiving, stock transfers, payments) | `P0` | `2.3.1` | Atomic Data Connect mutations |
| 2.3.4 | Generate & verify Data Connect server SDK artifacts | `P0` | `2.3.2`, `2.3.3` | Verified typed SDK |

---

## Phase 3: Authentication, Security & Core Foundation

| Task ID | Task / Subtask | Priority | Dependencies | Deliverable |
| :--- | :--- | :---: | :--- | :--- |
| **3.1** | **Authentication & Session Management** | `P0` | `2.3` | Verified auth pipeline |
| 3.1.1 | Implement server-side ID token / HTTP-only session cookie verification | `P0` | `2.3.4` | Auth verification middleware |
| 3.1.2 | Implement `auth_uid` to `userId`, `businessId`, `role` & `branchIds` resolution | `P0` | `3.1.1` | Session context resolver |
| **3.2** | **Security & Access Control** | `P0` | `3.1` | Hardened API & RBAC layer |
| 3.2.1 | Enforce RBAC guards per endpoint per [USER-ROLES.md](file:///d:/vaniga%20valagam/docs/USER-ROLES.md) | `P0` | `3.1.2` | RBAC middleware |
| 3.2.2 | Enforce `business_id` tenant isolation & `user_branches` checks | `P0` | `3.2.1` | Multi-tenant & branch guards |
| 3.2.3 | Implement strict schema validation (reject unknown fields) & error sanitization | `P0` | `2.1.2` | Request validator & error handler |
| 3.2.4 | Configure security headers, strict CORS, rate limiting & audit logging | `P1` | `3.2.3` | [SECURITY.md](file:///d:/vaniga%20valagam/docs/SECURITY.md) controls |
| 3.2.5 | Implement `GET /api/v1/health` probe | `P0` | `2.3.4` | Health check endpoint |

---

## Phase 4: Backend & Frontend Core Modules

| Task ID | Task / Subtask | Priority | Dependencies | Deliverable |
| :--- | :--- | :---: | :--- | :--- |
| **4.1** | **UI & Frontend Foundation (Next.js + Tailwind CSS)** | `P0` | `2.1.1` | Shared UI shell & design system |
| 4.1.1 | Configure Tailwind CSS design tokens, typography & status styles | `P0` | `2.1.1` | Tailwind theme configuration |
| 4.1.2 | Build protected App Router layout (sidebar, topbar, branch switcher) | `P0` | `3.1.1`, `4.1.1` | Responsive workspace shell |
| 4.1.3 | Build reusable UI primitives (paginated tables, filters, modals, alerts) | `P1` | `4.1.1` | Shared UI component library |
| **4.2** | **Super Admin Module** | `P1` | `3.2`, `4.1` | Platform admin capabilities |
| 4.2.1 | Implement `PLATFORM_ADMIN` endpoints for tenant lifecycle & suspension | `P1` | `3.2.2` | Tenant admin API routes |
| 4.2.2 | Build Super Admin dashboard (tenant list, plan status, platform health) | `P1` | `4.1.2`, `4.2.1` | Super Admin UI views |
| **4.3** | **Business, Branch, User & Employee Management** | `P0` | `3.2`, `4.1` | Tenant & staff management |
| 4.3.1 | Implement `/api/v1/tenants/current` & `/api/v1/stores` CRUD with quota checks | `P0` | `3.2.2` | Business & branch APIs |
| 4.3.2 | Implement `/api/v1/users` & employee profile management (`user_roles`, `user_branches`) | `P0` | `4.3.1` | User & employee APIs |
| 4.3.3 | Build Business Settings, Branch Management & Staff/Role UI pages | `P0` | `4.1.3`, `4.3.2` | Admin management UI |

---

## Phase 5: Retail, CRM, Inventory & POS Modules

| Task ID | Task / Subtask | Priority | Dependencies | Deliverable |
| :--- | :--- | :---: | :--- | :--- |
| **5.1** | **CRM Module** | `P1` | `4.3` | Customer & pipeline management |
| 5.1.1 | Implement `/api/v1/customers`, `/api/v1/leads`, `/api/v1/deals` & `/api/v1/interactions` | `P1` | `4.3.1` | CRM REST endpoints |
| 5.1.2 | Build Customer directory, Lead/Deal pipeline & Interaction log UI | `P1` | `4.1.3`, `5.1.1` | CRM UI pages |
| **5.2** | **Retail Catalog Module** | `P0` | `4.3` | Product & category management |
| 5.2.1 | Implement `/api/v1/categories` & `/api/v1/products` CRUD with tenant-unique SKUs | `P0` | `4.3.1` | Catalog REST endpoints |
| 5.2.2 | Build Category tree & Product catalog UI with search & filters | `P0` | `4.1.3`, `5.2.1` | Catalog UI pages |
| **5.3** | **Inventory Management Module** | `P0` | `5.2` | Branch stock & ledger control |
| 5.3.1 | Implement `/api/v1/inventory`, `/adjustments` & `/transfers` (`@transaction`) | `P0` | `5.2.1` | Inventory REST endpoints |
| 5.3.2 | Build Stock Overview, Low-Stock Alerts, Adjustments & Transfer UI | `P0` | `4.1.3`, `5.3.1` | Inventory UI pages |
| **5.4** | **Suppliers & Purchase Management Module** | `P1` | `5.3` | Procurement & goods receipt |
| 5.4.1 | Implement `/api/v1/suppliers` & `/api/v1/purchase-orders` + `/receive` (`@transaction`) | `P1` | `5.3.1` | Procurement REST endpoints |
| 5.4.2 | Build Supplier directory, PO builder & Goods Receipt UI | `P1` | `4.1.3`, `5.4.1` | Procurement UI pages |
| **5.5** | **POS, Sales & Invoice Module** | `P0` | `5.1`, `5.3` | Retail billing & invoicing |
| 5.5.1 | Implement `/api/v1/orders` creation (`@transaction` stock deduction + 1:1 `invoices`) | `P0` | `5.3.1` | Orders & Invoices APIs |
| 5.5.2 | Build touch-friendly POS Checkout, Cart, Order History & Tax Invoice UI | `P0` | `4.1.3`, `5.5.1` | POS & Invoice UI pages |
| **5.6** | **Expenses, Notifications & Reporting** | `P1` | `5.5` | Financial & operational visibility |
| 5.6.1 | Implement branch expense tracking & user notification endpoints | `P1` | `4.3.1` | Expenses & Notifications APIs |
| 5.6.2 | Implement `/api/v1/reports/*` (sales summary, inventory valuation, CRM pipeline) | `P1` | `5.1.1`, `5.3.1`, `5.5.1` | Reporting APIs |
| 5.6.3 | Build Expenses, Notification Center & Analytics Dashboard UI | `P1` | `4.1.3`, `5.6.1`, `5.6.2` | Reporting & Expense UI |

---

## Phase 6: Payments & Subscriptions

| Task ID | Task / Subtask | Priority | Dependencies | Deliverable |
| :--- | :--- | :---: | :--- | :--- |
| **6.1** | **Retail POS Payments & Refunds** | `P0` | `5.5.1` | Idempotent order settlement |
| 6.1.1 | Implement `/api/v1/orders/:orderId/payments` (`CASH`, `CARD`, `UPI`, `BANK_TRANSFER`) with `Idempotency-Key` | `P0` | `5.5.1` | Payment settlement API |
| 6.1.2 | Implement `/api/v1/orders/:orderId/refunds` & optional stock return ledger | `P1` | `6.1.1` | Refund API |
| 6.1.3 | Build POS Payment Modal (split/partial payments) & Refund UI | `P0` | `5.5.2`, `6.1.1` | Payment & Refund UI |
| **6.2** | **SaaS Subscriptions & Billing (Gateway-Agnostic)** | `P1` | `4.2`, `4.3` | Plan lifecycle & billing |
| 6.2.1 | Implement `FREE`, `BASIC`, `PREMIUM` plan registration, `MONTHLY`/`ANNUAL` cycles & quota enforcement | `P1` | `4.3.1` | Subscription lifecycle APIs |
| 6.2.2 | Implement gateway-agnostic payment initiation, signature verification, renewal, expiry & upgrade/downgrade flows | `P1` | `6.2.1` | [PAYMENT-FLOW.md](file:///d:/vaniga%20valagam/docs/PAYMENT-FLOW.md) implementation |
| 6.2.3 | Build Subscription Plan Selector, Billing History & SaaS Invoice UI | `P1` | `4.1.3`, `6.2.2` | Billing & Subscription UI |

---

## Phase 7: Testing, Documentation & Deployment Preparation

| Task ID | Task / Subtask | Priority | Dependencies | Deliverable |
| :--- | :--- | :---: | :--- | :--- |
| **7.1** | **Comprehensive Testing & Bug Fixing** | `P0` | `Phase 6` | Verified quality & security |
| 7.1.1 | Execute unit, API contract & database `@transaction` rollback tests | `P0` | `6.2` | Passing backend/DB test suite |
| 7.1.2 | Execute authentication, RBAC, `business_id` & `branch_id` isolation tests | `P0` | `7.1.1` | Passing security/isolation tests |
| 7.1.3 | Execute POS concurrency, idempotency, subscription & UI responsiveness tests | `P0` | `7.1.2` | Passing E2E & UAT results |
| 7.1.4 | Resolve defects & re-verify per [TESTING.md](file:///d:/vaniga%20valagam/docs/TESTING.md) | `P0` | `7.1.3` | Zero Critical/High defects |
| **7.2** | **Documentation Finalization** | `P1` | `7.1` | Up-to-date `/docs` suite |
| 7.2.1 | Sync `/docs` specifications with final verified implementation details | `P1` | `7.1.4` | Finalized `/docs/*.md` |
| **7.3** | **Deployment Preparation (Approval-Gated)** | `P0` | `7.1`, `7.2` | Release-ready package |
| 7.3.1 | Verify local Next.js production build, environment variable templates & pre-migration backup plan | `P0` | `7.1.4` | Verified build & checklist per [DEPLOYMENT.md](file:///d:/vaniga%20valagam/docs/DEPLOYMENT.md) |
| 7.3.2 | Present verification summary & **await explicit user approval** before any `git push` or deployment | `P0` | `7.3.1` | Approval gate per [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md) |
