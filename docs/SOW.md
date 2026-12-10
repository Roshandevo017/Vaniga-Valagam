# Vaniga Valagam – Statement of Work (SOW)

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [PRD.md](file:///d:/vaniga%20valagam/docs/PRD.md), [DEFINE-SYSTEM.md](file:///d:/vaniga%20valagam/docs/DEFINE-SYSTEM.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md), [PAYMENT-FLOW.md](file:///d:/vaniga%20valagam/docs/PAYMENT-FLOW.md), [SECURITY.md](file:///d:/vaniga%20valagam/docs/SECURITY.md), [DEPLOYMENT.md](file:///d:/vaniga%20valagam/docs/DEPLOYMENT.md), [ACTION-ENGINEER.md](file:///d:/vaniga%20valagam/docs/ACTION-ENGINEER.md)

---

## 1. Project Introduction

This Statement of Work (SOW) defines the scope, deliverables, technical boundaries, milestones, acceptance criteria, and governance for designing and building **Vaniga Valagam**, a multi-tenant SaaS Customer Relationship Management (CRM) and Retail Management System. The platform enables retail businesses with one or more branches to manage customers, sales pipelines, product catalogs, branch inventory, supplier procurement, Point-of-Sale (POS) billing, invoices, payments, expenses, and analytics in a unified web application.

---

## 2. Project Objectives

- Deliver a unified **Next.js** full-stack web application styled with **Tailwind CSS**, backed by **PostgreSQL** via **Firebase Data Connect**.
- Enforce strict **business-level tenant isolation (`business_id`)** and **branch-level operational partitioning (`branch_id`)**.
- Guarantee transactional integrity for inventory deductions, purchase order receipts, inter-branch stock transfers, and payment settlements using Firebase Data Connect `@transaction` operations.
- Support SaaS monetization (`FREE`, `BASIC`, `PREMIUM` plans with monthly and annual billing) while remaining payment-gateway agnostic until a provider is formally selected.
- Maintain strict operational governance under [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md) (no automatic remote git pushes or deployments without explicit approval).

---

## 3. Scope of Work

The work covered under this SOW includes:
1. **Architecture & Specification Alignment:** Maintaining technical alignment across system architecture, database schema, API contracts, security controls, and deployment procedures.
2. **Database & Data Connect Implementation:** Designing and validating PostgreSQL tables, constraints, indexes, and Firebase Data Connect queries, mutations, and `@transaction` operations.
3. **Backend API Implementation:** Building RESTful `/api/v1/*` Next.js Route Handlers with server-side authentication, RBAC, tenant/branch enforcement, validation, and standardized error handling.
4. **Frontend UI Implementation:** Building responsive Next.js App Router pages and Tailwind CSS components for back-office management and POS checkout.
5. **Testing & Quality Verification:** Executing unit, integration, multi-tenant isolation, and transactional integrity checks locally.

---

## 4. Deliverables

| Deliverable | Description |
| :--- | :--- |
| **System & Technical Documentation** | Complete documentation suite in `/docs` covering rules, architecture, APIs, database schema, business roles, payment flows, security, deployment, PRD, and engineering workflow |
| **PostgreSQL & Data Connect Layer** | Relational schema, constraints, indexes, and typed Firebase Data Connect queries, mutations, and `@transaction` operations |
| **Next.js Backend (`/api/v1/*`)** | Authenticated, RBAC-enforced, tenant-scoped REST API route handlers |
| **Next.js + Tailwind CSS Frontend** | Responsive back-office workspace and POS billing interface |
| **Verification & Test Results** | Passing build, type-check, lint, and automated multi-tenant/transactional test evidence |

---

## 5. Included Modules

1. **SaaS Platform & Subscriptions:** Business onboarding, `FREE` / `BASIC` / `PREMIUM` plan management, quota enforcement (`max_branches`, `max_users`), renewals, upgrades/downgrades.
2. **Branches & Employees:** Branch setup, unique branch codes, timezone/address configuration, employee profiles, and branch assignments.
3. **Users & RBAC:** User lifecycle, role assignments (`PLATFORM_ADMIN`, `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `INVENTORY_MANAGER`, `ACCOUNTANT`), and `user_branches` restrictions.
4. **CRM:** Customers, segmentation (`RETAIL`, `WHOLESALE`, `VIP`), loyalty points, leads, pipeline deals, and customer interaction logs.
5. **Retail Catalog:** Hierarchical categories, products, SKUs, barcodes, pricing, tax rates, and reorder thresholds.
6. **Inventory & Ledger:** Branch-level stock on hand, reserved quantities, audited stock adjustments, inter-branch transfers, and immutable `inventory_ledger`.
7. **Suppliers & Purchases:** Supplier directory, Purchase Order lifecycle, and atomic PO receiving into branch stock.
8. **POS, Sales, Invoices & Payments:** Multi-channel orders, snapshot pricing, 1:1 tax invoices, multi-method payments (`CASH`, `CARD`, `UPI`, `BANK_TRANSFER`), split/partial payments, idempotency, and refunds.
9. **Expenses:** Branch-level operational expense tracking by category and date.
10. **Notifications & Reporting:** Targeted in-app alerts (low-stock, PO received, order alerts) and aggregated sales, inventory valuation, and CRM pipeline reports.

---

## 6. Technical Scope

- **Frontend:** Next.js (App Router), Server and Client Components, Tailwind CSS.
- **Backend:** Next.js Route Handlers (`/api/v1/*`), server-side token verification, schema validation, RBAC, and standardized JSON envelopes.
- **Database Connectivity:** Firebase Data Connect (exclusively used for all PostgreSQL queries, mutations, and `@transaction` operations).
- **Database:** PostgreSQL with UUID primary keys, `business_id` / `branch_id` foreign keys, composite unique constraints, `CHECK` constraints, and composite indexes.
- **Security:** HTTPS/TLS, strict CORS, rate limiting, `Idempotency-Key` enforcement, zero raw card storage, and sanitized production error responses.

---

## 7. Development Responsibilities

### Engineering Responsibilities
- Execute development in dependency order per [ACTION-ENGINEER.md](file:///d:/vaniga%20valagam/docs/ACTION-ENGINEER.md).
- Enforce `business_id` and `branch_id` isolation across every Data Connect operation, API endpoint, and UI view.
- Verify builds, type checks, database constraints, and tests locally before requesting review.
- Strictly obey [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md): never push code or deploy to any environment without explicit user approval.

### Stakeholder / Client Responsibilities
- Provide timely review and approval at milestone checkpoints, schema migrations, and release gates.
- Confirm third-party payment gateway selection if/when live online payment processing is prioritized.
- Provide explicit approval before any `git push` or environment deployment.

---

## 8. Project Assumptions

- All target environments (Development, Staging, Production) will have access to Node.js LTS, a Firebase project with Firebase Data Connect, and a managed PostgreSQL instance.
- Users operate the system via modern web browsers with active internet connectivity.
- Each business operates in a single configured base currency (`businesses.currency`).
- Third-party payment gateway integration remains abstracted behind a gateway-agnostic interface until a specific provider is approved.

---

## 9. Project Dependencies

- Provisioning of Firebase project(s), authentication provider configuration, and Firebase Data Connect service bindings.
- Availability of PostgreSQL database instances for development, staging, and production.
- Timely stakeholder sign-off on requirements, approval checkpoints, and deployment requests.

---

## 10. Project Exclusions

The following items are explicitly **out of scope** for this SOW:
- Native iOS or Android mobile applications or offline-first local POS syncing.
- Direct hardware driver or firmware development for fiscal printers, cash drawers, or barcode scanners.
- Live integration with a specific third-party payment gateway (until selected and approved via change management).
- Full double-entry general ledger accounting or statutory government tax e-filing integrations.
- Unapproved introduction of additional frameworks, databases, or infrastructure services.

---

## 11. Milestones

| Milestone | Scope | Exit Gate |
| :--- | :--- | :--- |
| **M1: Foundation & Governance** | Documentation suite, Next.js + Tailwind setup, Firebase Data Connect + PostgreSQL baseline, Auth & RBAC | Schema validated; `/api/v1/health` and auth verified |
| **M2: SaaS, Branches & Catalog** | Businesses, subscriptions, branches, users, employees, categories, and products | Tenant/branch isolation and quota checks passing |
| **M3: Inventory & Procurement** | Branch inventory, adjustments, ledger, inter-branch transfers, suppliers, and Purchase Orders | Atomic `@transaction` stock updates verified |
| **M4: CRM & POS Sales** | Customers, leads, deals, interactions, POS orders, 1:1 invoices, payments, and refunds | Zero negative stock; idempotent payment tests passing |
| **M5: Expenses, Alerts & Reports** | Branch expenses, notifications, and sales/inventory/CRM reporting | Full end-to-end QA and local build passing |
| **M6: Release Readiness** | Staging dry-run, backup verification, and final review | Explicit user approval for any push or deployment |

---

## 12. Acceptance Criteria

A milestone or feature is accepted only when:
1. All functional requirements in [PRD.md](file:///d:/vaniga%20valagam/docs/PRD.md) and endpoint contracts in [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md) for that milestone are met.
2. Cross-tenant (`business_id`) and cross-branch (`branch_id`) access attempts are verified to fail with `403 Forbidden` or `404 Not Found`.
3. Transactional operations (`sales`, `purchases`, `inventory` transfers, `payments`) pass concurrency and rollback checks without negative stock or duplicate records.
4. Linter, type-check, production build, and automated tests pass locally with zero critical or high-severity defects.

---

## 13. Project Completion Requirements

The project is considered complete when:
- All milestones (`M1`–`M6`) pass acceptance criteria.
- All documentation in `/docs` accurately reflects the implemented system.
- Local verification, database validation, and security checks are complete.
- Any remote repository push or environment deployment has been executed **only** after explicit user approval in accordance with [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md).

---

## 14. Change Management

Any modification to the approved technology stack, database schema, API contracts, included modules, or project exclusions must follow a formal change process:
1. **Change Request:** Document the proposed change, affected modules, and impact on security, schema, or timeline.
2. **Impact Review:** Assess alignment with [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), and [SECURITY.md](file:///d:/vaniga%20valagam/docs/SECURITY.md).
3. **Explicit Approval:** Obtain explicit user approval before implementing any scope or technology stack change.
4. **Documentation Sync:** Update the relevant `/docs` files to reflect the approved change.
