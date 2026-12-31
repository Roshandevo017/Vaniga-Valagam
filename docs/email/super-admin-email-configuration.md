# Vaniga Valagam — Super Admin Email Configuration (Brevo)

> **Provider Status:** **Brevo Transactional Email API v3** is the permanent and only active transactional email provider for Vaniga Valagam. No secret values are included in this document.

---

## 1. Purpose of the Platform Email System

Vaniga Valagam uses email for **platform-level account and business lifecycle communication**:
- Welcoming newly registered businesses and sending verification link copies.
- Notifying Business Owners of Super Admin governance decisions (approved, rejected, suspended, blocked, reactivated, pending review).
- Sending password reset completion security notices.
- Sending automated SaaS subscription reminders (trial ending, renewal due, expired).
- Confirming SaaS subscription payments and activation (and mock payment failures).

> **Note:** No emails are currently sent *to* Super Admin. Super Admin operational alerts are delivered as in-app notifications (`emitSuperAdminNotifications()` in `src/lib/notifications/service.js`).

---

## 2. Brevo Provider Architecture

Vaniga Valagam retains its existing centralized email architecture (`src/lib/email/*`), separate from Firebase Authentication's own email flows:

```text
User Action / Cron / Super Admin Action
    │
    ▼
API Route or Scheduled Job
    │
    ▼
Domain Logic (register.js, createBusiness.js, governanceNotifications.js,
              subscription/reminders.js, subscription/service.js)
    │
    ▼
src/lib/email/service.js ── sendTransactionalEmail()
    - Recipient validation
    - In-memory deduplication (globalThis.__vvEmailDedupMap, 10 min TTL)
    - Retry backoff (up to 4 total attempts on 429 / 5xx / timeout / network errors)
    │
    ▼
src/lib/email/templates.js ── renderEmailTemplate()
    - 17 hardcoded HTML + plain-text templates (HTML-escaped via escapeHtml())
    │
    ▼
src/lib/email/providers/brevo.js ── sendViaBrevo()
    - POST https://api.brevo.com/v3/smtp/email
    - Header: api-key: <BREVO_API_KEY>
    - 12-second AbortController timeout
    - Returns deliveryStatus: "ACCEPTED" + messageId (or "FAILED" + redacted error)
    │
    ▼
Logging
    - In-memory ring buffer: globalThis.__vvEmailLogs (max 100 entries)
    - Non-blocking DB audit log: platform_audit_logs (targetType: "EMAIL")
```

### Separate Firebase Auth Email Flow
Firebase Auth sends password reset links (`PASSWORD_RESET`) and initial email verification OOB emails (`VERIFY_EMAIL`) directly via Google Identity Toolkit (`src/lib/firebase/authRest.js`), independent of Brevo.

---

## 3. How Super Admin Email Delivery Works

- Super Admin actions (e.g., `PATCH /api/v1/admin/verifications/[businessId]`) trigger `dispatchBusinessGovernanceNotifications()` (`src/lib/admin/governanceNotifications.js`).
- The system looks up all users assigned `role.code === "BUSINESS_OWNER"` for the target business and dispatches **independent** `IN_APP` and `EMAIL` notifications.
- Email failures are logged durably under `targetType: "GOVERNANCE_NOTIFICATION"` in `platform_audit_logs` and do **not** roll back business status changes or affect in-app delivery.

---

## 4. Brevo Account Setup

1. Create or sign in to a Brevo account at https://www.brevo.com/.
2. Open **Transactional** → **Email** and confirm transactional sending is enabled.
3. Review your plan's daily sending limits and quota alerts.

---

## 5. Sender Email Verification

1. Go to **Settings** → **Senders, Domains & Dedicated IPs** → **Senders**.
2. Add the **From Name** (`Vaniga Valagam`) and **From Email** (`EMAIL_FROM_ADDRESS`).
3. Click the verification link sent by Brevo to that email address.
4. Brevo rejects unverified sender addresses and placeholder `.local` domains.

---

## 6. API Key Creation

1. Go to **SMTP & API** → **API Keys**.
2. Click **Generate a new API key**.
3. Give it a descriptive name (e.g., `vaniga-valagam-local`, `vaniga-valagam-prod`).
4. Copy the `xkeysib-...` key once and store it securely in server-only secrets.
5. **Never** commit it to Git or expose it via `NEXT_PUBLIC_*` variables.

---

## 7. Localhost Configuration

Add these server-side variables to `.env.local` (no duplicate keys):

```env
EMAIL_PROVIDER=brevo
BREVO_API_KEY=<your-brevo-api-key>
EMAIL_FROM_ADDRESS=<your-verified-sender-email>
EMAIL_FROM_NAME=Vaniga Valagam
NEXT_PUBLIC_APP_URL=http://localhost:8080
SUPPORT_EMAIL=support@vanigavalagam.local
SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL=false
```

- Localhost **can** send real transactional emails directly through Brevo's HTTPS API.
- Restart `npm run dev` after editing `.env.local`.

---

## 8. Production Environment Configuration

Configure the same server-side variables in your production secret manager / hosting environment:
- Set `EMAIL_PROVIDER=brevo`
- Set a dedicated production `BREVO_API_KEY`
- Set `EMAIL_FROM_ADDRESS` to an address on your **authenticated custom domain** (recommended for production)
- Set `NEXT_PUBLIC_APP_URL` to your production HTTPS URL
- Never commit real credentials to `.env.example`

---

## 9. Required Environment Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `EMAIL_PROVIDER` | Yes | `brevo` | Must be `brevo` (or `disabled`). Unknown values fail closed. |
| `BREVO_API_KEY` | Yes | None | Server-only API key passed in the `api-key` HTTP header. |
| `EMAIL_FROM_ADDRESS` | Yes | None | Verified sender email address. Missing/invalid value marks provider unconfigured. |
| `EMAIL_FROM_NAME` | Optional | `Vaniga Valagam` | Global sender display name. |
| `BREVO_API_BASE_URL` | Optional | `https://api.brevo.com/v3/smtp/email` | API endpoint override. |
| `NEXT_PUBLIC_APP_URL` | Optional | `http://localhost:8080` | Base URL for links rendered inside email templates. |
| `SUPPORT_EMAIL` | Optional | `support@vanigavalagam.local` | Support contact address rendered in email footers. |
| `SUBSCRIPTION_REQUIRE_VERIFIED_EMAIL` | Optional | `false` | When `"true"`, skips subscription reminders for owners with unverified Firebase emails. |

---

## 10. Public IP Authorization (If Enabled in Brevo)

If **Authorized IPs** security is enabled in your Brevo account (**Settings** → **Security** → **Authorized IPs**):
- Add your development machine's public IP for localhost testing.
- Add your production server / cloud egress IP(s) before deploying.
- Requests from unauthorized IPs will be rejected by Brevo with HTTP `401` / `403`.

---

## 11. Sender Domain Authentication Requirements

For production deliverability and trust, use a **custom domain** instead of a personal `@gmail.com` sender:
1. Go to **Settings** → **Senders, Domains & Dedicated IPs** → **Domains**.
2. Add your domain and publish the DNS records Brevo provides.
3. Confirm Brevo marks the domain as **Authenticated**.

---

## 12. SPF, DKIM and DMARC Explanation

- **SPF (Sender Policy Framework):** DNS TXT record listing servers/services authorized to send email for your domain.
- **DKIM (DomainKeys Identified Mail):** Cryptographic DNS signature proving the email was genuinely sent by your domain and not altered in transit.
- **DMARC (Domain-based Message Authentication, Reporting & Conformance):** DNS policy telling receiving mail servers (Gmail, Outlook, etc.) how to handle emails that fail SPF/DKIM (e.g., `p=none` for monitoring, then `quarantine` / `reject`).

---

## 13. Super Admin Email Test API

File: `src/app/api/v1/admin/email/test/route.js`

- **`GET /api/v1/admin/email/test`**
  Returns sanitized status (`provider`, `configured`, `sandbox`, `fromEmail`, `fromName`, `senderConfigured`, `apiKeyConfigured`, `missingEnv`, redacted `lastError`), `supportedTemplates` (all 17 template names), and `recentLogs` (last 25 in-memory entries). Never returns `BREVO_API_KEY`.
- **`POST /api/v1/admin/email/test`**
  Accepts `{ template, toEmail, toName, variables, dedupeKey }`. Dispatches one email via the existing `sendTransactionalEmail()` service and returns `ok`, `provider`, `deliveryStatus`, `messageId`, `attempts`, and sanitized `providerStatus`.

---

## 14. Authentication & Authorization Requirements

- Both `GET` and `POST /api/v1/admin/email/test` require `getServerSession()` + `assertSuperAdminSession(session)`.
- Unauthenticated calls (missing/expired/revoked `vv_session` cookie or customer cookie `vv_customer_session`) return **`HTTP 401 UNAUTHORIZED`**.
- Non-Super-Admin users or active impersonation sessions return **`HTTP 403 FORBIDDEN`**.
- Always send requests from the same origin where the Super Admin session cookie was issued (e.g., `http://localhost:8080`).

---

## 15. Existing Email Templates (17 Verified Templates)

Defined in `src/lib/email/templates.js` (`EMAIL_TEMPLATE_NAMES`):

| Template Name | Trigger / Purpose | Recipient | Variables |
|---|---|---|---|
| `registration` | Welcome email after business signup | Business Owner | `ownerName`, `businessName`, `planName`/`planCode`, `trialEndsAt` |
| `email_verification` | Verification link copy (dual-sent with Firebase OOB) | Owner / Customer | `fullName`/`ownerName`, `verificationLink`, `storeName`/`businessName` |
| `password_reset_success` | Security alert after password reset succeeds | Any user | `ownerName`, `resetAt` |
| `trial_reminder` | Free trial ending soon (cron) | Business Owner | `ownerName`, `businessName`, `planName`/`planCode`, `daysRemaining`, `expiryDate` |
| `paid_renewal_reminder` | Paid renewal due soon (cron) | Business Owner | `ownerName`, `businessName`, `planName`/`planCode`, `daysRemaining`, `expiryDate` |
| `subscription_expired` | Trial or paid subscription expired (cron) | Business Owner | `ownerName`, `businessName`, `planName`/`planCode`, `expiryDate`, `wasTrial` |
| `subscription_expiry` | Alias for `subscription_expired` | Business Owner | `ownerName`, `businessName`, `planName`/`planCode`, `expiryDate`, `wasTrial` |
| `payment_confirmation` | SaaS subscription payment verified | Business Owner / actor | `ownerName`, `businessName`, `planName`/`planCode`, `amount`, `currency`, `billingCycle`, `paymentReference`/`paymentId`, `validUntil`/`expiryDate` |
| `subscription_activated` | SaaS subscription activated/renewed | Business Owner / actor | `ownerName`, `businessName`, `planName`/`planCode`, `billingCycle`, `expiryDate`/`validUntil`, `renewed` |
| `payment_failure` | SaaS subscription payment failed (mock flow) | Session user | `ownerName`, `businessName`, `planName`/`planCode`, `amount`, `currency`, `reason` |
| `business_created` | Additional business submitted (`PENDING`) | Business Owner | `ownerName`, `businessName`, `reason`, `eventTime`, `actionUrl` |
| `business_approved` | Business approved | Business Owner | `ownerName`, `businessName`, `reason`, `eventTime`, `actionUrl` |
| `business_rejected` | Business rejected | Business Owner | `ownerName`, `businessName`, `reason`, `eventTime`, `actionUrl` |
| `business_suspended` | Business suspended | Business Owner | `ownerName`, `businessName`, `reason`, `eventTime`, `actionUrl` |
| `business_blocked` | Business blocked | Business Owner | `ownerName`, `businessName`, `reason`, `eventTime`, `actionUrl` |
| `business_reactivated` | Business reactivated | Business Owner | `ownerName`, `businessName`, `reason`, `eventTime`, `actionUrl` |
| `business_marked_pending` | Business moved to pending review | Business Owner | `ownerName`, `businessName`, `reason`, `eventTime`, `actionUrl` |

All templates also accept optional `appUrl` and `supportEmail`.

---

## 16. Email Retry & Deduplication

- **Retries:** Up to `4` total attempts (`maxRetries = 2` default, capped at `3`) with exponential backoff (`600 * 2^(attempt - 1)` ms). Only `429`, `>= 500`, timeouts (`504`), and network errors (`502`) are retried.
- **Deduplication:** In-memory `Map` (`globalThis.__vvEmailDedupMap`, max 1,000 entries, 10-minute default TTL). Duplicate `dedupeKey` calls return `{ ok: true, skipped: true, duplicate: true }` without re-sending.

---

## 17. Email Audit Logs

- **In-memory log buffer:** `globalThis.__vvEmailLogs` (max 100 entries) — returned by `GET /api/v1/admin/email/test`. Resets on server restart.
- **Persistent audit log:** `platform_audit_logs` records `EMAIL_ACCEPTED_BREVO` / `EMAIL_FAILED_BREVO` (`targetType: "EMAIL"`) unless `skipAudit: true`.
- **Governance log viewer:** `GET /api/v1/admin/notifications` displays durable `GOVERNANCE_NOTIFICATION` records (`IN_APP` and `EMAIL` tracked separately).

---

## 18. API Accepted vs Delivered vs Bounced vs Failed

- **`ACCEPTED`:** Brevo returned HTTP `2xx` with a `messageId`. **This does NOT guarantee inbox delivery.**
- **`DELIVERED`:** Confirmed by the recipient mail server (check **Brevo → Transactional → Logs**).
- **`BOUNCED`:** Recipient server permanently or temporarily rejected the message (check Brevo logs for bounce reason).
- **`FAILED`:** Request failed before Brevo accepted it (missing key/sender, invalid request, timeout, network error, or unauthorized IP).

---

## 19. Common Errors & Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `HTTP 401` on `/api/v1/admin/email/test` | Missing/expired `vv_session` or wrong origin (`127.0.0.1` vs `localhost`) | Sign in as Super Admin on the exact same origin. |
| `HTTP 503` / `Missing: BREVO_API_KEY` | API key not set in env | Set `BREVO_API_KEY` and restart server. |
| `HTTP 503` / `Missing: EMAIL_FROM_ADDRESS` | Sender email empty or invalid | Set a verified Brevo sender address. |
| Brevo `401` / `403` | Invalid key or unauthorized IP | Regenerate key or add public IP in Brevo Security settings. |
| Brevo `400` sender rejected | `EMAIL_FROM_ADDRESS` not verified | Verify sender or authenticate custom domain in Brevo. |
| Brevo `429` | Sending quota/rate limit hit | Check Brevo quota; retries happen automatically for transient limits. |
| `SKIPPED_DUPLICATE` | Same `dedupeKey` used within 10 minutes | Pass a new `dedupeKey` or wait for TTL expiry. |
| `Unsupported EMAIL_PROVIDER=...` | Typo or obsolete provider name | Set `EMAIL_PROVIDER=brevo`. |

---

## 20. Security & Secret Management

- `BREVO_API_KEY` is read strictly server-side in `src/lib/email/config.js` and never sent to browsers or included in `getSanitizedEmailStatus()`.
- `src/lib/email/providers/brevo.js` and `src/lib/email/config.js` redact `xkeysib-...` tokens, `api-key` headers, and `authorization` headers from error messages.
- `src/lib/ai/redact.js` includes `BREVO_API_KEY` in its redaction pattern.
- All template variables are HTML-escaped via `escapeHtml()`.

---

## 21. Production Readiness Checklist

- [ ] Custom domain authenticated in Brevo (**SPF**, **DKIM**, **DMARC** verified)
- [ ] `EMAIL_FROM_ADDRESS` set to an address on the authenticated domain
- [ ] Dedicated production `BREVO_API_KEY` stored in secure secret manager
- [ ] `EMAIL_PROVIDER=brevo` set explicitly (no duplicate env keys)
- [ ] Production egress IP authorized in Brevo (if IP restriction is enabled)
- [ ] `NEXT_PUBLIC_APP_URL` set to production HTTPS domain
- [ ] One controlled Super Admin test email confirmed **Delivered** in Brevo logs & target inbox
- [ ] Rate limiting & durable email log table planned if high-volume traffic is expected
