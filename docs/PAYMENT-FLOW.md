# Vaniga Valagam – Payment Flow Specification

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md)

---

## 1. SaaS Subscription Payments vs. Retail Customer Payments

Vaniga Valagam handles **two completely separate financial payment domains**. They must never be mixed in accounting, permissions, or database workflows:

| Dimension | SaaS Subscription Payments (Platform Billing) | Retail Customer Payments (POS & Orders) |
| :--- | :--- | :--- |
| **Payer** | Tenant Business (`business_id`) | Retail End-Customer (`customer_id` or Walk-In) |
| **Payee** | Vaniga Valagam SaaS Platform | Specific Tenant Branch (`branch_id`) |
| **Purpose** | Paying for SaaS plan access (`FREE`, `BASIC`, `PREMIUM`) | Paying for retail goods/orders (`sales` & `invoices`) |
| **Payment Methods** | Gateway-agnostic online payment (provider TBD) | `CASH`, `CARD`, `UPI`, `BANK_TRANSFER` |
| **Authorized Roles** | `TENANT_ADMIN` (Business Owner), `PLATFORM_ADMIN` | `TENANT_ADMIN`, `STORE_MANAGER`, `SALES_ASSOCIATE`, `ACCOUNTANT` |
| **Database Scope** | `subscriptions` & platform billing records | `sales`, `invoices`, `payments` |

> **Gateway-Agnostic Design:** No specific third-party payment gateway has been selected. All online payment flows use an abstract **External Payment Provider** interface coordinated by the Next.js backend.

---

## 2. SaaS Subscription Plans

Vaniga Valagam offers three SaaS subscription tiers stored in `subscriptions.plan_code`:

| Feature / Quota | Free (`FREE`) | Basic (`BASIC`) | Premium (`PREMIUM`) |
| :--- | :--- | :--- | :--- |
| **Target Audience** | Single-store trial / micro-retailers | Growing single or small multi-branch businesses | Multi-branch retail & CRM enterprises |
| **Max Branches (`max_branches`)** | `1` | Up to `3` | Unlimited / Custom Tier |
| **Max Users (`max_users`)** | `2` | Up to `10` | Unlimited / Custom Tier |
| **CRM (Customers, Leads, Deals)** | Basic Customer Directory | Full CRM & Pipeline | Full CRM, Pipeline & Custom Segmentation |
| **Retail & Inventory** | Basic Catalog & POS | Multi-Branch Inventory & POs | Full Inventory, Transfers, POs & Low-Stock Alerts |
| **Reporting & Analytics** | Basic Daily Summary | Branch Sales & Inventory Reports | Consolidated Multi-Branch & Margin Analytics |

---

## 3. Monthly and Annual Billing

Paid plans (`BASIC` and `PREMIUM`) support two billing cycles (`subscriptions.billing_cycle`):
- **Monthly (`MONTHLY`):** Billed every calendar month from the activation date (`current_period_end = current_period_start + 1 month`).
- **Annual (`ANNUAL`):** Billed once every 12 months (`current_period_end = current_period_start + 1 year`), typically with an annual discount configured at the platform level.
- **Free Plan (`FREE`):** Zero monetary charge (`amount = 0.00`); does not require external payment initiation.

---

## 4. Business Subscription Registration & Activation

### 4.1 Business Subscription Registration
1. A Business Owner registers a new organization on Vaniga Valagam.
2. The Next.js backend creates the `businesses` record, the initial `branches` record, and the owner `users` record (`TENANT_ADMIN`) inside a Firebase Data Connect `@transaction`.
3. A `subscriptions` record is created:
   - If selecting **Free**, `status` is set to `ACTIVE` immediately.
   - If selecting **Basic** or **Premium**, `status` is initialized as `TRIAL` or `PENDING_PAYMENT` until payment is verified.

### 4.2 Subscription Activation
- Activation occurs only **after** server-side payment verification succeeds (or immediately for `FREE` / approved trial starts).
- Upon activation, `subscriptions.status` transitions to `ACTIVE`, and `current_period_start` and `current_period_end` are recorded in UTC.

---

## 5. SaaS Payment Initiation, Verification, Success & Failure

### 5.1 SaaS Subscription Payment Flow (Mermaid)

```mermaid
sequenceDiagram
    participant Owner as "Business Owner (Next.js UI)"
    participant API as "Next.js Backend"
    participant GW as "External Payment Provider (TBD)"
    participant FDC as "Firebase Data Connect"
    participant PG as "PostgreSQL"

    Owner->>API: "Select Plan & Billing Cycle (Idempotency-Key)"
    API->>API: "Verify TENANT_ADMIN & Compute Plan Amount Server-Side"
    API->>GW: "Create Payment Session / Intent"
    GW-->>API: "Payment Session Reference / Checkout URL"
    API-->>Owner: "Return Payment Session"
    Owner->>GW: "Complete Payment on Provider UI"
    GW-->>API: "Payment Callback / Webhook (Signature + Reference)"
    API->>API: "Verify Signature & Transaction Status with Provider"
    alt "Payment Verified (Success)"
        API->>FDC: "Activate / Renew Subscription (@transaction)"
        FDC->>PG: "UPDATE subscriptions (ACTIVE), Record Payment & Invoice"
        PG-->>API: "Committed"
        API-->>Owner: "Subscription Active & Invoice Available"
    else "Payment Failed or Cancelled"
        API->>FDC: "Record Failed Attempt & Notify Owner"
        FDC->>PG: "Log Failure / Keep PENDING or PAST_DUE"
        API-->>Owner: "Payment Failed – Retry Prompt"
    end
```

### 5.2 Payment Initiation
- The Next.js backend calculates the exact payable amount from server-side plan pricing—never trusting client-submitted prices.
- An `Idempotency-Key` is attached to prevent duplicate payment sessions on double-clicks or network retries.

### 5.3 Payment Verification
- Payment completion is **never** trusted from client-side redirect parameters alone.
- The Next.js backend verifies the cryptographic webhook signature or queries the External Payment Provider's verification endpoint server-to-server before updating PostgreSQL.

### 5.4 Payment Success & Failure Handling
- **Success:** Updates `subscriptions.status = 'ACTIVE'`, sets billing period dates, logs the billing transaction, and generates a SaaS subscription invoice.
- **Failure:** Leaves the subscription in `PENDING` (for new signups) or `PAST_DUE` (for renewals), records the failure reason without exposing sensitive provider internals, and triggers an in-app notification for the Business Owner to retry.

---

## 6. Subscription Renewal & Expiry

### 6.1 Subscription Renewal
- Before or on `current_period_end`, a renewal payment is initiated (either automatically via provider recurring billing if supported, or manually by the Business Owner).
- Upon verified payment, `current_period_start` advances to the previous `current_period_end` and `current_period_end` extends by 1 month or 1 year.

### 6.2 Subscription Expiry & Grace Period
- If renewal payment fails or is not completed by `current_period_end`, `subscriptions.status` transitions to `PAST_DUE` for a configurable grace period.
- If still unpaid after the grace period, `subscriptions.status` transitions to `CANCELLED` / `EXPIRED`.
- **Expired Behavior:** Operational writes (new POS sales, new purchase orders, new branches/users) are blocked with `403 Forbidden`, while read-only access to historical invoices and reports—plus the ability to renew—remains available to `TENANT_ADMIN`.

---

## 7. Plan Upgrades and Downgrades

### 7.1 Upgrades (`FREE` → `BASIC`/`PREMIUM`, `BASIC` → `PREMIUM`)
- **Timing:** Take effect **immediately** upon verified payment.
- **Quotas:** `max_branches` and `max_users` increase immediately.
- **Billing:** Charges either the full new plan or a prorated difference depending on the selected billing policy.

### 7.2 Downgrades (`PREMIUM` → `BASIC`/`FREE`, `BASIC` → `FREE`)
- **Quota Validation:** Before scheduling a downgrade, the Next.js backend checks active branch count and active user count against the target plan's `max_branches` and `max_users`. If current usage exceeds the lower tier, the downgrade is rejected with `422 Unprocessable Entity` until excess branches/users are deactivated.
- **Timing:** Scheduled to take effect at the **end of the current paid period** (`current_period_end`) so the business retains paid features until cycle end.

---

## 8. Refund Management

### 8.1 SaaS Subscription Refunds
- Initiated by `PLATFORM_ADMIN` (or requested by `TENANT_ADMIN` per platform refund policy).
- Processed through the External Payment Provider and recorded against the SaaS billing ledger; if a full refund cancels an active term, the subscription status updates to `CANCELLED`.

### 8.2 Retail Customer Refunds
- Initiated via `POST /api/v1/orders/:orderId/refunds` by `TENANT_ADMIN`, `STORE_MANAGER`, or `ACCOUNTANT` (per [BUSINESS-ROLES.md](file:///d:/vaniga%20valagam/docs/BUSINESS-ROLES.md) approval limits).
- Inserts a `payments` row with `type = 'REFUND'`, updates `sales.payment_status` to `REFUNDED` (or `PARTIAL` if partially refunded), and optionally restores returned stock to `inventory` via `inventory_ledger` (`RETURN`) inside a Data Connect `@transaction`.

---

## 9. Payment History & Invoice Generation

### 9.1 Payment History
- **SaaS Billing History:** Lists all subscription payments, renewals, plan changes, and refunds for `business_id`, visible exclusively to `TENANT_ADMIN` and `PLATFORM_ADMIN`.
- **Retail Payment History:** Lists all `payments` rows per `sale_id` and `branch_id`, filterable by `method`, `type` (`PAYMENT` | `REFUND`), and date range.

### 9.2 Invoice Generation
- **SaaS Subscription Invoice:** Generated upon verified subscription activation or renewal, detailing business name, tax identifier, plan code, billing period, tax, and amount paid.
- **Retail Customer Invoice:** Generated 1:1 with each confirmed sale in the `invoices` table (`invoice_number` unique per `business_id`), capturing `issued_at`, `total_amount`, and `status` (`ISSUED`, `PAID`, `VOID`).

---

## 10. Retail POS Payment Workflow

Retail customer payments settle `sales` and `invoices` at the branch level (`branch_id`).

```mermaid
sequenceDiagram
    participant Assoc as "Sales Associate (POS UI)"
    participant API as "Next.js Backend (/api/v1/orders)"
    participant FDC as "Firebase Data Connect"
    participant PG as "PostgreSQL"

    Assoc->>API: "POST /api/v1/orders (Create Sale)"
    API->>FDC: "CreateOrderWithItems (@transaction)"
    FDC->>PG: "Decrement inventory; INSERT sales, sale_items, invoices (UNPAID)"
    PG-->>API: "201 Created (Order & Invoice)"
    Assoc->>API: "POST /api/v1/orders/:id/payments (Method, Amount, Idempotency-Key)"
    API->>API: "Verify Role, Branch Access & Remaining Balance"
    API->>FDC: "RecordOrderPayment (@transaction)"
    FDC->>PG: "INSERT payments; Recalculate & UPDATE sales.payment_status & invoices.status"
    PG-->>API: "Committed (PAID or PARTIAL)"
    API-->>Assoc: "200 OK (Receipt & Updated Invoice)"
```

### Retail Payment Rules
- **Supported Methods:** `CASH`, `CARD`, `UPI`, `BANK_TRANSFER`.
- **Partial & Split Payments:** Multiple `payments` rows can settle a single `sale_id` / `invoice_id` (e.g., partial `CASH` + partial `UPI`). `sales.payment_status` remains `PARTIAL` until total net payments equal `sales.grand_total`, at which point `sales.payment_status` and `invoices.status` both become `PAID`.
- **Overpayment Guard:** A payment that would cause total net paid to exceed `sales.grand_total` is rejected with `422 Unprocessable Entity`.

---

## 11. Payment Security

- **Zero Raw Card Storage:** Vaniga Valagam never stores raw credit/debit card numbers, CVVs, or PINs in PostgreSQL. External terminal/gateway transactions store only `reference_no` and settlement metadata.
- **Server-Side Amount Integrity:** Subscription prices, order totals, taxes, and remaining balances are always computed or verified on the Next.js backend.
- **Idempotency Enforcement:** Both SaaS payment initiation and retail `POST /api/v1/orders/:orderId/payments` require/enforce `Idempotency-Key` (`UNIQUE(business_id, idempotency_key)`) to prevent double charging.
- **Webhook & Callback Verification:** External Payment Provider notifications must pass cryptographic signature verification and timestamp checks before mutating subscription state.
- **Tenant & Branch Isolation:** Retail payment and refund endpoints enforce both `business_id` and `branch_id` authorization so staff in Branch A cannot record or refund payments for Branch B.
