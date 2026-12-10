# Vaniga Valagam – Database Schema Design

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Database:** PostgreSQL  
**Connectivity Layer:** Firebase Data Connect  
**Related Documentation:** [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md), [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md)

---

## 1. Database Architecture

Vaniga Valagam uses a **PostgreSQL** relational database managed and accessed exclusively through **Firebase Data Connect**.

### Key Architectural Characteristics
- **Shared-Database, Shared-Schema Multi-Tenancy:** All tenant businesses share the same PostgreSQL schema, with logical isolation enforced via a non-null `business_id` (tenant identifier) on every business-owned table.
- **Typed Data Access:** Application reads and writes are declared as strongly typed Firebase Data Connect queries and mutations rather than ad-hoc raw SQL strings.
- **UUID Primary Keys:** All entities use `UUID` primary keys (`uuid`) to prevent sequential ID enumeration across tenants.
- **Auditability & Soft Deletes:** Core master records (`businesses`, `branches`, `users`, `customers`, `products`, `suppliers`, `employees`) use `is_active` and `deleted_at` columns rather than hard deletes to preserve historical invoices, payments, and stock ledgers.
- **UTC Timestamps:** All `created_at`, `updated_at`, and transactional timestamps use `TIMESTAMPTZ` stored in UTC.

---

## 2. Business-Level Tenant Isolation & Branch-Level Relationships

### Business-Level Tenant Isolation (`business_id`)
- Every tenant-owned table includes `business_id UUID NOT NULL` referencing `businesses(id)`.
- Business-scoped unique keys (such as product `sku`, branch `code`, customer `phone`, or invoice `invoice_number`) are defined as **composite unique constraints** paired with `business_id` (e.g., `(business_id, sku)`).
- Firebase Data Connect operations require `businessId` resolved from the verified server session, preventing cross-tenant reads or writes.

### Branch-Level Data Relationships (`branch_id`)
- Within a business, physical or online retail locations are modeled in `branches`.
- **Tenant-Wide Entities:** `categories`, `products`, `suppliers`, `customers`, `subscriptions`, and `roles` belong to `business_id` and are shared across all branches of that business.
- **Branch-Scoped Entities:** `inventory`, `inventory_ledger`, `sales`, `invoices`, `payments`, `purchases`, `expenses`, and `employees` (primary branch) reference both `business_id` and `branch_id` so stock, POS revenue, and local expenses remain strictly partitioned by branch.

---

## 3. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    BUSINESSES ||--o{ SUBSCRIPTIONS : "subscribes_to"
    BUSINESSES ||--o{ BRANCHES : "operates"
    BUSINESSES ||--o{ USERS : "employs_accounts"
    BUSINESSES ||--o{ ROLES : "defines"
    BUSINESSES ||--o{ CUSTOMERS : "owns"
    BUSINESSES ||--o{ CATEGORIES : "organizes"
    BUSINESSES ||--o{ PRODUCTS : "sells"
    BUSINESSES ||--o{ SUPPLIERS : "sources_from"
    BUSINESSES ||--o{ NOTIFICATIONS : "receives"

    USERS ||--o| EMPLOYEES : "has_profile"
    USERS }o--o{ ROLES : "assigned_via_user_roles"
    BRANCHES ||--o{ EMPLOYEES : "stationed_at"
    BRANCHES }o--o{ USERS : "accessed_via_user_branches"

    CATEGORIES ||--o{ PRODUCTS : "classifies"
    BRANCHES ||--o{ INVENTORY : "holds_stock"
    PRODUCTS ||--o{ INVENTORY : "tracked_in"

    SUPPLIERS ||--o{ PURCHASES : "fulfills"
    BRANCHES ||--o{ PURCHASES : "receives"
    PURCHASES ||--o{ PURCHASE_ITEMS : "contains"
    PRODUCTS ||--o{ PURCHASE_ITEMS : "ordered_as"

    CUSTOMERS ||--o{ SALES : "places"
    BRANCHES ||--o{ SALES : "processes"
    USERS ||--o{ SALES : "created_by"
    SALES ||--o{ SALE_ITEMS : "contains"
    PRODUCTS ||--o{ SALE_ITEMS : "sold_as"

    SALES ||--|| INVOICES : "billed_by"
    INVOICES ||--o{ PAYMENTS : "settled_by"
    SALES ||--o{ PAYMENTS : "paid_via"

    BRANCHES ||--o{ EXPENSES : "incurs"
    USERS ||--o{ NOTIFICATIONS : "targeted_to"
```

---

## 4. Relationship Types Summary

| Relationship Type | Entities | Description |
| :--- | :--- | :--- |
| **One-to-One (1:1)** | `sales` ↔ `invoices` | Each confirmed sale generates one primary tax invoice (`sale_id` unique in `invoices`). |
| **One-to-One (1:1)** | `users` ↔ `employees` | A user account maps to at most one employee HR/payroll profile (`user_id` unique in `employees`). |
| **One-to-Many (1:N)** | `businesses` → `branches`, `customers`, `products`, `subscriptions` | A business owns multiple branches, customers, products, and subscription records over time. |
| **One-to-Many (1:N)** | `branches` → `inventory`, `sales`, `purchases`, `expenses` | Each branch maintains its own stock, sales, purchase receipts, and operational expenses. |
| **One-to-Many (1:N)** | `sales` → `sale_items`, `purchases` → `purchase_items` | Header-detail pattern for retail transactions and procurement orders. |
| **Many-to-Many (M:N)** | `users` ↔ `roles` (via `user_roles`) | Users can hold one or more roles, and roles apply to multiple users. |
| **Many-to-Many (M:N)** | `users` ↔ `branches` (via `user_branches`) | Staff members can be assigned access to one or multiple branches within a business. |

---

## 5. Table Definitions

### 5.1 SaaS Platform, Businesses & Subscriptions

#### `businesses`
Represents each SaaS tenant organization.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Unique business/tenant identifier |
| `name` | `VARCHAR(150)` | `NOT NULL` | Registered business name |
| `slug` | `VARCHAR(80)` | `NOT NULL, UNIQUE` | URL-safe tenant identifier |
| `email` | `VARCHAR(255)` | `NOT NULL` | Primary business contact email |
| `phone` | `VARCHAR(30)` | `NULL` | Primary contact phone (E.164) |
| `currency` | `CHAR(3)` | `NOT NULL DEFAULT 'INR'` | ISO 4217 currency code |
| `tax_identifier` | `VARCHAR(50)` | `NULL` | GSTIN / VAT / Tax ID |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Tenant active status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Last update timestamp |

#### `subscriptions`
Tracks SaaS subscription plans, billing cycles, and quotas per business.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Subscription identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `plan_code` | `VARCHAR(40)` | `NOT NULL` | Plan tier (`STARTER`, `GROWTH`, `ENTERPRISE`) |
| `status` | `VARCHAR(30)` | `NOT NULL` | `TRIAL`, `ACTIVE`, `PAST_DUE`, `CANCELLED` |
| `billing_cycle` | `VARCHAR(20)` | `NOT NULL` | `MONTHLY`, `ANNUAL` |
| `max_branches` | `INTEGER` | `NOT NULL, CHECK (max_branches >= 1)` | Allowed branch limit |
| `max_users` | `INTEGER` | `NOT NULL, CHECK (max_users >= 1)` | Allowed user seat limit |
| `amount` | `NUMERIC(12,2)` | `NOT NULL, CHECK (amount >= 0)` | Subscription fee |
| `current_period_start` | `TIMESTAMPTZ` | `NOT NULL` | Current billing period start |
| `current_period_end` | `TIMESTAMPTZ` | `NOT NULL` | Current billing period end |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |

---

### 5.2 Branches, Users, Roles & Employees

#### `branches`
Physical or online store locations belonging to a business.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Branch identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `name` | `VARCHAR(120)` | `NOT NULL` | Branch display name |
| `code` | `VARCHAR(20)` | `NOT NULL, UNIQUE(business_id, code)` | Branch short code (e.g., `CHN-01`) |
| `phone` | `VARCHAR(30)` | `NULL` | Branch phone |
| `email` | `VARCHAR(255)` | `NULL` | Branch email |
| `address_line1` | `VARCHAR(255)` | `NOT NULL` | Street address |
| `city` | `VARCHAR(100)` | `NOT NULL` | City |
| `state` | `VARCHAR(100)` | `NOT NULL` | State / Province |
| `postal_code` | `VARCHAR(20)` | `NOT NULL` | Postal / ZIP code |
| `country` | `CHAR(2)` | `NOT NULL` | ISO 3166-1 alpha-2 country code |
| `timezone` | `VARCHAR(60)` | `NOT NULL` | IANA timezone |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Active flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Last update timestamp |

#### `users`
Application user accounts authenticated into Vaniga Valagam.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | User identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `auth_uid` | `VARCHAR(128)` | `NOT NULL, UNIQUE` | External identity provider UID |
| `email` | `VARCHAR(255)` | `NOT NULL, UNIQUE(business_id, email)` | Login email |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | User display name |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Account active status |
| `last_login_at` | `TIMESTAMPTZ` | `NULL` | Most recent login timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |

#### `roles`
RBAC roles available within a business.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Role identifier |
| `business_id` | `UUID` | `NULL, FK -> businesses(id)` | `NULL` for system roles; set for custom tenant roles |
| `code` | `VARCHAR(40)` | `NOT NULL, UNIQUE(business_id, code)` | e.g., `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` |
| `name` | `VARCHAR(80)` | `NOT NULL` | Human-readable role title |
| `description` | `TEXT` | `NULL` | Role scope summary |

#### `user_roles` (Many-to-Many Join Table)
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `user_id` | `UUID` | `PRIMARY KEY (user_id, role_id), FK -> users(id)` | User reference |
| `role_id` | `UUID` | `PRIMARY KEY (user_id, role_id), FK -> roles(id)` | Role reference |
| `assigned_at` | `TIMESTAMPTZ` | `NOT NULL` | Assignment timestamp |

#### `user_branches` (Many-to-Many Join Table)
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `user_id` | `UUID` | `PRIMARY KEY (user_id, branch_id), FK -> users(id)` | User reference |
| `branch_id` | `UUID` | `PRIMARY KEY (user_id, branch_id), FK -> branches(id)` | Authorized branch |
| `assigned_at` | `TIMESTAMPTZ` | `NOT NULL` | Assignment timestamp |

#### `employees`
HR and operational staff profiles (1:1 optional link to `users`).
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Employee identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Primary assigned branch |
| `user_id` | `UUID` | `NULL, UNIQUE, FK -> users(id)` | Linked application user account (1:1) |
| `employee_code` | `VARCHAR(30)` | `NOT NULL, UNIQUE(business_id, employee_code)` | Internal staff code |
| `first_name` | `VARCHAR(80)` | `NOT NULL` | First name |
| `last_name` | `VARCHAR(80)` | `NOT NULL` | Last name |
| `phone` | `VARCHAR(30)` | `NOT NULL` | Contact phone |
| `job_title` | `VARCHAR(80)` | `NOT NULL` | Operational title |
| `hire_date` | `DATE` | `NOT NULL` | Date joined |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Active employment status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |

---

### 5.3 CRM – Customers

#### `customers`
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Customer identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `first_name` | `VARCHAR(80)` | `NOT NULL` | First name |
| `last_name` | `VARCHAR(80)` | `NULL` | Last name |
| `email` | `VARCHAR(255)` | `NULL, UNIQUE(business_id, email)` | Customer email |
| `phone` | `VARCHAR(30)` | `NOT NULL, UNIQUE(business_id, phone)` | Customer phone (E.164) |
| `segment` | `VARCHAR(30)` | `NOT NULL DEFAULT 'RETAIL'` | `RETAIL`, `WHOLESALE`, `VIP` |
| `loyalty_points` | `INTEGER` | `NOT NULL DEFAULT 0, CHECK (loyalty_points >= 0)` | Accumulated loyalty points |
| `tags` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Customer classification tags |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Active status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Last update timestamp |

---

### 5.4 Retail Catalog & Inventory

#### `categories`
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Category identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `parent_id` | `UUID` | `NULL, FK -> categories(id)` | Optional parent category for hierarchy |
| `name` | `VARCHAR(100)` | `NOT NULL, UNIQUE(business_id, name)` | Category name |
| `description` | `TEXT` | `NULL` | Category description |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Active flag |

#### `products`
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Product identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `category_id` | `UUID` | `NOT NULL, FK -> categories(id)` | Product category |
| `sku` | `VARCHAR(50)` | `NOT NULL, UNIQUE(business_id, sku)` | Stock Keeping Unit |
| `barcode` | `VARCHAR(50)` | `NULL` | EAN/UPC barcode |
| `name` | `VARCHAR(150)` | `NOT NULL` | Product name |
| `description` | `TEXT` | `NULL` | Detailed description |
| `unit_price` | `NUMERIC(12,2)` | `NOT NULL, CHECK (unit_price >= 0)` | Selling price |
| `cost_price` | `NUMERIC(12,2)` | `NOT NULL DEFAULT 0, CHECK (cost_price >= 0)` | Purchase cost |
| `tax_rate` | `NUMERIC(5,2)` | `NOT NULL DEFAULT 0, CHECK (tax_rate >= 0 AND tax_rate <= 100)` | Tax percentage |
| `unit` | `VARCHAR(20)` | `NOT NULL DEFAULT 'PCS'` | `PCS`, `KG`, `LTR`, `BOX` |
| `reorder_level` | `INTEGER` | `NOT NULL DEFAULT 5, CHECK (reorder_level >= 0)` | Low-stock threshold |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Active status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Last update timestamp |

#### `inventory`
Branch-specific stock levels for each product.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Inventory record identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Target branch |
| `product_id` | `UUID` | `NOT NULL, FK -> products(id)` | Target product |
| `quantity_on_hand` | `INTEGER` | `NOT NULL DEFAULT 0, CHECK (quantity_on_hand >= 0)` | Available sellable stock |
| `reserved_quantity` | `INTEGER` | `NOT NULL DEFAULT 0, CHECK (reserved_quantity >= 0)` | Stock reserved by pending orders |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Last stock movement timestamp |
| **Composite Constraint** | — | `UNIQUE (branch_id, product_id)` | One inventory row per product per branch |

#### `inventory_ledger`
Immutable audit trail of every stock movement.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Ledger entry identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Branch where movement occurred |
| `product_id` | `UUID` | `NOT NULL, FK -> products(id)` | Product moved |
| `quantity_delta` | `INTEGER` | `NOT NULL, CHECK (quantity_delta <> 0)` | Positive or negative stock change |
| `reason` | `VARCHAR(30)` | `NOT NULL` | `SALE`, `PURCHASE_RECEIPT`, `RESTOCK`, `DAMAGE`, `RETURN`, `TRANSFER_OUT`, `TRANSFER_IN`, `AUDIT` |
| `reference_id` | `UUID` | `NULL` | Linked `sale_id`, `purchase_id`, or transfer ID |
| `performed_by` | `UUID` | `NOT NULL, FK -> users(id)` | User who triggered movement |
| `notes` | `VARCHAR(500)` | `NULL` | Optional explanation |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Movement timestamp |

---

### 5.5 Suppliers & Purchases

#### `suppliers`
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Supplier identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `name` | `VARCHAR(150)` | `NOT NULL` | Vendor name |
| `contact_name` | `VARCHAR(120)` | `NULL` | Primary contact person |
| `email` | `VARCHAR(255)` | `NULL` | Vendor email |
| `phone` | `VARCHAR(30)` | `NOT NULL` | Vendor phone |
| `tax_identifier` | `VARCHAR(50)` | `NULL` | Vendor GSTIN / VAT |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Active flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |

#### `purchases`
Purchase Orders (POs) placed with suppliers for a specific branch.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Purchase order identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Receiving branch |
| `supplier_id` | `UUID` | `NOT NULL, FK -> suppliers(id)` | Vendor |
| `po_number` | `VARCHAR(40)` | `NOT NULL, UNIQUE(business_id, po_number)` | Human-readable PO number |
| `status` | `VARCHAR(30)` | `NOT NULL` | `DRAFT`, `ORDERED`, `RECEIVED`, `CANCELLED` |
| `total_amount` | `NUMERIC(12,2)` | `NOT NULL, CHECK (total_amount >= 0)` | Total PO value |
| `ordered_at` | `TIMESTAMPTZ` | `NULL` | Issue timestamp |
| `received_at` | `TIMESTAMPTZ` | `NULL` | Goods receipt timestamp |
| `created_by` | `UUID` | `NOT NULL, FK -> users(id)` | Creating user |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |

#### `purchase_items`
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Line item identifier |
| `purchase_id` | `UUID` | `NOT NULL, FK -> purchases(id)` | Parent purchase order |
| `product_id` | `UUID` | `NOT NULL, FK -> products(id)` | Ordered product |
| `quantity_ordered` | `INTEGER` | `NOT NULL, CHECK (quantity_ordered >= 1)` | Ordered units |
| `quantity_received` | `INTEGER` | `NOT NULL DEFAULT 0, CHECK (quantity_received >= 0)` | Received units |
| `unit_cost` | `NUMERIC(12,2)` | `NOT NULL, CHECK (unit_cost >= 0)` | Agreed unit cost |

---

### 5.6 Sales, Invoices, Payments & Expenses

#### `sales`
Retail and POS sales orders.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Sale identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Selling branch |
| `customer_id` | `UUID` | `NULL, FK -> customers(id)` | Optional linked customer (walk-in if `NULL`) |
| `created_by` | `UUID` | `NOT NULL, FK -> users(id)` | Sales associate |
| `order_number` | `VARCHAR(40)` | `NOT NULL, UNIQUE(business_id, order_number)` | Human-readable order number |
| `channel` | `VARCHAR(20)` | `NOT NULL` | `POS`, `ONLINE`, `PHONE` |
| `status` | `VARCHAR(30)` | `NOT NULL` | `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED` |
| `payment_status` | `VARCHAR(30)` | `NOT NULL` | `UNPAID`, `PARTIAL`, `PAID`, `REFUNDED` |
| `subtotal` | `NUMERIC(12,2)` | `NOT NULL, CHECK (subtotal >= 0)` | Pre-discount, pre-tax sum |
| `discount_total` | `NUMERIC(12,2)` | `NOT NULL DEFAULT 0, CHECK (discount_total >= 0)` | Total discount |
| `tax_total` | `NUMERIC(12,2)` | `NOT NULL DEFAULT 0, CHECK (tax_total >= 0)` | Total tax |
| `grand_total` | `NUMERIC(12,2)` | `NOT NULL, CHECK (grand_total >= 0)` | Final payable amount |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Sale timestamp |

#### `sale_items`
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Line item identifier |
| `sale_id` | `UUID` | `NOT NULL, FK -> sales(id)` | Parent sale |
| `product_id` | `UUID` | `NOT NULL, FK -> products(id)` | Sold product |
| `quantity` | `INTEGER` | `NOT NULL, CHECK (quantity >= 1)` | Units sold |
| `unit_price` | `NUMERIC(12,2)` | `NOT NULL, CHECK (unit_price >= 0)` | Snapshot price at sale time |
| `discount_amount` | `NUMERIC(12,2)` | `NOT NULL DEFAULT 0, CHECK (discount_amount >= 0)` | Line-level discount |
| `tax_amount` | `NUMERIC(12,2)` | `NOT NULL DEFAULT 0, CHECK (tax_amount >= 0)` | Line-level tax |
| `line_total` | `NUMERIC(12,2)` | `NOT NULL, CHECK (line_total >= 0)` | Net line total |

#### `invoices`
Tax invoice generated for a sale (1:1 with `sales`).
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Invoice identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Issuing branch |
| `sale_id` | `UUID` | `NOT NULL, UNIQUE, FK -> sales(id)` | Linked sale (1:1) |
| `invoice_number` | `VARCHAR(40)` | `NOT NULL, UNIQUE(business_id, invoice_number)` | Sequential tax invoice number |
| `issued_at` | `TIMESTAMPTZ` | `NOT NULL` | Invoice issue timestamp |
| `due_at` | `TIMESTAMPTZ` | `NULL` | Payment due date |
| `total_amount` | `NUMERIC(12,2)` | `NOT NULL, CHECK (total_amount >= 0)` | Total billed amount |
| `status` | `VARCHAR(30)` | `NOT NULL` | `ISSUED`, `PAID`, `VOID` |

#### `payments`
Payment and refund transactions against sales/invoices.
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Payment identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Branch collecting payment |
| `sale_id` | `UUID` | `NOT NULL, FK -> sales(id)` | Linked sale |
| `invoice_id` | `UUID` | `NULL, FK -> invoices(id)` | Linked invoice |
| `method` | `VARCHAR(30)` | `NOT NULL` | `CASH`, `CARD`, `UPI`, `BANK_TRANSFER` |
| `type` | `VARCHAR(20)` | `NOT NULL DEFAULT 'PAYMENT'` | `PAYMENT`, `REFUND` |
| `amount` | `NUMERIC(12,2)` | `NOT NULL, CHECK (amount > 0)` | Transaction amount |
| `reference_no` | `VARCHAR(100)` | `NULL` | External gateway/POS reference |
| `idempotency_key` | `UUID` | `NULL, UNIQUE(business_id, idempotency_key)` | Duplicate payment guard |
| `paid_at` | `TIMESTAMPTZ` | `NOT NULL` | Payment timestamp |

#### `expenses`
Branch operational expenses (rent, utilities, local supplies).
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Expense identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `branch_id` | `UUID` | `NOT NULL, FK -> branches(id)` | Incurring branch |
| `category` | `VARCHAR(60)` | `NOT NULL` | e.g., `RENT`, `UTILITIES`, `MAINTENANCE`, `MARKETING` |
| `amount` | `NUMERIC(12,2)` | `NOT NULL, CHECK (amount > 0)` | Expense amount |
| `expense_date` | `DATE` | `NOT NULL` | Date incurred |
| `description` | `VARCHAR(500)` | `NULL` | Expense notes |
| `recorded_by` | `UUID` | `NOT NULL, FK -> users(id)` | Staff recording expense |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |

---

### 5.7 Notifications

#### `notifications`
In-app and operational alerts (e.g., low stock, PO received, payment alerts).
| Column | Data Type | Keys & Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Notification identifier |
| `business_id` | `UUID` | `NOT NULL, FK -> businesses(id)` | Owning business |
| `user_id` | `UUID` | `NOT NULL, FK -> users(id)` | Recipient user |
| `branch_id` | `UUID` | `NULL, FK -> branches(id)` | Optional branch context |
| `type` | `VARCHAR(40)` | `NOT NULL` | `LOW_STOCK`, `ORDER_ALERT`, `PO_RECEIVED`, `SYSTEM` |
| `title` | `VARCHAR(150)` | `NOT NULL` | Short alert title |
| `message` | `TEXT` | `NOT NULL` | Alert body |
| `is_read` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Read status |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | Creation timestamp |

---

## 6. Indexing Requirements

To maintain sub-second query performance for paginated API endpoints and multi-tenant reports:

- **Tenant & Branch Composite Indexes:** Every tenant-scoped table must have an index leading with `business_id`, and branch-scoped tables (`inventory`, `sales`, `invoices`, `payments`, `purchases`, `expenses`) must have composite indexes on `(business_id, branch_id)`.
- **Time-Series Reporting Indexes:** `(business_id, branch_id, created_at DESC)` on `sales`, `inventory_ledger`, and `payments` (`paid_at DESC`) for date-range reports.
- **Lookup & Search Indexes:**
  - `products`: `(business_id, category_id, is_active)` and `(business_id, barcode)`.
  - `customers`: `(business_id, phone)` and `(business_id, segment)`.
  - `notifications`: `(business_id, user_id, is_read, created_at DESC)` for unread badge queries.
- **Foreign Key Indexes:** All foreign key columns (`sale_id`, `purchase_id`, `product_id`, `customer_id`, `supplier_id`) must be indexed to optimize joins and referential checks.

---

## 7. Constraints & Data Integrity Requirements

- **Referential Integrity:** Foreign keys enforce valid parent-child relationships (`ON DELETE RESTRICT` for transactional tables like `sales`, `invoices`, `payments`, and `inventory_ledger` so financial/stock history cannot be orphaned).
- **Domain Check Constraints:**
  - Non-negative quantities on `inventory.quantity_on_hand >= 0` and `inventory.reserved_quantity >= 0`.
  - Positive quantities on `sale_items.quantity >= 1` and `purchase_items.quantity_ordered >= 1`.
  - Non-negative monetary amounts on prices, totals, taxes, and discounts.
  - Valid percentage bounds (`0 <= tax_rate <= 100`).
- **Tenant-Scoped Uniqueness:** Composite unique constraints prevent duplicate SKUs, branch codes, invoice numbers, or customer phone numbers within the same business while allowing reuse across different businesses.
- **Idempotency Enforcement:** Unique constraint on `(business_id, idempotency_key)` in `payments` prevents duplicate charges on network retries.

---

## 8. Transaction Management (Firebase Data Connect)

Multi-table operations must execute inside **Firebase Data Connect `@transaction` mutations** backed by PostgreSQL ACID transactions:

1. **POS / Retail Sale Creation:**
   - Verify and decrement `inventory.quantity_on_hand` (fails and rolls back if any item would go below `0`).
   - Insert `sales` and `sale_items`.
   - Insert `invoices` (1:1).
   - Insert `inventory_ledger` entries (`SALE`).
2. **Purchase Order Receiving:**
   - Update `purchases.status` to `RECEIVED` and `purchase_items.quantity_received`.
   - Upsert/increment `inventory.quantity_on_hand` for the receiving `branch_id`.
   - Insert `inventory_ledger` entries (`PURCHASE_RECEIPT`).
3. **Inter-Branch Stock Transfer:**
   - Decrement source branch `inventory.quantity_on_hand` (atomic check `>= 0`).
   - Increment destination branch `inventory.quantity_on_hand`.
   - Insert paired `TRANSFER_OUT` and `TRANSFER_IN` `inventory_ledger` rows.
4. **Payment & Invoice Settlement:**
   - Insert `payments` row (enforcing `idempotency_key`).
   - Recalculate and update `sales.payment_status` and `invoices.status` atomically.
