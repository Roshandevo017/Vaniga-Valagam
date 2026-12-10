# Vaniga Valagam – System Architecture

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:**  
- **Frontend:** Next.js  
- **CSS:** Tailwind CSS  
- **Backend:** Next.js  
- **Database Connectivity:** Firebase Data Connect  
- **Database:** PostgreSQL  

---

## 1. Overall System Architecture

Vaniga Valagam is structured as a unified, multi-tenant **Next.js** full-stack web application backed by **PostgreSQL** through **Firebase Data Connect**. The architecture enforces strict separation between presentation, server-side API/business logic, typed data connectivity, and relational storage.

### System Architecture Diagram

```mermaid
flowchart TD
    User["User Browser / POS Terminal"] -->|HTTPS| NextFE["Next.js Frontend (App Router & Tailwind CSS)"]
    NextFE -->|REST JSON /api/v1| NextBE["Next.js Backend (Route Handlers & Middleware)"]
    NextBE -->|Auth & Tenant Context| AuthLayer["Authentication & RBAC Enforcement"]
    NextBE -->|Typed Queries & Mutations| FDC["Firebase Data Connect"]
    FDC -->|Parameterized SQL & Transactions| PG[("PostgreSQL Database")]
```

### Core Architectural Layers
1. **Presentation Layer (Next.js Frontend + Tailwind CSS):** Renders server-rendered and interactive client views for CRM, Retail Catalog, Inventory, POS/Orders, and Reporting.
2. **Application & API Layer (Next.js Backend):** Exposes `/api/v1/*` Route Handlers responsible for authentication verification, tenant and branch resolution, RBAC enforcement, input validation, and orchestration.
3. **Data Access Layer (Firebase Data Connect):** Provides strongly typed GraphQL-backed queries, mutations, and ACID `@transaction` operations compiled to parameterized SQL.
4. **Persistence Layer (PostgreSQL):** Stores multi-tenant relational data with tenant and branch foreign keys, constraints, and indexes.

---

## 2. Next.js Frontend Architecture

The frontend uses the **Next.js App Router** to combine Server Components (for initial data loading, layout shells, and route protection) with Client Components (for interactive forms, POS checkout, tables, and real-time UI state).

### Frontend Organization
- **App Router Layouts & Route Groups:**
  - Public routes: Sign-in, tenant onboarding, and session recovery views.
  - Protected workspace routes: Dashboard, CRM (Customers, Leads, Deals, Interactions), Retail (Categories, Products, Inventory, Suppliers, Purchase Orders), POS & Orders, Reports, and Tenant/Store Administration.
- **Server vs. Client Component Boundary:**
  - **Server Components** handle layout composition, initial session checks, and non-interactive shell rendering.
  - **Client Components** manage interactive workflows such as POS cart calculations, paginated/filtered data tables, modal dialogs, and form submissions to `/api/v1/*`.
- **API Communication:** Client components communicate exclusively with Next.js backend `/api/v1/*` endpoints over HTTPS JSON, ensuring no privileged database logic is exposed to the browser.

---

## 3. Tailwind CSS UI Architecture

The user interface is styled with **Tailwind CSS** using a utility-first, design-token-driven approach for consistency across multi-tenant workspaces and retail/POS screens.

- **Design Tokens & Theme Configuration:** Centralized color palette, typography scale, spacing, border radii, and status colors (e.g., success, warning, low-stock alert, error) configured in Tailwind CSS.
- **Composable UI Primitives:** Reusable presentation patterns for data tables, filter toolbars, badges, form inputs, drawers, and KPI summary cards.
- **Responsive & POS-Ready Layouts:**
  - Adaptive sidebar + topbar shell for desktop back-office management (CRM, Inventory, Reports).
  - Touch-friendly, high-contrast grid and cart layouts for retail Point-of-Sale (POS) terminals and tablet viewports.
- **Accessibility:** Consistent focus rings, semantic landmarks, and high-contrast text utilities built directly with Tailwind CSS classes.

---

## 4. Next.js Backend Architecture

The **Next.js Backend** implements the RESTful API layer under `/api/v1/*` (as specified in [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md)).

### Request Processing Pipeline
1. **Request Intake & Correlation:** Assigns or propagates `X-Request-ID` and enforces `application/json` content types.
2. **Authentication Middleware:** Extracts and verifies the bearer token or HTTP-only session cookie.
3. **Tenant & Branch Context Resolution:** Resolves `tenantId`, `userId`, `role`, and authorized `storeIds` from the verified session.
4. **RBAC Authorization:** Validates that the user's role permits the requested operation and target store/branch.
5. **Schema & Business Validation:** Rejects unknown fields, validates UUIDs, monetary precision, quantities, and state transitions.
6. **Data Connect Invocation:** Calls the corresponding Firebase Data Connect query or `@transaction` mutation with server-derived `tenantId`.
7. **Standardized Response & Error Mapping:** Returns uniform `{ success, data, meta }` or `{ success, error, meta }` JSON envelopes.

---

## 5. Firebase Data Connect Integration

**Firebase Data Connect** acts as the exclusive bridge between the Next.js backend and PostgreSQL.

- **Typed Schema & Operations:** Domain entities, relationships, queries (`List*`, `Get*`, `Search*`), and mutations (`Create*`, `Update*`, `Adjust*`) are defined in Firebase Data Connect.
- **Server-Side Execution:** All operational queries and mutations are executed from Next.js backend Route Handlers using server credentials, ensuring `tenantId` is always injected by trusted server logic.
- **Transactional Integrity:** Multi-step retail workflows—such as creating an order while decrementing store inventory, or receiving a purchase order while incrementing stock—execute inside Data Connect `@transaction` blocks so PostgreSQL commits or rolls back atomically.
- **SQL Injection Protection:** All parameters are bound safely by Data Connect rather than string-concatenated SQL.

---

## 6. PostgreSQL Database Architecture

**PostgreSQL** provides ACID-compliant relational persistence for all SaaS, CRM, and Retail data.

### Core Entity Domains
- **SaaS & Access Domain:** `tenants`, `stores` (branches), `users`, `user_store_assignments`, `audit_logs`.
- **CRM Domain:** `customers`, `leads`, `deals`, `interactions`.
- **Retail Catalog & Supply Chain Domain:** `categories`, `products`, `suppliers`, `purchase_orders`, `purchase_order_items`.
- **Inventory & Sales Domain:** `inventory` (per `store_id` + `product_id`), `inventory_ledger`, `orders`, `order_items`, `payments`, `refunds`.

### Database Design Principles
- **Tenant Foreign Keys:** Every tenant-owned table includes a non-null `tenant_id` column indexed for fast tenant-scoped filtering.
- **Composite Uniqueness:** Business keys such as product `sku`, store `code`, and customer `phone`/`email` are unique per `tenant_id` rather than globally, allowing independent tenants to use overlapping codes.
- **Referential Integrity & Soft Deletes:** Foreign keys enforce valid relationships across stores, products, customers, and orders; archival uses soft-delete timestamps/flags (`is_active`, `deleted_at`) to preserve historical financial and audit records.

---

## 7. Application Data Flow

The following sequence illustrates a standard end-to-end transactional flow (e.g., creating a POS order).

```mermaid
sequenceDiagram
    participant UI as "Next.js Frontend (Tailwind UI)"
    participant API as "Next.js Backend (/api/v1/orders)"
    participant FDC as "Firebase Data Connect"
    participant PG as "PostgreSQL"

    UI->>API: "POST /api/v1/orders (Token, Idempotency-Key, Payload)"
    API->>API: "Verify Token, Resolve tenantId & storeId, Check RBAC"
    API->>API: "Validate Request Schema & Line Items"
    API->>FDC: "Execute CreateOrderWithItems (@transaction)"
    FDC->>PG: "BEGIN; Check & Decrement inventory; INSERT orders & order_items; COMMIT"
    PG-->>FDC: "Transaction Committed (Order Record)"
    FDC-->>API: "Typed Order Result"
    API-->>UI: "201 Created (Standard JSON Envelope)"
```

---

## 8. Authentication Flow

Authentication ensures every request entering the Next.js backend is tied to a verified identity, active tenant, and explicit role.

```mermaid
sequenceDiagram
    participant User as "User (Browser)"
    participant FE as "Next.js Frontend"
    participant BE as "Next.js Backend"
    participant FDC as "Firebase Data Connect"
    participant PG as "PostgreSQL"

    User->>FE: "Submit Credentials"
    FE->>BE: "Authenticate Request"
    BE->>BE: "Verify Identity & Issue/Validate Session Token"
    BE->>FDC: "Query User Tenant & Store Assignments"
    FDC->>PG: "SELECT user, tenant_id, role, store_ids"
    PG-->>FDC: "Membership & Role Data"
    FDC-->>BE: "User Context"
    BE-->>FE: "Authenticated Session (Token / HTTP-Only Cookie)"
    FE->>BE: "Subsequent /api/v1/* Request with Token"
    BE->>BE: "Validate Token & Enforce Tenant/Role Claims"
```

---

## 9. Multi-Tenant Architecture

Vaniga Valagam uses a **Shared-Database, Shared-Schema with Logical Tenant Isolation** model in PostgreSQL.

- **Tenant Boundary:** Each business organization is represented by a `tenants` record with a unique `tenant_id` (UUID).
- **Server-Enforced Scoping:** `tenant_id` is never derived solely from unverified client input. The Next.js backend resolves `tenant_id` from the authenticated user's verified session/membership and passes it into every Firebase Data Connect operation.
- **Per-Tenant Configuration:** Currency, tax rules, subscription status, and custom CRM/retail settings are stored per tenant.
- **Cross-Tenant Protection:** Any attempt to access a resource ID belonging to another `tenant_id` fails lookup/authorization and returns `403 Forbidden` or `404 Not Found`.

---

## 10. Business and Branch Isolation

Within a single tenant (business), operations are further partitioned by **Store / Branch (`store_id`)**.

```mermaid
flowchart TD
    Platform["Vaniga Valagam Platform"] --> T1["Tenant A (Business 1)"]
    Platform --> T2["Tenant B (Business 2)"]

    T1 --> S1["Branch 1 (store_id: A1)"]
    T1 --> S2["Branch 2 (store_id: A2)"]

    S1 --> INV1["Branch A1 Inventory & POS Orders"]
    S2 --> INV2["Branch A2 Inventory & POS Orders"]

    T1 --> SharedCRM["Tenant-Wide Product Catalog & CRM Customers"]
```

### Isolation Rules
- **Tenant-Wide Shared Resources:** Product catalog definitions, categories, suppliers, and customer CRM profiles are shared across a tenant's branches so customers and SKUs remain unified.
- **Branch-Isolated Operational Data:** Stock levels (`inventory`), inventory ledger entries, POS orders, cash/payment drawers, and local store staff assignments are isolated by `store_id`.
- **Role-Based Branch Access:**
  - `TENANT_ADMIN` and `ACCOUNTANT` can view and manage data across all branches of their tenant.
  - `STORE_MANAGER` and `SALES_ASSOCIATE` are restricted to their assigned `store_id`(s); requests targeting another branch within the same tenant are rejected with `403 Forbidden`.
- **Inter-Branch Transfers:** Moving stock between branches requires an explicit `/api/v1/inventory/transfers` operation executed inside a Data Connect `@transaction` that atomically decrements the source branch and increments the destination branch while recording both ledger entries.

---

## 11. Module Interaction Diagram

The diagram below shows how major business modules interact across the Next.js backend and Firebase Data Connect layer.

```mermaid
flowchart LR
    Tenants["Tenants & Stores Module"] --> Users["Users & RBAC Module"]
    Users --> CRM["CRM Module (Customers, Leads, Deals, Interactions)"]
    Users --> Catalog["Retail Catalog (Categories, Products)"]
    Tenants --> Inventory["Inventory Module (Stock & Transfers)"]
    Catalog --> Inventory
    Suppliers["Suppliers & Purchase Orders"] -->|Receive Stock| Inventory
    Catalog --> Orders["POS & Orders Module"]
    CRM -->|Link Customer| Orders
    Inventory -->|Reserve & Deduct Stock| Orders
    Orders --> Payments["Payments & Refunds Module"]
    Orders --> Reports["Analytics & Reporting Module"]
    CRM --> Reports
    Inventory --> Reports
```
