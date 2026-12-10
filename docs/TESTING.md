# Vaniga Valagam – Testing Strategy & Quality Assurance Plan

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [PRD.md](file:///d:/vaniga%20valagam/docs/PRD.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), [PAYMENT-FLOW.md](file:///d:/vaniga%20valagam/docs/PAYMENT-FLOW.md), [SECURITY.md](file:///d:/vaniga%20valagam/docs/SECURITY.md), [SOW.md](file:///d:/vaniga%20valagam/docs/SOW.md)

---

## 1. Testing Strategy

Vaniga Valagam follows a **layered, risk-based testing strategy** executed locally and in isolated test/staging environments prior to any approved release:

1. **Unit & Validation Testing:** Fast verification of input schemas, pricing/tax calculations, state transitions, and RBAC permission helpers.
2. **Integration & Database Testing:** End-to-end verification of Next.js `/api/v1/*` Route Handlers communicating with PostgreSQL through Firebase Data Connect, including `@transaction` atomicity and constraint enforcement.
3. **Security & Multi-Tenant Isolation Testing:** Explicit negative testing to confirm zero cross-tenant (`business_id`) and cross-branch (`branch_id`) leakage.
4. **UI & User Acceptance Testing (UAT):** Verification of Next.js + Tailwind CSS workflows across desktop back-office and POS viewports against [PRD.md](file:///d:/vaniga%20valagam/docs/PRD.md) and [SOW.md](file:///d:/vaniga%20valagam/docs/SOW.md).

> **Governance:** All test execution, bug fixing, and verification occur locally or in approved staging environments. In strict compliance with [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), never automatically push code or deploy to any environment.

---

## 2. Functional Testing

Validates that every module behaves according to [PRD.md](file:///d:/vaniga%20valagam/docs/PRD.md) and [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md):
- **CRM:** Customer creation/segmentation, lead stage progression (`NEW` → `CONVERTED`/`LOST`), deal pipeline updates, and interaction logging.
- **Retail Catalog:** Category hierarchy, product creation with tenant-unique SKUs, soft archival, and tax/pricing rules.
- **Suppliers & Purchases:** Supplier CRUD, PO creation, and receiving goods into branch inventory.
- **Expenses & Notifications:** Recording branch expenses by category/date and triggering/marking read low-stock or PO notifications.

---

## 3. UI Testing (Next.js & Tailwind CSS)

- **Responsive Layout Verification:** Test desktop back-office views (sidebar, tables, drawers) and tablet/touch POS checkout views across standard breakpoints.
- **Form & Validation Feedback:** Verify inline validation errors, disabled submit states during requests, loading skeletons, and empty-state views.
- **Error Handling:** Confirm `401`, `403`, `409`, `422`, and `500` API responses render clear user-facing messages without breaking UI state or exposing raw technical traces.
- **Accessibility:** Verify keyboard navigation, focus states, and readable contrast across Tailwind CSS components.

---

## 4. Integration & API Testing

Validates `/api/v1/*` contracts against [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md):
- **Response Envelopes:** Verify `{ success: true, data, meta }` on success and `{ success: false, error, meta }` on failure.
- **HTTP Status Codes:** Verify accurate status mapping (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`).
- **Pagination, Filtering & Sorting:** Test `page`, `limit` (enforcing `1`–`100`), `sortBy`, `sortOrder`, `search`, and date-range filters.
- **Input Validation:** Verify unknown fields are rejected, invalid UUIDs fail, and decimal/integer bounds are enforced.
- **Data Connect Integration:** Verify Next.js Route Handlers invoke the expected typed Firebase Data Connect queries and `@transaction` mutations.

---

## 5. Database Testing (PostgreSQL & Firebase Data Connect)

- **Schema & Constraints:** Verify `NOT NULL`, `FOREIGN KEY` (`ON DELETE RESTRICT` on transactional tables), `UNIQUE(business_id, ...)` composite keys, and `CHECK` constraints (`quantity_on_hand >= 0`, `amount > 0`, `0 <= tax_rate <= 100`).
- **Transaction Rollback:** Simulate mid-transaction failures (e.g., 2nd line item in an order has insufficient stock) and confirm the entire `@transaction` rolls back with zero partial `sales`, `sale_items`, `invoices`, or `inventory_ledger` rows written.
- **Index Effectiveness:** Verify paginated queries and reporting aggregations use `(business_id, branch_id)` and time-series indexes without full-table scans on seeded datasets.

---

## 6. Authentication & Authorization Testing

### Authentication Testing
- Missing, malformed, or expired `Authorization: Bearer <token>` returns `401 Unauthorized`.
- Deactivated user (`users.is_active = FALSE`) is immediately rejected with `401` or `403` even with a previously issued token.
- `/api/v1/health` remains accessible without authentication.

### Authorization Testing (RBAC)
- Verify each role (`PLATFORM_ADMIN`, `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `INVENTORY_MANAGER`, `ACCOUNTANT`) can access only its permitted endpoints.
- Verify `SALES_ASSOCIATE` cannot create branches, delete products, or alter subscription settings (`403 Forbidden`).
- Verify `ACCOUNTANT` cannot mutate inventory or create POS orders (`403 Forbidden`).

---

## 7. Multi-Tenant & Branch Isolation Testing

- **Cross-Tenant Isolation (`business_id`):** Authenticate as Business A and attempt `GET`, `PATCH`, or `DELETE` on Business B's customer, product, order, or invoice UUIDs; verify all attempts return `403` or `404`.
- **Client Spoofing Prevention:** Pass Business B's `businessId` in `X-Tenant-ID` or request body while authenticated as Business A; verify the backend rejects the request or ignores untrusted body values.
- **Branch Isolation (`branch_id`):** Authenticate as a `STORE_MANAGER` or `SALES_ASSOCIATE` assigned only to Branch 1 and attempt to read/create orders or adjust stock for Branch 2 of the same business; verify rejection with `403 Forbidden`.

---

## 8. POS, Billing & Inventory Testing

### POS & Billing Testing
- **Atomic Sale + Invoice:** Creating an order decrements `inventory.quantity_on_hand`, creates `sales`, `sale_items` (with snapshot `unit_price` and tax), creates a 1:1 `invoices` record, and appends `inventory_ledger` (`SALE`).
- **Snapshot Integrity:** Updating a product's `unit_price` in the catalog does not alter previously created `sale_items` or `invoices`.
- **Concurrent Checkout:** Two simultaneous POS orders competing for the last unit of stock result in one `201 Created` and one `422 Unprocessable Entity` (`INSUFFICIENT_STOCK`) with stock remaining `0` (never `-1`).

### Inventory Testing
- **Adjustments:** Positive (`RESTOCK`, `RETURN`) and negative (`DAMAGE`, `AUDIT`) adjustments update `inventory` and append `inventory_ledger`; adjustments that would drop stock below `0` fail with `422`.
- **Inter-Branch Transfers:** Transferring stock from Branch A to Branch B atomically decrements Branch A (`TRANSFER_OUT`) and increments Branch B (`TRANSFER_IN`).
- **PO Receiving:** Receiving a Purchase Order increments the target branch's `inventory` and records `PURCHASE_RECEIPT` in `inventory_ledger`.

---

## 9. Payment Flow & Subscription Testing

### Payment Flow Testing (Gateway-Agnostic)
- **Split & Partial Payments:** Recording partial `CASH` + partial `UPI` payments updates `sales.payment_status` from `UNPAID` → `PARTIAL` → `PAID` and `invoices.status` to `PAID` only when net paid equals `grand_total`.
- **Overpayment Guard:** Attempting to pay more than the remaining balance fails with `422 Unprocessable Entity`.
- **Idempotency:** Repeating a `POST /api/v1/orders/:orderId/payments` request with the same `Idempotency-Key` does not create a duplicate `payments` row.
- **Refunds:** Recording a refund (`type = 'REFUND'`) updates `sales.payment_status` and creates an audit trail.

### Subscription Testing
- **Plan Quotas:** Creating a 2nd branch on `FREE` (`max_branches = 1`) or an 11th user on `BASIC` (`max_users = 10`) is rejected with `403` / `422`.
- **Upgrades & Downgrades:** Upgrading activates higher quotas immediately upon verified payment; downgrading is blocked if active branches/users exceed the lower plan's limits.
- **Expiry & Renewal:** Expired subscriptions (`CANCELLED` / `EXPIRED`) block operational writes while allowing `TENANT_ADMIN` read/renewal access.

---

## 10. Performance & Security Testing

- **Performance Testing:** Measure p95 response times for paginated `/api/v1/products`, `/api/v1/customers`, `/api/v1/orders`, and `/api/v1/reports/*` under seeded multi-tenant data volumes; verify POS order creation remains fast under concurrent branch activity.
- **Security Testing:**
  - Verify SQL injection payloads in `search` and body fields are neutralized by Firebase Data Connect parameterized queries.
  - Verify XSS payloads in customer/product fields are safely escaped in Next.js/Tailwind UI.
  - Verify rate limiting triggers `429 Too Many Requests` on burst traffic.
  - Verify production error responses never leak stack traces, SQL errors, or secrets.

---

## 11. User Acceptance Testing (UAT)

Conducted with business stakeholders in Staging prior to release approval:
- End-to-end **Lead-to-Cash** walkthrough (Lead → Customer → POS Order → Invoice → Payment → Sales Report).
- End-to-end **Procure-to-Stock** walkthrough (Low-Stock Alert → Purchase Order → Goods Receipt → Updated Stock).
- Multi-branch manager sign-off confirming branch isolation, receipt accuracy, and UI usability.

---

## 12. Key Test Cases & Expected Results

| Test ID | Category | Scenario | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-01** | Auth | Call `GET /api/v1/customers` without `Authorization` header | `401 Unauthorized` with `UNAUTHORIZED` error code |
| **TC-02** | Multi-Tenant | Business A user requests Business B's `orderId` | `403 Forbidden` or `404 Not Found`; zero Business B data returned |
| **TC-03** | Branch Isolation | Branch 1 `SALES_ASSOCIATE` posts order for Branch 2 | `403 Forbidden`; order not created |
| **TC-04** | POS & Inventory | Order 5 units when Branch 1 has 3 units on hand | `422 Unprocessable Entity` (`INSUFFICIENT_STOCK`); stock remains 3 |
| **TC-05** | Concurrency | Two simultaneous orders for the last 1 unit of SKU-100 | One succeeds (`201`), one fails (`422`); `quantity_on_hand = 0` |
| **TC-06** | Payments | Retry `POST /payments` with identical `Idempotency-Key` | No duplicate payment row created; balance remains accurate |
| **TC-07** | Payments | Pay `600.00` on `500.00` invoice | `422 Unprocessable Entity`; overpayment rejected |
| **TC-08** | Subscriptions | `FREE` plan business attempts to create 2nd branch | Rejected (`403` / `422`); branch count remains 1 |
| **TC-09** | Purchases | Receive PO with 10 units at Branch 1 | `purchases.status = 'RECEIVED'`; Branch 1 stock `+10`; `inventory_ledger` appended |
| **TC-10** | Validation | Send unknown field `isAdmin: true` in `POST /customers` | `400` / `422` validation error; field rejected |

---

## 13. Bug Reporting and Verification

1. **Defect Logging:** Every defect must record Environment, Module, Role/Tenant context, Steps to Reproduce, Actual Result, Expected Result, and Severity (`Critical`, `High`, `Medium`, `Low`).
2. **Root-Cause Fix:** Reproduce the bug with a failing automated test case, fix the underlying cause without weakening constraints or skipping assertions, and verify locally.
3. **Regression Verification:** Re-run the failed test case plus related module and multi-tenant isolation tests before closing the defect.

---

## 14. Testing Completion Criteria

Testing is complete and ready for release review only when:
1. **100% of Critical and High-severity defects** are resolved and verified.
2. **All automated unit, integration, RBAC, multi-tenant isolation, and transactional tests** pass after the final code edit.
3. **Next.js production build, linter, and type checks** pass cleanly with zero errors.
4. **UAT sign-off** is obtained from stakeholders, and explicit user approval is requested before any `git push` or deployment per [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md).
