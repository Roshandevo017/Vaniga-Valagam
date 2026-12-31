# Business Payment Configuration & POS Integration

This document describes the Business Owner and POS Billing retail payment architecture implemented in **Vaniga Valagam**. It complements [`docs/PAYMENT-FLOW.md`](./docs/PAYMENT-FLOW.md) without modifying SaaS subscription billing or Super Admin payment flows.

---

## 1. Architecture Overview

Vaniga Valagam strictly separates two financial payment domains:

| Domain | Payer | Payee | Merchant Account |
| :--- | :--- | :--- | :--- |
| **SaaS Subscriptions** (unchanged) | Business Owner | Vaniga Valagam Platform | Platform Razorpay account |
| **Retail POS Payments** (this module) | Retail Customer | Tenant Business / Branch | **Business Owner's own merchant account** |

Retail customer payments **never** settle into the Vaniga Valagam platform merchant account. Every business can operate in **Manual Mode** without any payment gateway, or connect its own merchant account in **Integrated Mode**.

### Key Modules

- `src/lib/payments/merchant/constants.js` — Payment methods, modes, states, confirmation types, and Indian provider evaluation catalog.
- `src/lib/payments/merchant/providers.js` — Gateway-agnostic adapter factory (`RAZORPAY`, `PHONEPE`, `PAYTM`, `PINELABS`, `MOCK_SANDBOX`, `NONE`).
- `src/lib/payments/merchant/configStore.js` — AES-256-GCM encrypted credential storage (reusing `src/lib/messaging/crypto.js`), masking, branch inheritance/override resolution, counter & terminal registry, connection testing, and audit logging.
- `src/lib/payments/merchant/intentService.js` — Dynamic UPI QR, Static UPI QR, Card Terminal, and Manual payment intent lifecycle with expiry, regeneration, cancellation, idempotency, late-payment tracking, and webhook handling.
- `src/lib/payments/merchant/reconciliationService.js` — Payment history, method/branch/counter summaries, manual vs provider-verified breakdown, mismatch detection, and CSV export.
- `src/components/business/PaymentConfigurationPanel.jsx` — Business Owner `Settings → Payment Configuration` UI.
- `src/components/pos/PosPaymentPanel.jsx` — Upgraded POS payment UI (Dynamic QR, Static QR, Card Terminal, Split & Partial payments, recovery after refresh).

---

## 2. Manual Mode vs. Integrated Mode

### Manual Mode (Default — No Gateway Required)
- Works immediately with zero external onboarding or API credentials.
- Customers pay via **Cash**, **Static Merchant UPI QR**, **Bank Transfer (NEFT/IMPS/RTGS)**, or **standalone EDC card machine**.
- Cashiers record an optional UTR / reference number and explicitly confirm receipt.
- Confirmed records are tagged `MANUAL_CONFIRMED` and audited in `platform_audit_logs`.

### Integrated Mode (Own Merchant Account)
- Business owners connect their own supported merchant provider credentials.
- Enables amount-specific **Dynamic UPI QR** generation and server-side verification.
- Supports compatible physical card terminal integration where merchant credentials and certified hardware are available.
- Automatic webhook & polling synchronization with POS billing.
- Manual Mode fallback remains available at all times.

---

## 3. Indian Retail Payment Provider Evaluation

| Provider | Dynamic UPI QR | Card Terminal (EDC) | Webhooks | Refunds | Implementation Status |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **No Gateway (Manual)** | No (Static QR) | No (Manual EDC) | No | Manual | **Available** |
| **Razorpay** | Yes (`POST /v1/payments/qr_codes`) | No (PG/QR only) | Yes (HMAC-SHA256) | Yes (`POST /v1/payments/:id/refund`) | **Implemented** (requires merchant keys) |
| **PhonePe PG** | Yes (merchant approval) | No | Yes | Yes | **Adapter Ready — Unverified** (requires live merchant keys) |
| **Paytm for Business** | Yes | Yes (All-in-One POS) | Yes | Yes | **Adapter Ready — Unverified** (requires MID & POS activation) |
| **Pine Labs (Plutus Cloud)** | Yes | Yes (Plutus Smart/Android) | Yes | Yes | **Hardware Required — Unverified** (requires EDC hardware & Cloud API keys) |
| **Mock Sandbox** | Simulated | Simulated | No | Simulated | **Dev Only** (blocked when `NODE_ENV=production`) |

---

## 4. Merchant Onboarding Responsibilities

### What Vaniga Valagam Provides
- Payment configuration UI under **Business Management → Settings → Payment Configuration**.
- AES-256-GCM server-side encryption of merchant secrets (`MESSAGING_ENCRYPTION_KEY`).
- Dynamic QR generation UI, countdown timer, polling, webhook receiver, and status recovery.
- Branch-level override, billing counter registry, and card terminal mapping.
- Split & partial payment processing, overpayment protection, and reconciliation reporting.
- Existing product identification QR scanner (`PosQrScannerModal`) remains completely independent and untouched.

### What the Business Owner Must Provide
- Completed merchant KYC directly with the chosen provider (Razorpay, PhonePe, Paytm, or Pine Labs).
- Provider-issued merchant credentials (`Key ID`, `Key Secret`, `Merchant ID`, `Webhook Secret`) entered in **Settings → Payment Configuration**.
- For Static UPI QR fallback: valid UPI ID (VPA) and/or merchant QR image.
- For integrated card terminals: compatible EDC hardware, terminal IDs (TID), and active provider Cloud POS subscription.
- Webhook URL registration in the provider's merchant dashboard (see Section 8).

---

## 5. Persistence & Database Strategy (Non-Destructive)

`dataconnect/dataconnect.yaml` enforces `schemaValidation: "STRICT"`. To preserve all existing PostgreSQL data and avoid unapproved migrations:

- **Payment Configs, Branch Overrides, Counters, Terminals & Payment Intents** reuse the existing `platform_configs` table via `src/lib/admin/platformConfigStore.js` (same pattern used by Messaging and Khata modules):
  - `BIZ_POS_PAYMENT_CFG:{businessId}` — Business-level payment configuration
  - `BR_POS_PAY_CFG:{businessPrefix}:{branchId}` — Branch override, counters & terminals
  - `PAY_INT:{intentId}` — Individual payment intent record
  - `PAY_SALE_IDX:{saleId}` / `PAY_BIZ_IDX:{businessId}` — Lookup indexes
- **Sales, Payments & Returns** reuse existing `sale_orders`, `sale_items`, `sale_payments`, and `sale_returns` tables directly.
- **Webhook Idempotency** reuses `src/lib/payments/webhookStore.js` (`RZP_WH:{sha256}` unique key constraint).
- **Audit Logging** reuses `platform_audit_logs` via `recordPlatformAudit()`.

### Optional Future Normalized SQL Migration (Do Not Apply Without Approval)

If you later choose to promote configs/intents to dedicated tables in `schema.gql` and PostgreSQL:
- `business_payment_configs (id, business_id, processing_mode, enabled_methods_json, static_upi_json, merchant_provider, merchant_env, merchant_id, key_id, encrypted_key_secret, encrypted_webhook_secret, connection_status, last_synced_at, updated_at)`
- `branch_payment_configs (id, business_id, branch_id, inherit_business_config, static_upi_json, merchant_override_json, counters_json, terminals_json, updated_at)`
- `pos_payment_intents (id, business_id, branch_id, sale_order_id, counter_id, terminal_id, idempotency_key, txn_ref, method, amount, currency, provider, flow_type, state, confirmation_type, provider_ref, provider_payment_id, expires_at, verified_at, late_payment, created_at, updated_at)`

---

## 6. Dynamic UPI QR Workflow

1. Cashier adds products to the POS cart; backend validates final payable amount.
2. Cashier selects **UPI** and clicks **Generate Dynamic QR**.
3. `POST /api/v1/pos/payments/intents` verifies branch access, enabled methods, and merchant credentials.
4. Backend creates a unique single-use QR through the provider adapter (`VV-YYMMDD-XXXXXXXX` reference).
5. POS renders the QR code with a live expiry countdown.
6. Customer scans and completes payment.
7. Backend verifies payment via **webhook** or server-to-server status check (`GET /api/v1/pos/payments/intents/[intentId]`).
8. POS automatically transitions to `SUCCESS` (`PROVIDER_VERIFIED`) and attaches the verified payment reference.
9. Checkout verifies `intent.state === "SUCCESS"` and amount match on the backend before recording `SalePayment`.
10. Active intent ID is stored in `sessionStorage` so refreshing the browser recovers payment status automatically.

> **Security rule:** Payments are never marked successful from QR generation, QR scanning, or client-submitted flags alone.

---

## 7. Static UPI QR Workflow

1. Business Owner configures UPI ID (VPA), Payee Name, and/or uploads the merchant QR image under **Settings → Payment Configuration → Static UPI QR**.
2. Branch-specific UPI IDs/QRs can override the business default under **Branches & Terminals**.
3. In POS, cashier clicks **Show Static Merchant UPI QR**.
4. Customer scans and pays directly to the merchant bank account.
5. Cashier verifies credit on their merchant app/soundbox, enters optional UTR/reference #, and clicks **Confirm Received (Manual)**.
6. System marks confirmation type strictly as `MANUAL_CONFIRMED` and writes an audit log entry.

---

## 8. Webhook Configuration

Configure your payment provider dashboard to send webhooks to:

```text
POST https://<your-domain>/api/v1/pos/payments/webhooks/<PROVIDER>/<BUSINESS_UUID>
```

Example for Razorpay:
```text
POST https://app.vanigavalagam.com/api/v1/pos/payments/webhooks/RAZORPAY/<BUSINESS_UUID>
```

Recommended events: `qr_code.credited`, `payment.captured`, `payment.failed`.

Security checks performed on every webhook:
- Tenant-scoped lookup matching business ID and configured provider.
- HMAC-SHA256 signature verification using timing-safe comparison (`x-razorpay-signature` / `x-verify` / `x-webhook-signature`).
- Timestamp replay protection window (10 minutes).
- Atomic idempotency claim via `claimWebhookEvent()`.
- Server-side amount and currency match validation.
- Late payment flagging when payment arrives after QR expiration.

---

## 9. Split & Partial Payments

- `POST /api/v1/sales` accepts an optional `payments` array (e.g., `[{ method: "CASH", amount: 500 }, { method: "UPI", amount: 700, intentId }, { method: "DEBIT_CARD", amount: 300 }]`) and `allowPartial` boolean.
- `POST /api/v1/sales/[saleId]/payments` records additional payments against an existing sale with concurrency locking (`withPosLock`), duplicate reference protection, and overpayment prevention.
- Invoices are marked `PAID` only when cumulative confirmed payments equal `totalAmount`. Partial payments remain `PARTIAL`.

---

## 10. Payment History, Reconciliation & Refunds

- **API:** `GET /api/v1/pos/payments/reconciliation?fromDate=&toDate=&branchId=&method=&format=json|csv`
- **Summary Metrics:** Total collected, Cash, UPI, Debit Card, Credit Card, Bank Transfer, Manual vs Provider-Verified amounts & counts, Pending/Failed/Expired intents, Refunds, and Sale-vs-Payment mismatch detection.
- **Refunds:** Existing `POST /api/v1/sales/[saleId]/returns` enforces RBAC (`pos:refund`), idempotency, quantity validation, stock restoration, and refund status synchronization. Gateway refunds use the provider adapter's `initiateRefund()` when live credentials are verified; external payments use manual authorized refund recording.

---

## 11. Security Requirements & Environment Variables

| Variable | Purpose |
| :--- | :--- |
| `MESSAGING_ENCRYPTION_KEY` | **Required in production** (16+ chars). AES-256-GCM key used to encrypt merchant `keySecret` and `webhookSecret` at rest. |
| `ENABLE_MOCK_PAYMENTS` | Set to `true` only in development to enable `MOCK_SANDBOX`. Ignored/blocked in production. |

Never expose API secrets, card numbers, CVV, or PINs to the frontend or store them in PostgreSQL.

---

## 12. API Endpoints Reference

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` / `PUT` | `/api/v1/business/payment-config` | Read (masked) or update business payment configuration |
| `POST` | `/api/v1/business/payment-config/test` | Test merchant provider connection |
| `DELETE` | `/api/v1/business/payment-config/disconnect` | Disconnect merchant & revert to Manual Mode |
| `GET` / `PUT` | `/api/v1/branches/[branchId]/payment-config` | Branch inherit/override, counters & card terminals |
| `GET` / `POST` | `/api/v1/pos/payments/intents` | List sale intents or create Dynamic QR / Static QR / Terminal intent |
| `GET` / `PATCH` | `/api/v1/pos/payments/intents/[intentId]` | Poll/verify intent status or cancel / regenerate / manual confirm |
| `POST` | `/api/v1/pos/payments/webhooks/[provider]/[businessId]` | Signed tenant-scoped webhook receiver |
| `POST` | `/api/v1/sales/[saleId]/payments` | Record subsequent split/partial payment on existing sale |
| `GET` | `/api/v1/pos/payments/reconciliation` | Payment history, reconciliation summary & CSV export |

---

## 13. Troubleshooting

- **`KEY_ENV_MISMATCH`:** Ensure `TEST` mode uses `rzp_test_*` and `LIVE` mode uses `rzp_live_*`.
- **`INVALID_SIGNATURE` on webhook:** Verify the webhook secret saved in Business Settings matches the exact secret configured in the provider dashboard.
- **`PROVIDER_UNVERIFIED` / `HARDWARE_REQUIRED`:** PhonePe, Paytm, and Pine Labs require merchant-issued live API keys (and certified EDC hardware for card push). Use Manual Mode or Static UPI QR in the meantime.
- **QR expired before customer paid:** Click **Regenerate / Retry** to issue a fresh QR. If the customer paid the expired QR late, server-side verification flags `latePayment: true`.
- **`OVERPAYMENT_NOT_ALLOWED`:** Split/partial payment sum exceeds the invoice remaining balance. Adjust line amounts before confirming.

---

## 14. Production Readiness & Pending Requirements

- **Ready Now:** Manual Mode, Cash, Static UPI QR (with manual confirmation), Split & Partial payments, Branch overrides, Counter/Terminal registry, Reconciliation & CSV export, AES-256-GCM credential encryption, Webhook HMAC verification & idempotency, Audit logging, Razorpay REST adapter.
- **Pending External Credentials / Hardware:** Live merchant credentials for Razorpay/PhonePe/Paytm/Pine Labs, certified Pine Labs/Paytm EDC physical hardware, and live end-to-end provider webhook delivery testing against a publicly reachable HTTPS domain.
