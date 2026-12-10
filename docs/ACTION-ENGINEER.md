# Vaniga Valagam – Action Engineer Execution Guide

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Mandatory Governance:** Strictly adhere to [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md) at every stage.

---

## 1. Mandatory Rules & Approval Checkpoints

Before executing any task, the Action Engineer must enforce the non-negotiable rules defined in [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md):

1. **No Automatic Git Push:** Never automatically push code to GitHub or any remote repository. Pushing requires explicit user approval.
2. **No Automatic Deployment:** Never automatically deploy code to any environment (staging, preview, or production). Deploying requires explicit user approval.
3. **No Bypass:** Never break, ignore, or bypass these two rules under any circumstances.

### Mandatory Approval Checkpoints
The engineer must pause and obtain explicit user approval before:
- Introducing any library, service, or technology outside the approved stack.
- Applying destructive database schema migrations or seeding production data.
- Changing API contracts, authentication mechanisms, or multi-tenant isolation rules.
- Executing any `git push` or remote repository sync.
- Executing any deployment command or CI/CD release trigger.

---

## 2. Engineer Responsibilities

- **Specification Alignment:** Implement features strictly according to [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md) and [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md).
- **Tenant & Branch Safety:** Ensure every query, mutation, API route, and UI view enforces `tenantId` and `storeId` isolation.
- **Code Quality & Maintainability:** Keep components modular, avoid duplicated business logic, and preserve existing comments and documentation.
- **Verification Before Completion:** Never mark a task complete until build checks, type checks, database validations, and relevant tests pass locally.

---

## 3. Step-by-Step Development Execution Process

### Step 1: Project Inspection
- Inspect the workspace directory structure, configuration files, environment templates, and current git status.
- Verify the active branch and confirm no unapproved remote push or deployment hooks are triggered.
- Confirm installed dependencies match the approved technology stack (Next.js, Tailwind CSS, Firebase Data Connect, PostgreSQL).

### Step 2: Documentation Review
- Read [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), and [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md) before writing or modifying any code.
- Identify any discrepancies or missing specifications and clarify them before implementation.

### Step 3: Requirement Understanding
- Break down the requested feature or module into:
  - User roles and permissions (`PLATFORM_ADMIN`, `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `INVENTORY_MANAGER`, `ACCOUNTANT`).
  - Tenant-wide vs. branch-isolated (`storeId`) data scope.
  - Required API endpoints, request/response schemas, and error cases.
  - PostgreSQL entities, relationships, and transactional boundaries.

### Step 4: Development Workflow
1. Work in small, verifiable vertical slices (Database/Data Connect -> Next.js Backend API -> Next.js/Tailwind Frontend -> Verification).
2. Keep local commits clean and scoped; never push to a remote repository without explicit approval.
3. Run linting, type checking, and local tests after each slice.

---

## 4. Module Implementation Sequence

Implement modules in dependency order so foundational tenant, auth, and catalog layers are stable before transactional retail and reporting modules:

1. **Core Platform & Auth Foundation:** Health check, authentication verification, tenant & store context resolution, RBAC middleware.
2. **Tenants, Stores & Users:** Tenant settings, branch (`stores`) management, user-to-store role assignments.
3. **Retail Catalog:** Product categories and product definitions (SKU, barcode, pricing, tax rates).
4. **Inventory Management:** Store-level stock records, stock adjustments, ledger entries, and inter-branch transfers.
5. **Suppliers & Purchase Orders:** Supplier directory, purchase order creation, and atomic PO receiving into store inventory.
6. **CRM Core:** Customers, leads, sales pipeline deals, and customer interactions/follow-ups.
7. **POS, Orders & Payments:** Order creation with atomic inventory deduction, order status transitions, payments, and refunds.
8. **Analytics & Reporting:** Sales summaries, inventory valuation, low-stock alerts, and CRM pipeline metrics.

---

## 5. Layer-by-Layer Execution Standards

### 5.1 PostgreSQL Integration
- Design and maintain normalized relational tables with explicit `tenant_id` foreign keys on all tenant-owned tables.
- Enforce composite unique constraints scoped to `tenant_id` (e.g., `(tenant_id, sku)`, `(tenant_id, code)`).
- Enforce `store_id` scoping on branch-isolated tables (`inventory`, `inventory_ledger`, `orders`).
- Add indexes on `(tenant_id)`, `(tenant_id, store_id)`, foreign keys, and frequently filtered/sorted columns.
- Use soft deletes (`is_active`, `deleted_at`) for entities referenced by historical orders or financial records.

### 5.2 Firebase Data Connect Integration
- Define typed Data Connect schema mappings, queries, and mutations aligned with the PostgreSQL schema.
- Require `tenantId` as an explicit parameter on all tenant-scoped operations.
- Wrap multi-step state changes (order creation + stock deduction, PO receiving + stock increment, inter-branch transfers) in `@transaction` mutations.
- Regenerate Data Connect typed SDK artifacts whenever schema or operation definitions change.

### 5.3 Database Validation
- Verify schema migrations apply cleanly against a local or development PostgreSQL instance without warnings or data loss.
- Validate foreign key constraints, unique constraints, non-negative stock check constraints, and transaction rollback behavior on simulated failures (e.g., insufficient stock).
- Confirm query plans and indexes support paginated filtering without full-table scans on large tenant tables.

### 5.4 Backend Development (Next.js Route Handlers)
- Implement REST endpoints under `/api/v1/*` matching [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md).
- Enforce the standard request pipeline:
  1. Parse and validate headers (`Authorization`, `Content-Type`, `Idempotency-Key`, `X-Request-ID`).
  2. Verify authentication token and resolve `userId`, `tenantId`, `role`, and authorized `storeIds`.
  3. Enforce RBAC and branch access checks.
  4. Strictly validate request parameters and JSON bodies (rejecting unknown fields).
  5. Execute Firebase Data Connect operations with server-derived `tenantId`.
  6. Return standardized `{ success, data, meta }` or `{ success, error, meta }` responses with accurate HTTP status codes.

### 5.5 Frontend Development (Next.js & Tailwind CSS)
- Build pages using Next.js App Router, separating Server Components (layout, auth gating) from Client Components (interactive tables, forms, POS cart).
- Style exclusively with Tailwind CSS following the project's design tokens, responsive breakpoints, and accessibility standards.
- Handle loading, empty, validation-error, and authorization-error states gracefully in the UI.
- Communicate with the backend strictly through `/api/v1/*` endpoints.

### 5.6 Security Implementation
- Verify tokens server-side on every protected endpoint; never trust client-supplied `tenantId` or `role` without session verification.
- Prevent IDOR by verifying resource ownership against `session.tenantId` and authorized `storeIds`.
- Use Data Connect parameterized operations exclusively to prevent SQL injection.
- Enforce idempotency keys on order creation, payment recording, and refund endpoints.
- Sanitize error responses in production so stack traces, SQL errors, and internal identifiers are never leaked.
- Record audit logs for state-changing actions and authentication/authorization failures without logging secrets or raw tokens.

---

## 6. Testing, Bug Fixing & Code Review

### Testing & Bug Fixing
- **Unit & Validation Tests:** Verify schema validation, RBAC permission checks, pricing/tax calculations, and state transition rules.
- **Integration Tests:** Verify `/api/v1/*` endpoints against Firebase Data Connect and PostgreSQL, including cross-tenant rejection (`403`/`404`), insufficient stock (`422`), and duplicate key conflicts (`409`).
- **UI & Workflow Verification:** Verify end-to-end user flows in the Next.js frontend (CRUD forms, pagination/filtering, POS checkout, error banners).
- **Bug Fixing:** Reproduce defects with a failing check or test case, fix the root cause (never mask symptoms), and re-run the affected test suite.

### Code Review Checklist
- [ ] Follows [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md) and [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md) with no unapproved technologies.
- [ ] Strict `tenantId` and `storeId` isolation enforced at API and Data Connect layers.
- [ ] No duplicated logic, overly complex functions, or unvalidated inputs.
- [ ] All `@transaction` boundaries verified for multi-table writes.
- [ ] No secrets, credentials, or environment-specific hardcoded URLs committed.

---

## 7. Documentation Updates & Completion Verification

### Documentation Updates
- Update `/docs/API-SPECIFICATION.md` if any approved endpoint, parameter, or error code changes.
- Update `/docs/ARCHITECTURE.md` if any approved module boundary or data flow changes.
- Do not create unrequested documentation files.

### Completion Verification Checklist
Before reporting a task as complete, confirm:
1. All requested requirements are implemented and verified.
2. Type checks, linter, build, and relevant automated tests pass after the final edit.
3. PostgreSQL schema and Firebase Data Connect operations are validated.
4. No automatic `git push` or deployment was executed, in strict compliance with [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md).
