# Vaniga Valagam – API Specification

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Backend:** Next.js (App Router API Route Handlers)  
**Database Connectivity:** Firebase Data Connect  
**Database:** PostgreSQL  

---

## 1. API Architecture

Vaniga Valagam exposes a RESTful JSON API implemented through **Next.js Backend Route Handlers** under the `/api/v1` base path. The Next.js backend acts as the authoritative application and security boundary between the Next.js frontend (and any authorized API clients) and the PostgreSQL database via **Firebase Data Connect**.

### Architectural Principles
- **Backend-for-Frontend (BFF) & REST Layer:** All client requests terminate at Next.js server-side route handlers. Direct client-to-database access is prohibited for privileged or multi-tenant administrative operations.
- **Multi-Tenant Isolation:** Every business resource is scoped to a `tenantId`. The `tenantId` is resolved server-side from the authenticated user's claims/session and validated against any tenant-scoped route or payload.
- **Data Access via Firebase Data Connect:** Next.js route handlers validate requests, enforce Role-Based Access Control (RBAC), and invoke strongly typed **Firebase Data Connect** queries and mutations, which execute parameterized SQL operations against **PostgreSQL**.
- **Stateless Request Processing:** Requests authenticate via bearer tokens or secure HTTP-only session cookies without relying on in-memory server session state.

```text
[Next.js Frontend]
       │  HTTPS / JSON (Bearer Token / Session Cookie)
       ▼
[Next.js Backend (/api/v1/*)]
       │  1. Authenticate & Resolve Tenant Context
       │  2. Authorize (RBAC)
       │  3. Validate Request Params & Body
       ▼
[Firebase Data Connect]
       │  Typed Queries & Mutations
       ▼
[PostgreSQL Database]
```

---

## 2. Base URL & Versioning

- **Base Path:** `/api/v1`
- **Content Type:** `application/json` (for all request and response bodies)
- **Character Encoding:** `UTF-8`
- **Timestamps:** ISO 8601 UTC format (e.g., `2026-12-03T11:15:00.000Z`)
- **Identifiers:** UUID v4 strings (e.g., `550e8400-e29b-41d4-a716-446655440000`)

---

## 3. Authentication Requirements

All endpoints—except `/api/v1/health` and public authentication endpoints—require a valid authenticated session.

### Required Headers
| Header | Required | Description |
| :--- | :--- | :--- |
| `Authorization` | Yes (unless using HTTP-only session cookie) | `Bearer <id_token>` issued by the identity provider |
| `Content-Type` | Yes (for `POST`, `PUT`, `PATCH`) | `application/json` |
| `X-Tenant-ID` | Conditional | Optional explicit tenant UUID for multi-tenant users; must match an authorized tenant membership |
| `Idempotency-Key` | Recommended (for `POST` payments/orders) | Unique client-generated UUID to prevent duplicate transactions |
| `X-Request-ID` | Optional | Client-supplied correlation ID echoed in responses and logs |

### Token Verification
1. The Next.js backend extracts the bearer token (or session cookie) on every protected route.
2. The token is verified server-side for signature, expiration, issuer, and active user status.
3. Custom claims or user-tenant mapping records provide `userId`, `tenantId`, and `role`.
4. Missing, expired, or malformed credentials return `401 Unauthorized`.

---

## 4. Authorization Requirements (RBAC & Tenant Isolation)

Vaniga Valagam enforces **Tenant Isolation** and **Role-Based Access Control (RBAC)** on every endpoint.

### Roles
| Role | Scope | Capabilities |
| :--- | :--- | :--- |
| `PLATFORM_ADMIN` | Global | Manage tenants, platform subscriptions, and system health |
| `TENANT_ADMIN` | Tenant | Full access to all stores, users, CRM, retail, inventory, and reports within their tenant |
| `STORE_MANAGER` | Store(s) | Manage store operations, staff, inventory, orders, and local CRM records |
| `SALES_ASSOCIATE` | Store(s) | Manage customers, leads, deals, interactions, and create/process POS orders |
| `INVENTORY_MANAGER` | Tenant / Store | Manage product catalog, categories, suppliers, purchase orders, and stock adjustments |
| `ACCOUNTANT` | Tenant | Read-only operational access; manage invoices, payments, refunds, and financial reports |

### Authorization Rules
- **Strict Tenant Scoping:** A user in Tenant A can never read, create, update, or delete resources belonging to Tenant B. Any cross-tenant access attempt returns `403 Forbidden` (or `404 Not Found` to avoid resource enumeration).
- **Least Privilege:** Endpoints check both the user's role and store assignment (where applicable) before invoking Firebase Data Connect.

---

## 5. Standard Response Structures & HTTP Status Codes

### Success Response Envelope (Single Resource)
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000"
  },
  "meta": {
    "requestId": "req_01JEC9A7B2K8M",
    "timestamp": "2026-12-03T11:15:00.000Z"
  }
}
```

### Success Response Envelope (Paginated Collection)
```json
{
  "success": true,
  "data": [],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 145,
      "totalPages": 8,
      "hasNextPage": true,
      "hasPrevPage": false
    },
    "requestId": "req_01JEC9A7B2K8M",
    "timestamp": "2026-12-03T11:15:00.000Z"
  }
}
```

### Error Response Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      {
        "field": "email",
        "message": "Must be a valid email address."
      }
    ]
  },
  "meta": {
    "requestId": "req_01JEC9A7B2K8M",
    "timestamp": "2026-12-03T11:15:00.000Z"
  }
}
```

### HTTP Status Codes
| Status Code | Meaning | Usage |
| :--- | :--- | :--- |
| `200 OK` | Success | Successful `GET`, `PUT`, `PATCH`, or action request |
| `201 Created` | Resource Created | Successful `POST` creating a new resource |
| `204 No Content` | Success (Empty Body) | Successful `DELETE` operation |
| `400 Bad Request` | Malformed Request | Invalid JSON syntax, invalid query parameter type, or missing required headers |
| `401 Unauthorized` | Unauthenticated | Missing, invalid, or expired authentication token |
| `403 Forbidden` | Unauthorized | Authenticated user lacks required role or tenant access |
| `404 Not Found` | Resource Missing | Target resource does not exist within the user's tenant |
| `409 Conflict` | State Conflict | Duplicate unique field (e.g., SKU, email), or concurrent stock/version conflict |
| `422 Unprocessable Entity` | Validation / Business Rule Failure | Schema validation failure or domain rule violation (e.g., insufficient stock) |
| `429 Too Many Requests` | Rate Limit Exceeded | Client exceeded allowed request quota |
| `500 Internal Server Error` | Server Failure | Unhandled backend or unexpected Data Connect error |
| `503 Service Unavailable` | Dependency Unavailable | Firebase Data Connect or PostgreSQL temporarily unreachable |

---

## 6. Pagination, Filtering & Sorting

All `GET` collection endpoints support standardized pagination, sorting, and filtering query parameters.

### Standard Query Parameters
| Parameter | Type | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `page` | integer | `1` | `>= 1` | 1-based page index |
| `limit` | integer | `20` | `1` to `100` | Number of records per page |
| `sortBy` | string | `createdAt` | Must be an allow-listed field per resource | Field to sort by |
| `sortOrder` | string | `desc` | `asc` \| `desc` | Sort direction |
| `search` | string | — | Max `100` chars | Case-insensitive partial match across resource search fields |
| `createdFrom` | string (ISO 8601) | — | Valid UTC timestamp | Filter records created on or after timestamp |
| `createdTo` | string (ISO 8601) | — | Valid UTC timestamp; `>= createdFrom` | Filter records created on or before timestamp |

### Example Paginated Request
```http
GET /api/v1/products?page=2&limit=25&categoryId=cat_123&isActive=true&sortBy=price&sortOrder=asc&search=cotton
Authorization: Bearer <id_token>
```

---

## 7. Validation Rules & Error Handling

### Global Validation Rules
- **Strict Schema Validation:** Unknown fields in request bodies are rejected (`400` or `422`) to prevent mass-assignment vulnerabilities.
- **UUIDs:** All path and foreign-key IDs must conform to UUID v4 format.
- **Monetary Values:** Represented as decimal numbers or stringified decimals with up to 2 decimal places (`>= 0.00`), paired with ISO 4217 currency codes (e.g., `INR`, `USD`).
- **Quantities:** Stock and order quantities must be integers (`>= 0` for stock, `>= 1` for order line items).
- **Strings:** Trimmed of leading/trailing whitespace; non-empty where required; bounded by maximum column lengths.
- **Dates:** Must be valid ISO 8601 UTC strings; date ranges must satisfy `endDate >= startDate`.

### Standard Error Codes
| Error Code | HTTP Status | Description |
| :--- | :--- | :--- |
| `INVALID_JSON` | `400` | Request body is not valid JSON |
| `VALIDATION_ERROR` | `422` | One or more fields failed schema validation |
| `UNAUTHORIZED` | `401` | Authentication token missing, expired, or invalid |
| `FORBIDDEN` | `403` | User lacks permission or attempted cross-tenant access |
| `NOT_FOUND` | `404` | Requested resource was not found |
| `CONFLICT` | `409` | Unique constraint violation (e.g., duplicate SKU or email) |
| `INSUFFICIENT_STOCK` | `422` | Requested order or transfer quantity exceeds available inventory |
| `INVALID_STATE_TRANSITION` | `422` | Workflow transition not permitted (e.g., cancelling a completed order) |
| `RATE_LIMITED` | `429` | Too many requests within the configured window |
| `DATA_CONNECT_ERROR` | `500` / `503` | Error executing Firebase Data Connect operation |
| `INTERNAL_ERROR` | `500` | Unexpected server error |

---

## 8. Major Module Endpoints (CRUD & Operations)

### 8.1 System Health
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Any | Verify Next.js API and Firebase Data Connect / PostgreSQL connectivity |

---

### 8.2 Tenants & Stores
Manages SaaS tenant profiles and physical/online retail store locations.

| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tenants/current` | Required | All Tenant Roles | Retrieve current tenant profile and subscription metadata |
| `PATCH` | `/api/v1/tenants/current` | Required | `TENANT_ADMIN` | Update current tenant settings (name, currency, tax config) |
| `GET` | `/api/v1/stores` | Required | All Tenant Roles | List stores belonging to the tenant |
| `POST` | `/api/v1/stores` | Required | `TENANT_ADMIN` | Create a new retail store |
| `GET` | `/api/v1/stores/:storeId` | Required | All Tenant Roles | Get store details |
| `PATCH` | `/api/v1/stores/:storeId` | Required | `TENANT_ADMIN`, `STORE_MANAGER` | Update store details or status |
| `DELETE` | `/api/v1/stores/:storeId` | Required | `TENANT_ADMIN` | Soft-delete/deactivate a store |

#### `POST /api/v1/stores` – Request Body
| Field | Type | Required | Validation |
| :--- | :--- | :--- | :--- |
| `name` | string | Yes | 2–120 chars |
| `code` | string | Yes | 2–20 uppercase alphanumeric/hyphen chars, unique per tenant |
| `phone` | string | No | E.164 format |
| `email` | string | No | Valid email |
| `address` | object | Yes | `{ line1, line2?, city, state, postalCode, country }` |
| `timezone` | string | Yes | Valid IANA timezone (e.g., `Asia/Kolkata`) |
| `isActive` | boolean | No | Default `true` |

#### Example Request & Response (`POST /api/v1/stores`)
```http
POST /api/v1/stores
Authorization: Bearer <id_token>
Content-Type: application/json
```
```json
{
  "name": "Chennai Flagship Store",
  "code": "CHN-01",
  "phone": "+914428150000",
  "email": "chennai@vanigavalagam.example",
  "address": {
    "line1": "42 Anna Salai",
    "city": "Chennai",
    "state": "Tamil Nadu",
    "postalCode": "600002",
    "country": "IN"
  },
  "timezone": "Asia/Kolkata"
}
```
```json
{
  "success": true,
  "data": {
    "id": "a3f1c2d4-5b6e-47f8-9a0b-1c2d3e4f5a6b",
    "tenantId": "11111111-2222-3333-4444-555555555555",
    "name": "Chennai Flagship Store",
    "code": "CHN-01",
    "phone": "+914428150000",
    "email": "chennai@vanigavalagam.example",
    "address": {
      "line1": "42 Anna Salai",
      "city": "Chennai",
      "state": "Tamil Nadu",
      "postalCode": "600002",
      "country": "IN"
    },
    "timezone": "Asia/Kolkata",
    "isActive": true,
    "createdAt": "2026-12-03T11:20:00.000Z"
  },
  "meta": {
    "requestId": "req_01JEC9B12345",
    "timestamp": "2026-12-03T11:20:00.000Z"
  }
}
```

---

### 8.3 Users & Role Assignments
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users` | Required | `TENANT_ADMIN`, `STORE_MANAGER` | List tenant users (filterable by `role`, `storeId`, `isActive`) |
| `POST` | `/api/v1/users` | Required | `TENANT_ADMIN` | Invite/create a user within the tenant |
| `GET` | `/api/v1/users/:userId` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, Self | Get user profile |
| `PATCH` | `/api/v1/users/:userId` | Required | `TENANT_ADMIN` | Update user role, assigned stores, or active status |
| `DELETE` | `/api/v1/users/:userId` | Required | `TENANT_ADMIN` | Deactivate/remove user from tenant |

---

### 8.4 CRM – Customers
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/customers` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `ACCOUNTANT` | List customers with pagination and search |
| `POST` | `/api/v1/customers` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Create a customer profile |
| `GET` | `/api/v1/customers/:customerId` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `ACCOUNTANT` | Get customer details & summary metrics |
| `PATCH` | `/api/v1/customers/:customerId` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Update customer details |
| `DELETE` | `/api/v1/customers/:customerId` | Required | `TENANT_ADMIN`, `STORE_MANAGER` | Soft-delete a customer |

#### `POST /api/v1/customers` – Request Body
| Field | Type | Required | Validation |
| :--- | :--- | :--- | :--- |
| `firstName` | string | Yes | 1–80 chars |
| `lastName` | string | No | 0–80 chars |
| `email` | string | No | Valid email, unique per tenant if provided |
| `phone` | string | Yes | E.164 format, unique per tenant |
| `segment` | string | No | `RETAIL` \| `WHOLESALE` \| `VIP` (default `RETAIL`) |
| `loyaltyPoints` | integer | No | `>= 0` (default `0`) |
| `tags` | array of strings | No | Max 10 tags, each max 30 chars |

#### Example Request & Response (`POST /api/v1/customers`)
```json
{
  "firstName": "Kavitha",
  "lastName": "Sundaram",
  "email": "kavitha.s@example.com",
  "phone": "+919840012345",
  "segment": "VIP",
  "tags": ["repeat-buyer", "festival-promo"]
}
```
```json
{
  "success": true,
  "data": {
    "id": "c7b8e9f0-1234-4567-89ab-cdef01234567",
    "tenantId": "11111111-2222-3333-4444-555555555555",
    "firstName": "Kavitha",
    "lastName": "Sundaram",
    "email": "kavitha.s@example.com",
    "phone": "+919840012345",
    "segment": "VIP",
    "loyaltyPoints": 0,
    "tags": ["repeat-buyer", "festival-promo"],
    "createdAt": "2026-12-03T11:25:00.000Z"
  },
  "meta": {
    "requestId": "req_01JEC9C98765",
    "timestamp": "2026-12-03T11:25:00.000Z"
  }
}
```

---

### 8.5 CRM – Leads, Deals & Interactions
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/leads` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | List leads (filter by `status`, `assignedTo`, `source`) |
| `POST` | `/api/v1/leads` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Create a new lead |
| `GET` | `/api/v1/leads/:leadId` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Get lead details |
| `PATCH` | `/api/v1/leads/:leadId` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Update lead stage (`NEW`, `CONTACTED`, `QUALIFIED`, `CONVERTED`, `LOST`) |
| `DELETE` | `/api/v1/leads/:leadId` | Required | `TENANT_ADMIN`, `STORE_MANAGER` | Delete a lead |
| `GET` | `/api/v1/deals` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | List sales pipeline deals |
| `POST` | `/api/v1/deals` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Create a deal linked to a customer |
| `PATCH` | `/api/v1/deals/:dealId` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Update deal value, stage, or expected close date |
| `DELETE` | `/api/v1/deals/:dealId` | Required | `TENANT_ADMIN`, `STORE_MANAGER` | Delete a deal |
| `GET` | `/api/v1/interactions` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | List customer interactions/follow-ups |
| `POST` | `/api/v1/interactions` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Log a call, email, store visit, or support note |

---

### 8.6 Retail – Categories & Products
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/categories` | Required | All Tenant Roles | List product categories |
| `POST` | `/api/v1/categories` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Create a product category |
| `PATCH` | `/api/v1/categories/:categoryId` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Update category |
| `DELETE` | `/api/v1/categories/:categoryId` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Delete category (rejected with `409` if products exist) |
| `GET` | `/api/v1/products` | Required | All Tenant Roles | List products (filter by `categoryId`, `isActive`, `minPrice`, `maxPrice`) |
| `POST` | `/api/v1/products` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Create a product |
| `GET` | `/api/v1/products/:productId` | Required | All Tenant Roles | Get product details |
| `PATCH` | `/api/v1/products/:productId` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Update product attributes or pricing |
| `DELETE` | `/api/v1/products/:productId` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Soft-delete/archive a product |

#### `POST /api/v1/products` – Request Body
| Field | Type | Required | Validation |
| :--- | :--- | :--- | :--- |
| `sku` | string | Yes | 2–50 chars, unique per tenant |
| `barcode` | string | No | 6–50 chars |
| `name` | string | Yes | 2–150 chars |
| `description` | string | No | Max 2000 chars |
| `categoryId` | UUID | Yes | Must exist in tenant |
| `unitPrice` | number | Yes | `>= 0.00`, max 2 decimal places |
| `costPrice` | number | No | `>= 0.00`, max 2 decimal places |
| `taxRate` | number | No | `0.00` to `100.00` |
| `unit` | string | Yes | `PCS` \| `KG` \| `LTR` \| `BOX` |
| `isActive` | boolean | No | Default `true` |

---

### 8.7 Retail – Inventory Management
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/inventory` | Required | All Tenant Roles | List stock levels (filter by `storeId`, `productId`, `lowStockOnly=true`) |
| `POST` | `/api/v1/inventory/adjustments` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER`, `STORE_MANAGER` | Record stock adjustment (`RESTOCK`, `DAMAGE`, `RETURN`, `AUDIT`) |
| `POST` | `/api/v1/inventory/transfers` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Transfer stock between two stores within the same tenant |

#### `POST /api/v1/inventory/adjustments` – Request Body
| Field | Type | Required | Validation |
| :--- | :--- | :--- | :--- |
| `storeId` | UUID | Yes | Must belong to tenant |
| `productId` | UUID | Yes | Must belong to tenant |
| `quantityDelta` | integer | Yes | Non-zero integer; resulting stock must be `>= 0` |
| `reason` | string | Yes | `RESTOCK` \| `DAMAGE` \| `RETURN` \| `AUDIT` |
| `notes` | string | No | Max 500 chars |

---

### 8.8 Retail – Suppliers & Purchase Orders
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/suppliers` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER`, `ACCOUNTANT` | List suppliers |
| `POST` | `/api/v1/suppliers` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Create a supplier |
| `PATCH` | `/api/v1/suppliers/:supplierId` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Update supplier |
| `DELETE` | `/api/v1/suppliers/:supplierId` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Soft-delete supplier |
| `GET` | `/api/v1/purchase-orders` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER`, `ACCOUNTANT` | List purchase orders |
| `POST` | `/api/v1/purchase-orders` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER` | Create a purchase order |
| `GET` | `/api/v1/purchase-orders/:poId` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER`, `ACCOUNTANT` | Get purchase order details |
| `POST` | `/api/v1/purchase-orders/:poId/receive` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER`, `STORE_MANAGER` | Mark PO items received and increment store inventory atomically |

---

### 8.9 Retail & POS – Orders & Payments
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/orders` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `ACCOUNTANT` | List orders (filter by `storeId`, `customerId`, `status`, `paymentStatus`) |
| `POST` | `/api/v1/orders` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE` | Create a retail/POS order and reserve/deduct inventory |
| `GET` | `/api/v1/orders/:orderId` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `ACCOUNTANT` | Get order with line items and payment history |
| `PATCH` | `/api/v1/orders/:orderId/status` | Required | `TENANT_ADMIN`, `STORE_MANAGER` | Update order status (`PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`) |
| `POST` | `/api/v1/orders/:orderId/payments` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `ACCOUNTANT` | Record a payment against an order |
| `POST` | `/api/v1/orders/:orderId/refunds` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `ACCOUNTANT` | Issue a full or partial refund |

#### `POST /api/v1/orders` – Request Body
| Field | Type | Required | Validation |
| :--- | :--- | :--- | :--- |
| `storeId` | UUID | Yes | Must belong to tenant |
| `customerId` | UUID | No | Must belong to tenant if provided |
| `channel` | string | Yes | `POS` \| `ONLINE` \| `PHONE` |
| `items` | array | Yes | Min 1 item: `{ productId (UUID), quantity (int >= 1), discountAmount? (number >= 0) }` |
| `notes` | string | No | Max 500 chars |

#### Example Request & Response (`POST /api/v1/orders`)
```http
POST /api/v1/orders
Authorization: Bearer <id_token>
Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
Content-Type: application/json
```
```json
{
  "storeId": "a3f1c2d4-5b6e-47f8-9a0b-1c2d3e4f5a6b",
  "customerId": "c7b8e9f0-1234-4567-89ab-cdef01234567",
  "channel": "POS",
  "items": [
    {
      "productId": "d9e8f7a6-5432-4109-8765-43210fedcba9",
      "quantity": 2,
      "discountAmount": 50.00
    }
  ]
}
```
```json
{
  "success": true,
  "data": {
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "orderNumber": "ORD-2026-000412",
    "storeId": "a3f1c2d4-5b6e-47f8-9a0b-1c2d3e4f5a6b",
    "customerId": "c7b8e9f0-1234-4567-89ab-cdef01234567",
    "channel": "POS",
    "status": "CONFIRMED",
    "paymentStatus": "UNPAID",
    "subtotal": 1000.00,
    "discountTotal": 50.00,
    "taxTotal": 171.00,
    "grandTotal": 1121.00,
    "currency": "INR",
    "createdAt": "2026-12-03T11:30:00.000Z"
  },
  "meta": {
    "requestId": "req_01JEC9D54321",
    "timestamp": "2026-12-03T11:30:00.000Z"
  }
}
```

---

### 8.10 Analytics & Reporting
| Method | Endpoint | Auth | Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/reports/sales-summary` | Required | `TENANT_ADMIN`, `STORE_MANAGER`, `ACCOUNTANT` | Aggregated revenue, order count, and average order value by date range/store |
| `GET` | `/api/v1/reports/inventory-valuation` | Required | `TENANT_ADMIN`, `INVENTORY_MANAGER`, `ACCOUNTANT` | Stock value and low-stock alert summary |
| `GET` | `/api/v1/reports/crm-pipeline` | Required | `TENANT_ADMIN`, `STORE_MANAGER` | Lead conversion rates and deal stage totals |

---

## 9. Firebase Data Connect Operations & Integration

Firebase Data Connect serves as the typed query and mutation layer over PostgreSQL. The Next.js backend invokes generated Data Connect server operations using server-side credentials.

### Integration Pattern
1. **Operation Definition:** All PostgreSQL reads and writes are declared as named **Queries** and **Mutations** in Firebase Data Connect.
2. **Server-Side Execution:** Next.js Route Handlers execute Data Connect operations after completing authentication, RBAC, and input validation.
3. **Tenant Enforcement:** Every Data Connect query and mutation requires `tenantId` as an explicit parameter derived from the verified server session—never trusted blindly from unverified client payloads.
4. **Atomic Transactions:** Multi-table operations (such as creating an order and decrementing store inventory, or receiving a purchase order and incrementing stock) execute inside Data Connect `@transaction` mutations to guarantee ACID consistency in PostgreSQL.

### Endpoint-to-Data-Connect Operation Mapping
| Module | API Endpoint | Data Connect Operation Type | Operation Name | PostgreSQL Impact |
| :--- | :--- | :--- | :--- | :--- |
| Stores | `GET /api/v1/stores` | Query | `ListStoresByTenant` | Filtered paginated `SELECT` on `stores` |
| Customers | `POST /api/v1/customers` | Mutation | `CreateCustomer` | `INSERT` into `customers` with tenant key |
| Products | `GET /api/v1/products` | Query | `SearchProducts` | Parameterized `SELECT` with category/price filters |
| Inventory | `POST /api/v1/inventory/adjustments` | Mutation (`@transaction`) | `AdjustInventoryStock` | `UPDATE` `inventory` + `INSERT` `inventory_ledger` |
| Purchase Orders | `POST /api/v1/purchase-orders/:poId/receive` | Mutation (`@transaction`) | `ReceivePurchaseOrder` | `UPDATE` `purchase_orders` + `UPDATE` `inventory` |
| Orders | `POST /api/v1/orders` | Mutation (`@transaction`) | `CreateOrderWithItems` | `INSERT` `orders` & `order_items` + `UPDATE` `inventory` |
| Payments | `POST /api/v1/orders/:orderId/payments` | Mutation (`@transaction`) | `RecordOrderPayment` | `INSERT` `payments` + `UPDATE` `orders.payment_status` |
| Reports | `GET /api/v1/reports/sales-summary` | Query | `GetSalesSummaryReport` | Aggregated `SUM`/`COUNT` query scoped to `tenantId` |

---

## 10. API Security Requirements

- **Transport Security:** All API traffic must use HTTPS (TLS 1.2+). Plain HTTP requests must be rejected or redirected at the edge.
- **Injection Prevention:** All database access goes through Firebase Data Connect parameterized queries and mutations, preventing SQL injection.
- **IDOR & Cross-Tenant Protection:** Every resource lookup checks `resource.tenantId === session.tenantId` in both the Next.js authorization layer and the Data Connect query filter.
- **Rate Limiting:** Enforce per-IP and per-tenant rate limits on all `/api/v1/*` endpoints (stricter limits on authentication, export, and bulk write routes), returning `429 Too Many Requests` with `Retry-After` headers.
- **CORS Policy:** Restrict `Access-Control-Allow-Origin` to approved Next.js frontend origins; never use wildcard `*` with credentialed requests.
- **Idempotency:** Order creation, payment recording, and refund endpoints must support `Idempotency-Key` to prevent duplicate financial or inventory mutations on retries.
- **Audit Logging:** All state-changing operations (`POST`, `PUT`, `PATCH`, `DELETE`) and authorization failures (`401`, `403`) must record `requestId`, `tenantId`, `userId`, `action`, `resourceId`, and `timestamp` without logging raw tokens, passwords, or full payment details.
- **Error Sanitization:** Production responses must never expose stack traces, internal PostgreSQL error messages, or Data Connect schema internals.
