# Vaniga Valagam – Security Architecture & Controls

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md), [PAYMENT-FLOW.md](file:///d:/vaniga%20valagam/docs/PAYMENT-FLOW.md), [DEPLOYMENT.md](file:///d:/vaniga%20valagam/docs/DEPLOYMENT.md)

---

## 1. Authentication Architecture

Vaniga Valagam authenticates every user before granting access to protected Next.js routes or `/api/v1/*` endpoints:
- **Server-Side Token Verification:** Clients present a signed ID token (`Authorization: Bearer <id_token>`) or an HTTP-only session cookie. The Next.js backend verifies token signature, expiration, issuer, and active user status (`users.is_active = TRUE`) on every protected request.
- **No Unauthenticated Business Access:** Only `/api/v1/health` and public sign-in/registration flows are accessible without an authenticated session.
- **Identity Mapping:** Verified `auth_uid` claims map to `users.id`, `users.business_id`, assigned `roles`, and authorized `branches`.

---

## 2. Authorization & Role-Based Access Control (RBAC)

Authorization follows **Least Privilege** and **Default Deny** principles across all Next.js backend Route Handlers:

| RBAC Role | Scope | Allowed Capabilities |
| :--- | :--- | :--- |
| `PLATFORM_ADMIN` | Platform | Tenant provisioning, subscription lifecycle, system health |
| `TENANT_ADMIN` | Entire `business_id` | Full access to branches, users, roles, catalog, CRM, inventory, sales, payments, expenses, reports |
| `STORE_MANAGER` | Assigned `branch_id`(s) | Local store operations, staff supervision, stock audits/adjustments, POS orders, refunds within store authority |
| `SALES_ASSOCIATE` | Assigned `branch_id`(s) | CRM customers, leads, deals, interactions, and POS order/payment creation |
| `INVENTORY_MANAGER` | `business_id` / Assigned `branch_id`(s) | Categories, products, suppliers, purchase orders, stock adjustments, inter-branch transfers |
| `ACCOUNTANT` | Entire `business_id` | Read-only operational data; invoices, payments, refunds, expenses, financial reports |

- Requests lacking the required role for an endpoint return `403 Forbidden`.

---

## 3. Multi-Tenant Data Isolation

Vaniga Valagam uses a **Shared-Database, Shared-Schema** PostgreSQL model with strict logical tenant isolation:
- **Server-Derived `business_id`:** `business_id` is always resolved from the verified user session on the Next.js backend—never trusted blindly from client request bodies or query parameters.
- **Mandatory Tenant Scoping:** Every tenant-owned table includes `business_id UUID NOT NULL` and every Data Connect query/mutation filters by `businessId`.
- **Cross-Tenant Rejection:** Any attempt to read, update, or delete a resource belonging to another `business_id` is rejected with `403 Forbidden` or `404 Not Found` (preventing resource enumeration).

---

## 4. Business-Level & Branch-Level Access Restrictions

### Business-Level Restrictions
- **Subscription Quota & Status Enforcement:** Expired or cancelled subscriptions (`subscriptions.status`) block operational writes (`POST`, `PATCH`, `DELETE`) with `403 Forbidden`, while preserving `TENANT_ADMIN` read/renewal access.
- **Quota Limits:** Creating branches or users beyond `max_branches` / `max_users` is rejected at the backend.

### Branch-Level Restrictions (`branch_id`)
- **Branch-Isolated Data:** `inventory`, `inventory_ledger`, `sales`, `invoices`, `payments`, `purchases`, and `expenses` are partitioned by `branch_id`.
- **Staff Branch Binding:** `STORE_MANAGER` and `SALES_ASSOCIATE` users are validated against `user_branches`. Targeting a `branch_id` outside their assigned branches returns `403 Forbidden`.
- **Tenant-Wide Roles:** `TENANT_ADMIN` and `ACCOUNTANT` can query across all branches belonging to their `business_id`.

---

## 5. Firebase Data Connect Security

- **Server-Only Execution for Privileged Ops:** Operational queries and mutations execute from Next.js backend Route Handlers using server credentials, never directly from unverified browser clients.
- **Parameterized Operations:** All inputs pass through strongly typed Firebase Data Connect variables, eliminating raw SQL string concatenation.
- **Transactional Boundaries:** Multi-table mutations (POS order + stock deduction, PO receiving + stock increment, inter-branch transfers, payment settlement) run inside `@transaction` blocks so partial writes roll back on any failure or constraint violation.

---

## 6. PostgreSQL Security

- **Network Isolation:** PostgreSQL is never exposed to public internet clients; connections are restricted to Firebase Data Connect and authorized migration/admin channels over SSL/TLS (`sslmode=require`).
- **Least-Privilege Database Roles:** Application runtime credentials hold only the permissions required for Data Connect operations, separate from administrative/migration credentials.
- **Database-Level Guardrails:** `NOT NULL`, `FOREIGN KEY`, `UNIQUE(business_id, ...)`, and `CHECK` constraints (`quantity_on_hand >= 0`, `amount > 0`) enforce data integrity even at the storage layer.

---

## 7. Data Validation

- **Strict Schema Validation:** All `/api/v1/*` route handlers validate path parameters, query parameters, and JSON bodies before invoking Data Connect.
- **Unknown Field Rejection:** Unexpected fields in request payloads are rejected (`400` / `422`) to prevent mass-assignment attacks.
- **Type & Domain Checks:** Enforce UUID v4 formats, E.164 phone numbers, ISO 8601 UTC timestamps, bounded string lengths, non-negative integers for quantities, and 2-decimal precision for monetary values.

---

## 8. Session Management

- **Short-Lived Tokens & Secure Cookies:** Authentication tokens have bounded lifetimes; when stored in cookies, cookies must use `HttpOnly`, `Secure`, and `SameSite=Lax` (or `Strict`) flags.
- **Immediate Revocation on Offboarding:** Deactivating a user (`users.is_active = FALSE`) immediately blocks subsequent API requests even if an existing token has not yet expired.
- **Idle & Re-Authentication Controls:** Sensitive administrative actions (e.g., role elevation, subscription changes) require an active, recently verified session.

---

## 9. Secure API Access

- **HTTPS/TLS Only:** All client-to-Next.js traffic requires HTTPS (TLS 1.2+).
- **Security Headers:** Enforce `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`.
- **Strict CORS Policy:** `Access-Control-Allow-Origin` is restricted to explicitly allow-listed Next.js frontend origins; wildcard `*` is prohibited for credentialed requests.
- **Rate Limiting:** Apply per-IP and per-tenant rate limits across `/api/v1/*` (with tighter thresholds on auth, export, and write endpoints), returning `429 Too Many Requests`.

---

## 10. Sensitive Information Protection

- **Secret Management:** Service account keys, database URLs, and signing secrets reside strictly in environment variables or secret managers—never in source control, client bundles (`NEXT_PUBLIC_*`), or documentation.
- **Log Redaction:** Application and audit logs must never record passwords, bearer tokens, private keys, or full payment details.
- **Sanitized Error Responses:** Production API responses return structured error codes (`VALIDATION_ERROR`, `FORBIDDEN`, `INTERNAL_ERROR`) without stack traces, PostgreSQL error messages, or internal schema names.

---

## 11. Payment Security

- **Gateway-Agnostic & Zero Card Storage:** Vaniga Valagam stores no raw card numbers, CVVs, or banking PINs in PostgreSQL—only `method`, `amount`, `status`, and external `reference_no`.
- **Server-Side Price & Balance Calculation:** Subscription fees, order totals, taxes, and remaining invoice balances are calculated exclusively on the Next.js backend.
- **Idempotency Keys:** Payment and order creation endpoints require/enforce `Idempotency-Key` (`UNIQUE(business_id, idempotency_key)`) to prevent duplicate charges on retries.
- **Provider Signature Verification:** External payment provider callbacks/webhooks must pass cryptographic signature verification before activating subscriptions or settling invoices.

---

## 12. Data Backup and Recovery

- **Automated Backups:** Daily automated PostgreSQL snapshots in Staging and Production, plus Point-in-Time Recovery (PITR) via WAL archiving in Production.
- **Encrypted & Isolated Storage:** Backups are encrypted at rest and stored separately from primary database compute.
- **Tested Recovery:** Periodic restore drills verify snapshot integrity and Recovery Time Objective (RTO), and a pre-migration snapshot is mandatory before any approved schema change (per [DEPLOYMENT.md](file:///d:/vaniga%20valagam/docs/DEPLOYMENT.md)).

---

## 13. Security Monitoring & Audit Logging

- **Audit Trail:** All state-changing operations (`POST`, `PATCH`, `DELETE`), role changes, stock adjustments, refunds, and auth failures (`401`, `403`) log `requestId`, `businessId`, `branchId`, `userId`, `action`, `resourceId`, and `timestamp`.
- **Anomaly Detection:** Monitor spikes in `401`/`403` responses (credential stuffing or IDOR probing), `429` rate-limit hits, and `500`/`503` errors.
- **Health Monitoring:** Continuous probing of `GET /api/v1/health` for API and Data Connect/PostgreSQL availability.

---

## 14. Common Security Threats and Prevention

| Threat | Risk in Multi-Tenant Retail/CRM | Prevention Control in Vaniga Valagam |
| :--- | :--- | :--- |
| **SQL Injection (SQLi)** | Unauthorized database read/write across tenants | Parameterized queries/mutations via Firebase Data Connect only; no raw SQL concatenation |
| **IDOR / Broken Object Level Auth** | User in Business A or Branch 1 accessing Business B or Branch 2 records | Server-resolved `business_id` + `user_branches` validation on every resource lookup |
| **Broken Authentication** | Spoofed identity or stale access after employee offboarding | Server-side token verification + `users.is_active` check on every request |
| **Mass Assignment** | Client injecting `role`, `businessId`, or `grandTotal` in JSON body | Strict schema validation rejecting unknown fields; server-derived totals and tenant IDs |
| **Cross-Site Scripting (XSS)** | Malicious scripts in product descriptions or customer notes | React/Next.js automatic output escaping + `X-Content-Type-Options: nosniff` + input validation |
| **Cross-Site Request Forgery (CSRF)** | Unauthorized state changes via forged browser requests | `SameSite` cookie attributes, Bearer token auth, and strict CORS origin allow-listing |
| **Double-Spend / Replay Attacks** | Duplicate payments or double stock deduction on retry | `Idempotency-Key` uniqueness + PostgreSQL `@transaction` atomicity |
| **Denial of Service (DoS)** | Exhausting API or PostgreSQL resources via heavy queries | Per-IP/tenant rate limiting (`429`), pagination caps (`limit <= 100`), and indexed queries |
