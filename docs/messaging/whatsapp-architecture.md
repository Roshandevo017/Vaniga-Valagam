# WhatsApp-Only Messaging Architecture

Vaniga Valagam uses **Meta WhatsApp Business Cloud API** as its single outbound messaging engine. The separate SMS engine (`providers/sms.js`, SMS provider configs, SMS environment variables, and SMS feature flags) has been removed. There is **no SMS fallback**.

Transactional platform emails remain on the separate email engine (Brevo).

## Architecture Overview

- **Provider Adapter:** `src/lib/messaging/providers/whatsapp.js` (Meta Graph API `v21.0`).
- **Central Dispatcher:** `src/lib/messaging/engine.js` (`dispatchNotificationEvent`).
- **Configuration & Templates:** `src/lib/messaging/configStore.js` (persisted in Data Connect `PlatformConfig` and `NotificationTemplate` tables).
- **Encryption & Signatures:** `src/lib/messaging/crypto.js` (`aes-256-gcm` for secrets at rest; `X-Hub-Signature-256` HMAC timing-safe validation).
- **Catalog & Consent Rules:** `src/lib/messaging/catalog.js`.
- **Webhook Receiver:** `src/app/api/v1/webhooks/whatsapp/route.js`.
- **Retry Cron Job:** `src/lib/cron/jobs/messagingRetryQueue.js`.

## Super Admin Configuration

Route: `/admin/messaging` (`GET`/`PATCH /api/v1/admin/messaging`, `POST /api/v1/admin/messaging/actions`).

- Global WhatsApp Cloud API toggle (`enabled`) and global fallback toggle (`fallbackToGlobal`).
- Credentials encrypted server-side with `MESSAGING_ENCRYPTION_KEY`:
  - WABA ID
  - Phone Number ID
  - Permanent Access Token
  - Meta App Secret
  - Webhook Verify Token
- Live provider health check (`HEALTH_CHECK`).
- Template approval synchronization from Meta (`SYNC_META_TEMPLATES`).
- Platform-wide delivery logs and retry queue processing (`PROCESS_RETRY_QUEUE`).
- Secrets are never returned to the browser in plaintext (only masked indicators).

## Business Owner Configuration

Route: `/dashboard/notifications` → **WhatsApp Messaging** (`GET`/`PATCH /api/v1/notifications/messaging`).

- Can either inherit Super Admin global credentials (`useGlobalCredentials: true`) or configure isolated shop-specific WhatsApp Business credentials (`useGlobalCredentials: false`).
- Per-event enable/disable controls.
- Template management clearly distinguishing **Local Default / Local Draft** templates from **Meta Approved** templates.
- Delivery history scoped strictly to the authenticated business.
- RBAC:
  - `BUSINESS_OWNER` / `BUSINESS_ADMIN`: manage config, templates, dispatch, logs, and retries.
  - `BRANCH_MANAGER`: view templates/logs, trigger operational dispatches, and retry within their business.
  - Cross-business access is blocked server-side on every endpoint.

## Supported Notification Use Cases

- `ORDER_CONFIRMATION` (UTILITY)
- `PAYMENT_CONFIRMATION` (UTILITY)
- `PAYMENT_FAILED` (UTILITY)
- `INVOICE_PDF` (UTILITY)
- `PICKUP_OTP` (AUTHENTICATION — requires approved Meta Authentication template)
- `RESERVATION_CONFIRMATION` (UTILITY)
- `RESERVATION_EXPIRY_REMINDER` (UTILITY)
- `LOYALTY_REWARD` (UTILITY)
- `CREDIT_PAYMENT_REMINDER` (UTILITY)
- `PROMOTIONAL` (MARKETING — requires explicit `marketingOptIn`)
- `LOW_STOCK_ALERT` (INTERNAL / UTILITY)
- `DAILY_SALES_SUMMARY` (INTERNAL / UTILITY)
- `EMPLOYEE_BRANCH_ALERT` (INTERNAL / UTILITY)

## Meta Template Approval & 24-Hour Service Window

- Recipients must have an active WhatsApp account and valid E.164 phone number.
- Business-initiated messages **must** use Meta-approved templates. Unapproved templates are blocked and logged as `TEMPLATE_NOT_APPROVED`.
- Free-form messages are only permitted within Meta's **24-hour customer service window** following an inbound customer message (`lastInboundMessageAt`). Outside that window, dispatch/retry is blocked and logged as `WINDOW_EXPIRED`.
- OTP messages (`PICKUP_OTP`) require an approved WhatsApp `AUTHENTICATION` template.
- API acceptance (`SENT`) does not guarantee device delivery; `DELIVERED`, `READ`, and `FAILED` statuses are updated from Meta webhooks.

## Customer Opt-In & Opt-Out

Incoming WhatsApp messages are processed in `POST /api/v1/webhooks/whatsapp`:

- `STOP`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`, `OPT OUT`, `OPTOUT`:
  - Sets `marketingOptIn = false` and records `marketingOptedOutAt`.
  - Blocks future promotional/marketing messages (`MARKETING_OPTED_OUT`).
  - **Preserves** transactional/utility/authentication messaging consent separately from promotional consent.
- `START`, `SUBSCRIBE`, `UNSTOP`, `OPT IN`, `OPTIN`:
  - Clears `marketingOptedOutAt` (marketing opt-in remains explicit).
- Every inbound message updates `lastInboundMessageAt` for 24-hour customer service window tracking.

## Webhook Security & Delivery Tracking

- `GET /api/v1/webhooks/whatsapp`: timing-safe `hub.verify_token` verification across global and custom business verify tokens.
- `POST /api/v1/webhooks/whatsapp`: fail-closed `X-Hub-Signature-256` HMAC verification (`503` if no secret configured, `401` if missing/invalid signature), rate limiting per IP (`120 req/min`).
- Monotonic status progression: `SENT -> DELIVERED -> READ` with `FAILED` protection.
- Database-backed webhook deduplication using `PlatformAuditLog` (`targetType: "WHATSAPP_WEBHOOK_EVENT"`).

## Retry & Failure Handling

- Failed retryable dispatches encrypt the original payload (`templateName`, `languageCode`, `bodyParameters`, `useApprovedTemplate`, `recipientPhone`, `lastInboundMessageAt`) in `encryptedRetryPayload`.
- Retries **never** downgrade an approved template message to plain text.
- Non-template free-form retries are blocked with `WINDOW_EXPIRED` if outside the 24-hour window.
- When WhatsApp is unconfigured or delivery fails, status is recorded honestly (`CONFIG_REQUIRED`, `FAILED`, `TEMPLATE_NOT_APPROVED`, `WINDOW_EXPIRED`) with **no SMS fallback**.

## Required Environment Variables

```env
MESSAGING_ENCRYPTION_KEY= # Required in production (minimum 16 chars). Never falls back to AUTH_SESSION_SECRET.
WHATSAPP_WABA_ID=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_APP_SECRET=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=
```

Removed SMS environment variables: `SMS_PROVIDER`, `SMS_SENDER_ID`, `SMS_ACCOUNT_SID`, `SMS_FROM_NUMBER`, `SMS_API_URL`, `SMS_AUTH_HEADER`, `SMS_API_KEY`.
