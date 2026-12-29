# Vaniga Valagam — Complete Application Security Inventory & Verification Audit

**Audit Date:** 2026-12-28  
**Scope:** Audit-only, source-code-level security inventory and verification across authentication, RBAC, WhatsApp & messaging encryption, APIs, Firebase Data Connect / Cloud PostgreSQL, Razorpay payments, file uploads, cron jobs, frontend, dependencies, and configuration.  
**Constraint Verification:** No source files, tests, or dependencies were modified, created, upgraded, or deleted.

---

## A. Overall Security Architecture

Vaniga Valagam implements a defense-in-depth architecture built on Next.js 15 App Router, Firebase Authentication, Firebase Data Connect (Cloud PostgreSQL), and Node.js `node:crypto` primitives:

1. **Perimeter & Browser Security (`next.config.mjs`, `src/middleware.js`):**
   - Global HTTP security headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and production-only `Strict-Transport-Security`) are attached to `/:path*`.
   - Edge middleware (`src/middleware.js`) verifies the `vv_session` cookie via Web Crypto (`verifySessionTokenEdge` in `src/lib/auth/edgeVerify.js`), enforces `ROUTE_ACCESS_RULES` for `/admin` and `/dashboard`, and gates `x-forwarded-host` behind `TRUST_PROXY=true`.
2. **Identity & Session Layer (`src/lib/auth/*`):**
   - Authentication delegates password verification and token issuance to Firebase Authentication (`getAdminAuth().verifyIdToken(..., true)` and Firebase Auth REST API), while `scrypt` helpers exist in `src/lib/auth/crypto.js` (`hashPassword`/`verifyPassword`).
   - Dual isolated HTTP-only cookies: `vv_session` (business/admin) and `vv_customer_session` (storefront customer), signed with HMAC-SHA256 (`HS256`, `VV_SESSION`).
   - Persistent session revocation via `UserSessionRecord` (`sessionJti`) and per-user `PlatformConfig` cutoff (`USER_SESSION_CUTOFF:<userId>`), enforced fail-closed in `isSessionRevokedPersistent()`.
   - Super Admin business inspection (`impersonation`) issues an audited 1-hour session scoped to `BUSINESS_OWNER` permissions without retaining `SUPER_ADMIN` privileges.
3. **Authorization & Multi-Tenant Isolation (`src/lib/auth/rbac.js`, `src/lib/auth/session.js`, `dataconnect/example/*.gql`):**
   - Server-side `getServerSession()` and `getCustomerServerSession()` re-validate user, business, and branch context from PostgreSQL on every request (memoized per-request via React `cache()`).
   - `resolveEffectiveBranchScope()` enforces active branch boundaries server-side.
   - Data Connect queries and mutations enforce `@auth(level: NO_ACCESS)` across all sensitive operations (only 4 public storefront catalog read queries use `@auth(level: PUBLIC)`), accessed exclusively by server-side Admin SDK (`executeAdminGraphql`).
4. **Integrations & Background Processing (`src/lib/messaging/*`, `src/lib/payments/*`, `src/lib/support/attachmentStorage.js`, `src/lib/cron/*`):**
   - **WhatsApp / Messaging:** Provider secrets encrypted with `AES-256-GCM` (`enc:v1:`); Meta webhook `POST` fails closed without `WHATSAPP_APP_SECRET` and verifies `X-Hub-Signature-256` via HMAC-SHA256 + `timingSafeEqual`.
   - **Payments:** Razorpay test/live credential separation, `ALLOW_RAZORPAY_LIVE=true` production gate, HMAC-SHA256 checkout & webhook signature verification, and atomic PostgreSQL webhook idempotency (`RZP_WH:<sha256>` in `PlatformConfig`).
   - **Uploads:** Strict MIME, extension, size (2 MB), UUID/filename regex, path traversal guard, and magic-byte verification (`verifyFileSignature`), with internal-only support attachment isolation.
   - **Cron Jobs:** Timing-safe `CRON_SECRET` or `SUPER_ADMIN` authentication, PostgreSQL `CronJobLock` distributed lease locking, and audit history.

---

## B. Security Mechanism Inventory

| Security mechanism | Algorithm/technology | Exact file/function | Purpose | Status |
|---|---|---|---|---|
| Password authentication (active) | Firebase Auth (scrypt/Bcrypt managed by Google Identity Platform) | `src/app/api/v1/auth/login/route.js` (`POST`), `src/lib/firebase/authRest.js` (`signInWithFirebasePassword`), `src/lib/firebase/admin.js` (`getAdminAuth`) | Primary credential verification & user lifecycle | **PASS** |
| Local password hashing utility | Node `crypto.scryptSync` (16B random salt, 64B keylen) + `timingSafeEqual` | `src/lib/auth/crypto.js` (`hashPassword`, `verifyPassword`) | Implemented helper (unused in active Firebase Auth flows) | **PARTIAL** |
| Session token signing & verification | HMAC-SHA256 (`HS256`, `VV_SESSION` JWT-like compact token) | `src/lib/auth/crypto.js` (`signSessionToken`, `verifySessionToken`), `src/lib/auth/edgeVerify.js` (`verifySessionTokenEdge`) | Tamper-evident session cookies (`vv_session`, `vv_customer_session`) | **PASS** |
| Dual-cookie session isolation | Separate HTTP-only, `SameSite=Lax`, `Secure` (prod) cookies | `src/lib/auth/config.js` (`AUTH_CONFIG`), `src/lib/auth/session.js` (`attachSessionCookie`, `attachCustomerSessionCookie`, `getServerSession`, `getCustomerServerSession`) | Isolates business/admin sessions from customer sessions | **PASS** |
| Persistent session revocation & cutoff | PostgreSQL `UserSessionRecord` + `PlatformConfig` (`USER_SESSION_CUTOFF:<userId>`) | `src/lib/auth/store.js` (`registerActiveSession`, `revokeSessionId`, `revokeAllUserSessions`, `isSessionRevokedPersistent`) | Fail-closed cross-restart session invalidation on logout, reset, deactivation, force logout | **PASS** |
| Auth context cache invalidation | In-memory `Map` (30s TTL, max 500) + `invalidateAuthContextCache` | `src/lib/auth/store.js` (`invalidateAuthContextCache`), `src/lib/admin/service.js` (`updatePlatformUser`) | Prevents stale RBAC/active status after admin edits | **PASS** |
| Super Admin password reset & force logout | Firebase `sendFirebasePasswordReset` + `revokeRefreshTokens` + `revokeAllUserSessions` | `src/lib/admin/service.js` (`performUserSecurityAction`), `src/app/api/v1/auth/reset-password/route.js` (`POST`) | Dispatches reset via email only (no `resetLink` leak) and revokes active cookies | **PASS** |
| Impersonation (Business Inspection) | 1-hour scoped `BUSINESS_OWNER` JWT + `PlatformAuditLog` | `src/lib/auth/workspace.js` (`switchWorkspaceForSession`), `src/lib/auth/store.js` (`resolveImpersonationContext`), `src/app/api/v1/auth/switch-branch/route.js` | Audited business inspection without `SUPER_ADMIN` escalation | **PASS** |
| RBAC & Branch Scope Enforcement | Role/permission matrix + `resolveEffectiveBranchScope()` | `src/lib/auth/rbac.js` (`ROUTE_ACCESS_RULES`, `hasPermission`, `canAccessPath`), `src/lib/auth/session.js` (`resolveEffectiveBranchScope`) | Enforces role, module, and branch isolation server-side | **PASS** |
| Rate limiting & brute-force lockout | Sliding-window in-memory `Map` (max 10,000 buckets) + `TRUST_PROXY` IP extraction | `src/lib/auth/rateLimit.js` (`checkRateLimit`, `getClientIp`), `src/lib/auth/store.js` (`checkLoginRateLimit`, `recordFailedLogin`) | Mitigates brute-force login, checkout, enquiry, and verification abuse (process-local) | **PARTIAL** |
| Global HTTP security headers | CSP, HSTS (prod), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` | `next.config.mjs` (`headers`, `buildContentSecurityPolicy`) | Protects against clickjacking, MIME sniffing, and unauthorized framing | **PASS** |
| Proxy host/proto validation | `TRUST_PROXY=true` gating on `x-forwarded-host` / `x-forwarded-proto` | `src/middleware.js` (`middleware`), `src/lib/auth/session.js` (`isHttpsRequest`) | Prevents host-header spoofing and insecure cookie downgrade | **PASS** |
| WhatsApp webhook GET/POST verification | `timingSafeEqual` verify token + fail-closed `WHATSAPP_APP_SECRET` + HMAC-SHA256 (`X-Hub-Signature-256`) | `src/app/api/v1/webhooks/whatsapp/route.js` (`GET`, `POST`), `src/lib/messaging/crypto.js` (`verifyMetaSignature`), `src/lib/messaging/providers/whatsapp.js` | Authenticates Meta webhook challenges and payloads | **PARTIAL** |
| Messaging secret encryption | `AES-256-GCM` (`enc:v1:<iv>:<tag>:<ct>`), 12B random IV, SHA-256 key derivation from `MESSAGING_ENCRYPTION_KEY` | `src/lib/messaging/crypto.js` (`encryptSecret`, `decryptSecret`, `maskSecret`) | Protects stored WhatsApp/SMS credentials in `PlatformConfig` | **PASS** |
| Data Connect access control | `@auth(level: NO_ACCESS)` on all mutations & sensitive queries; 4 `@auth(level: PUBLIC)` storefront reads | `dataconnect/example/queries.gql`, `dataconnect/example/mutations.gql`, `src/lib/firebase/dataconnectAdmin.js` | Blocks direct client GraphQL access to tenant/admin tables | **PASS** |
| Razorpay signature & live-mode guard | HMAC-SHA256 (`orderId|paymentId` & `rawBody`) + `ALLOW_RAZORPAY_LIVE=true` | `src/lib/payments/providers/razorpayProvider.js`, `src/lib/payments/config.js` (`isLiveModeAuthorized`, `getRazorpayCredentials`) | Verifies payment authenticity and isolates test/live/mock modes | **PASS** |
| Razorpay webhook idempotency | PostgreSQL `PlatformConfig` `UNIQUE` constraint (`RZP_WH:<sha256>`) + 2m lease + version reclaim | `src/lib/payments/webhookStore.js` (`claimWebhookEvent`, `completeWebhookEvent`) | Atomic duplicate-event prevention across concurrent workers | **PASS** |
| File upload validation & internal isolation | MIME/ext/2MB limit + magic-byte check (`verifyFileSignature`) + UUID path guard + `isInternalOnlySupportAttachment` | `src/lib/support/attachmentStorage.js`, `src/app/api/v1/support/attachments/route.js`, `src/app/api/v1/public/shop/media/[businessId]/[fileName]/route.js`, `src/app/api/v1/media/upload/route.js` | Prevents arbitrary file upload, path traversal, and internal-note media leaks | **PARTIAL** |
| Cron authentication & distributed lock | `timingSafeEqual` on `CRON_SECRET` / `SUPER_ADMIN` + PostgreSQL `CronJobLock` | `src/lib/cron/auth.js` (`authorizeCronOrAdmin`), `src/lib/cron/locking.js` (`acquireJobLock`) | Prevents unauthorized cron triggers and concurrent duplicate job runs | **PASS** |
| Pre-hydration theme script & XSS | Static `JSON.stringify`-escaped inline script; no user-controlled `dangerouslySetInnerHTML` | `src/app/layout.jsx` (`PRE_HYDRATION_THEME_SCRIPT`) | Safe theme/lang initialization without XSS vectors | **PASS** |

---

## C. WhatsApp Security Deep Dive

1. **Files Inspected:**
   - `src/app/api/v1/webhooks/whatsapp/route.js`
   - `src/lib/messaging/crypto.js`
   - `src/lib/messaging/providers/whatsapp.js`
   - `src/lib/messaging/configStore.js`
   - `src/lib/messaging/engine.js`
   - `src/app/api/v1/notifications/messaging/*`
   - `src/lib/cron/jobs/messagingRetryQueue.js`
2. **Webhook Security (`src/app/api/v1/webhooks/whatsapp/route.js`):**
   - **GET Challenge Verification:** Extracts `hub.mode`, `hub.verify_token`, and `hub.challenge`, and delegates to `verifyWhatsAppWebhookChallenge()`. Compares `token` against `config.whatsapp?.webhookVerifyToken || process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN` using `timingSafeCompare()` (`crypto.timingSafeEqual`).
   - **POST Signature Verification:** Reads raw request body via `await request.text()`. Fetches `appSecret` from `config.whatsapp?.appSecret || process.env.WHATSAPP_APP_SECRET`.
     - **Missing Secret Behavior:** **Fail-closed** — returns `503` (`"WhatsApp webhook secret is not configured."`).
     - **Missing Signature Behavior:** Returns `401` (`"Missing webhook signature."`).
     - **Algorithm:** `verifyMetaSignature(rawBody, signature, appSecret)` computes `"sha256=" + HMAC-SHA256(appSecret, rawBody)` in hex and compares with `x-hub-signature-256` using `timingSafeCompare()`. Invalid signature returns `401`.
   - **Gaps Identified:**
     - **No webhook rate limiting** on `GET` or `POST /api/v1/webhooks/whatsapp`.
     - **No webhook event replay/ordering guard:** `processWhatsAppWebhookPayload()` updates `PlatformAuditLog` status by `providerMessageId` without checking status progression order or storing a webhook event ID.
3. **WhatsApp API Security (`src/lib/messaging/providers/whatsapp.js`):**
   - Outbound Graph API calls (`https://graph.facebook.com/v21.0/<phoneNumberId>/messages`) authenticate via `Authorization: Bearer <accessToken>`.
   - Phone numbers are stripped to digits (`normalizeWaRecipient`) and validated (`length >= 8`) before sending; `dispatchNotificationEvent` normalizes to E.164 via `normalizePhoneToE164`.
   - Retries only occur for HTTP `429` or `>= 500` or network errors; idempotency keys (`idempotencyKey`) are checked in `PlatformAuditLog` before dispatch.
   - API responses and UI configs mask tokens via `maskSecret()` and phone numbers via `maskPhoneNumber()`.
4. **WhatsApp Message Encryption & Privacy:**
   - **Provider Credentials (Encrypted):** `whatsapp.accessToken`, `whatsapp.appSecret`, `whatsapp.webhookVerifyToken`, and `sms.apiKey` are encrypted at rest in `PlatformConfig.valueJson` using **AES-256-GCM** (`enc:v1:<iv_b64>:<tag_b64>:<ciphertext_b64>`), with a **12-byte random IV** (`crypto.randomBytes(12)`), **16-byte GCM authentication tag**, and a **256-bit key** derived via `SHA-256("vv-messaging:" + MESSAGING_ENCRYPTION_KEY)`.
   - **Key Separation:** `MESSAGING_ENCRYPTION_KEY` (>= 16 chars required in `NODE_ENV === "production"`, throws if missing) **never falls back to `AUTH_SESSION_SECRET`**.
   - **Decryption & Backward Compatibility:** `decryptSecret()` passes through values without the `enc:v1:` prefix unchanged; `encryptSecret()` skips already-encrypted values.
   - **Message Content (Plaintext in DB):** Outbound message text (`renderedBody.slice(0, 1000)`), `templateName`, `recipientName`, and `documentUrl` are stored **unencrypted** in `PlatformAuditLog.metadataJson`. `processWhatsAppWebhookPayload()` does not store inbound chat message bodies (it only processes `statuses` and `message_template_status_update`).

---

## D. Encryption Inventory

1. **Encryption in Transit:**
   - **Implemented / Platform-Provided:** Outbound Meta Graph API (`https://graph.facebook.com/...`), Razorpay API (`https://api.razorpay.com/v1/...`), and Firebase Auth REST/Admin SDK calls use HTTPS/TLS. Production HTTP responses enforce HSTS (`max-age=31536000; includeSubDomains`) in `next.config.mjs` and `Secure` cookies via `isHttpsRequest()`.
2. **Application-Level Encryption:**
   - **Implemented:** `AES-256-GCM` (`src/lib/messaging/crypto.js`) for `PlatformConfig` messaging provider secrets (`whatsapp.accessToken`, `whatsapp.appSecret`, `whatsapp.webhookVerifyToken`, `sms.apiKey`).
   - **Not Implemented:** Application-level encryption of outbound message bodies (`PlatformAuditLog.metadataJson`), support attachment files on disk (`.storage/support-attachments`), or general PII fields in PostgreSQL.
3. **Database Encryption at Rest:**
   - **Platform-Provided (Unverified at IaC/Console level):** Cloud SQL for PostgreSQL (backing Firebase Data Connect `vanigavalagam-fdc` in `us-east4`) provides Google-managed encryption at rest by default, but no customer-managed encryption key (CMEK) or Cloud SQL encryption configuration is verifiable from this repository. Local emulator (`pgliteData`) is unencrypted plaintext on disk.
4. **Password Hashing:**
   - **Platform-Provided (Active):** Firebase Authentication handles password storage and verification for all active login/registration/reset flows.
   - **Implemented (Unused Utility):** `src/lib/auth/crypto.js` implements `scrypt` (`16`-byte random salt, `64`-byte derived key, `timingSafeEqual`), though no active route invokes `hashPassword` or `verifyPassword`.
5. **HMAC / Signature Verification:**
   - **Implemented:**
     - Session tokens (`vv_session`, `vv_customer_session`): `HMAC-SHA256` (`src/lib/auth/crypto.js`, `src/lib/auth/edgeVerify.js`).
     - Meta WhatsApp webhook `POST`: `HMAC-SHA256` over raw body (`src/lib/messaging/crypto.js`).
     - Meta WhatsApp webhook `GET` verify token & `CRON_SECRET`: `crypto.timingSafeEqual` (`src/lib/messaging/crypto.js`, `src/lib/cron/auth.js`).
     - Razorpay checkout & webhook signatures: `HMAC-SHA256` + `timingSafeCompare` (`src/lib/payments/providers/razorpayProvider.js`).

---

## E. Security Coverage Matrix

| Area / Control | Classification | Notes |
|---|---|---|
| Firebase Auth + Session Signing (`HS256`) + Dual Cookies | **PASS** | Verified in `crypto.js`, `edgeVerify.js`, `session.js`, `session-isolation.test.mjs` |
| Persistent Session Revocation & Cutoff (`UserSessionRecord` + `PlatformConfig`) | **PASS** | Fail-closed DB check verified in `store.js` and `phase2a-security.test.mjs` |
| Super Admin `RESET_PASSWORD`, `FORCE_LOGOUT`, Impersonation & Cache Invalidation | **PASS** | Verified in `admin/service.js`, `workspace.js`, `switch-branch/route.js`, `reset-password/route.js` |
| RBAC, Server-Side Permission & Branch Scope Enforcement | **PASS** | Verified across `rbac.js`, `session.js`, and API routes |
| Global HTTP Security Headers (`CSP`, `HSTS`, `X-Frame-Options`, etc.) | **PASS** | Verified in `next.config.mjs` and `phase2a-security.test.mjs` |
| `TRUST_PROXY` Gating for `x-forwarded-host` / `x-forwarded-proto` / `x-forwarded-for` | **PASS** | Verified in `middleware.js`, `session.js`, `rateLimit.js` |
| WhatsApp Webhook `X-Hub-Signature-256` Fail-Closed Verification | **PASS** | Verified in `webhooks/whatsapp/route.js`, `messaging/crypto.js`, `phase2a-security.test.mjs` |
| WhatsApp Webhook Rate Limiting & Replay/Ordering Guard | **PARTIAL** | Signature verified, but no rate limit or status-order/replay guard on `POST /api/v1/webhooks/whatsapp` |
| Messaging Secret Encryption (`AES-256-GCM`) & Key Separation | **PASS** | Verified in `messaging/crypto.js`, `payments.test.mjs`, `phase2c-security.test.mjs` |
| Outbound Message Body Encryption (`PlatformAuditLog.metadataJson`) | **PARTIAL** | Phone numbers masked, credentials encrypted, but `renderedBody` stored plaintext in DB |
| Rate Limiting & Lockout (Process-Local `Map`) | **PARTIAL** | Bounded in-memory `Map` (10k entries), but not shared across multiple server instances (no Redis) |
| Data Connect `@auth` Directives & Server-Only Admin GraphQL | **PASS** | Only 4 storefront catalog reads are `PUBLIC`; all others `NO_ACCESS` (`phase2c-security.test.mjs`) |
| Data Connect `schemaValidation: "COMPATIBLE"` Mode | **PARTIAL** | `dataconnect/dataconnect.yaml` uses `COMPATIBLE` rather than `STRICT` |
| Razorpay Signature Verification, Live Gate & Atomic Webhook Idempotency | **PASS** | Verified in `razorpayProvider.js`, `config.js`, `webhookStore.js`, `payments.test.mjs` |
| File Upload Validation & Internal Support Attachment Isolation | **PASS** | Magic-byte, MIME/ext, UUID, and `isInternalNote` checks verified |
| Ephemeral Local File Storage (`.storage/support-attachments`) | **PARTIAL** | Explicitly marked `LOCAL_EPHEMERAL`; not persistent across container restarts/scaling |
| Cron Authentication (`CRON_SECRET` / `SUPER_ADMIN`) & Distributed Locking | **PASS** | Verified in `cron/auth.js`, `cron/locking.js`, `test-cron-foundation.mjs` |
| Production npm Dependency Vulnerabilities (`npm audit --omit=dev`) | **FAIL** | 7 advisories (`6` High in `firebase`/`@grpc/grpc-js`, `1` Moderate in `next`/`postcss`) |
| Local `.env.local` Secret Readiness (`AUTH_SESSION_SECRET`, `MESSAGING_ENCRYPTION_KEY`) | **PARTIAL** | Both unset in `.env.local` (dev fallbacks active; production startup will throw until set) |
| Cloud PostgreSQL Encryption at Rest & Browser/Multi-Instance Live Verification | **NOT VERIFIED** | Cannot verify Cloud SQL CMEK or physical multi-instance/browser hydration from static audit |

*(Counts: **13 PASS**, **6 PARTIAL**, **1 FAIL**, **1 NOT VERIFIED**, **0 DEFERRED** — Total: **21** evaluated areas/mechanisms).*

---

## F. Findings & Risks

| Finding ID | Severity | Affected file/function | Technical explanation | Realistic impact | Recommended fix | Paid infra required? |
|---|---|---|---|---|---|---|
| **VV-AUD-001** | **Medium** | `package.json`, `package-lock.json` | `npm audit --omit=dev` reports 7 vulnerabilities: 6 High (`@grpc/grpc-js` via `firebase` / `@firebase/firestore`) and 1 Moderate (`postcss` via `next`). | Potential DoS/error-disclosure or CSS source-map/XSS edge cases in affected transitive dependencies. | Upgrade `firebase` and `next` to patched releases and re-run `npm audit --omit=dev`. | No |
| **VV-AUD-002** | **Medium** | `src/lib/auth/rateLimit.js` (`checkRateLimit`), `src/lib/auth/store.js` (`checkLoginRateLimit`) | Rate limiting and login lockout buckets are stored in process-local `Map` instances (`max 10,000`). | In multi-instance or serverless deployments, attackers can distribute brute-force/checkout/verification requests across instances. | Back rate limiting with a shared store (Redis/Upstash or PostgreSQL) for multi-instance deployments. | Yes (for managed Redis) |
| **VV-AUD-003** | **Low** | `src/app/api/v1/webhooks/whatsapp/route.js` (`POST`), `src/lib/messaging/engine.js` (`processWhatsAppWebhookPayload`) | `POST /api/v1/webhooks/whatsapp` has no rate limiting and overwrites delivery status without enforcing monotonic state transitions (`SENT` -> `DELIVERED` -> `READ`). | Unauthenticated floods could trigger DB queries after HMAC failure or out-of-order Meta retries could regress `DELIVERED` back to `SENT`. | Add IP/route rate limiting and monotonic status-order guards in `processWhatsAppWebhookPayload`. | No |
| **VV-AUD-004** | **Low** | `src/lib/messaging/engine.js` (`dispatchNotificationEvent`) | `renderedBody` (up to 1000 chars) is stored in plaintext inside `PlatformAuditLog.metadataJson`. | Database read access exposes notification message text (e.g., order/OTP/reminder content). | Encrypt `renderedBody` with `encryptSecret()` if message bodies contain sensitive customer data, or redact sensitive variables before logging. | No |
| **VV-AUD-005** | **Low** | `src/lib/support/attachmentStorage.js` (`localSupportAttachmentStorage`) | Uploaded support attachments, shop banners, and media are written to `.storage/support-attachments` (`LOCAL_EPHEMERAL`). | Uploaded files are lost on container redeploy/restart and are not shared across horizontal instances. | Implement a Firebase Storage or S3 adapter behind `getSupportAttachmentStorage()`. | Yes (Cloud Storage / S3) |
| **VV-AUD-006** | **Low** | `dataconnect/dataconnect.yaml` | `schemaValidation` is set to `"COMPATIBLE"` instead of `"STRICT"`. | Allows schema drift between `dataconnect/schema/schema.gql` and Cloud PostgreSQL tables. | Switch to `"STRICT"` once migrations stabilize. | No |
| **VV-AUD-007** | **Informational** | `.env.local`, `src/lib/auth/config.js`, `src/lib/messaging/crypto.js` | `AUTH_SESSION_SECRET` and `MESSAGING_ENCRYPTION_KEY` are absent in `.env.local` (dev fallbacks active), while production mode throws if missing. | Local dev uses predictable fallback keys; production deployment will fail fast if env vars are omitted. | Provision >=32-char `AUTH_SESSION_SECRET` and >=16-char `MESSAGING_ENCRYPTION_KEY` in deployment secrets. | No |

---

## G. Previous Audit Reconciliation (VV-SEC-001 through VV-SEC-021)

Every prior finding from `VANIGA_VALAGAM_SECURITY_AUDIT_MASTER.md` and `phase3-security.test.mjs` was re-verified directly against current source code:

| ID | Prior Title | Current Verification Status | Code Evidence |
|---|---|---|---|
| **VV-SEC-001** | Fail-Open WhatsApp Webhook Verification | **REMEDIATED (PASS)** | `src/app/api/v1/webhooks/whatsapp/route.js` returns `503` if `appSecret` is empty and `401` if signature is missing/invalid. |
| **VV-SEC-002** | Process-Local In-Memory Session Revocation | **REMEDIATED (PASS)** | `src/lib/auth/store.js` (`isSessionRevokedPersistent`) checks PostgreSQL `UserSessionRecord` & `PlatformConfig` cutoff, failing closed on DB errors. |
| **VV-SEC-003** | Password Reset & Force-Logout Cookie Revocation | **REMEDIATED (PASS)** | `reset-password/route.js` and `performUserSecurityAction` (`FORCE_LOGOUT`) call `revokeRefreshTokens` + `revokeAllUserSessions`. |
| **VV-SEC-004** | Super Admin `RESET_PASSWORD` Returns `resetLink` | **REMEDIATED (PASS)** | `src/lib/admin/service.js` dispatches email via `sendFirebasePasswordReset` and returns `{ ok: true, resetEmailSent: true }`. |
| **VV-SEC-005** | Missing Global HTTP Security Headers | **REMEDIATED (PASS)** | `next.config.mjs` configures CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and prod HSTS. |
| **VV-SEC-006** | Rate Limiting `X-Forwarded-For` Bypass & Memory Growth | **PARTIALLY REMEDIATED (PARTIAL)** | `rateLimit.js` gates `x-forwarded-for` behind `TRUST_PROXY=true` and bounds `Map` to 10,000 buckets, but remains process-local (no Redis). |
| **VV-SEC-007** | Razorpay Webhook Idempotency TOCTOU & 500-Event Window | **REMEDIATED (PASS)** | `src/lib/payments/webhookStore.js` uses atomic `PlatformConfig` `UNIQUE` insert (`RZP_WH:<sha256>`) with 2m lease and versioned reclaim. |
| **VV-SEC-008** | Unvalidated `x-forwarded-host` & `x-forwarded-proto` | **REMEDIATED (PASS)** | `src/middleware.js` and `isHttpsRequest()` in `session.js` gate proxy headers behind `TRUST_PROXY=true` and force `Secure` cookies in prod. |
| **VV-SEC-009** | Unrate-Limited `idToken` Login & Email Resend | **REMEDIATED (PASS)** | `auth/login/route.js` rate-limits Path A (`auth:login:token:<ip>`); `auth/verification/route.js` enforces IP + per-email cooldown (`auth:verify:email:<email>`). |
| **VV-SEC-010** | Auth Context Cache Not Invalidated on Deactivation | **REMEDIATED (PASS)** | `updatePlatformUser()` in `src/lib/admin/service.js` calls `invalidateAuthContextCache(existing.authUid)` and `revokeAllUserSessions` when `!isActive`. |
| **VV-SEC-011** | Production npm Dependency Vulnerabilities | **OPEN (FAIL)** | `npm audit --omit=dev` still reports 7 advisories (6 High, 1 Moderate) in `firebase`/`@grpc/grpc-js` and `next`/`postcss`. |
| **VV-SEC-012** | Super Admin Impersonation JWT Claim Inconsistency | **REMEDIATED (PASS)** | `workspace.js` and `switch-branch/route.js` both populate `role: impContext.user.role` and `permissions: impContext.user.permissions`. |
| **VV-SEC-013** | `apiError()` Argument Order Bug in Enquiries Route | **REMEDIATED (PASS)** | `enquiries/route.js` calls `apiError("SHOP_NOT_FOUND", "Storefront not found.", 404)`. |
| **VV-SEC-014** | Weak Customer Password Policy | **REMEDIATED (PASS)** | `customer-auth/register/route.js` enforces 8–128 chars with letters and numbers + disposable email block. |
| **VV-SEC-015** | `MESSAGING_ENCRYPTION_KEY` Fallback to `AUTH_SESSION_SECRET` | **REMEDIATED (PASS)** | `src/lib/messaging/crypto.js` throws in production if `MESSAGING_ENCRYPTION_KEY` < 16 chars and never uses `AUTH_SESSION_SECRET`. |
| **VV-SEC-016** | Unauthenticated `/api/v1/health` Exposes Data/Errors | **REMEDIATED (PASS)** | `src/app/api/v1/health/route.js` returns only `{ status, dataconnect }` without business records or raw errors. |
| **VV-SEC-017** | Ephemeral Local Filesystem Storage for Uploads | **PARTIALLY REMEDIATED (PARTIAL)** | `attachmentStorage.js` explicitly flags `LOCAL_EPHEMERAL` / `persistent: false` with adapter interface, but Cloud Storage/S3 is not yet wired. |
| **VV-SEC-018** | Wildcard `images.remotePatterns` (`**`) | **REMEDIATED (PASS)** | `next.config.mjs` restricts `remotePatterns` to `firebasestorage.googleapis.com`, `storage.googleapis.com`, `*.googleusercontent.com`, `images.unsplash.com`, plus env allowlist. |
| **VV-SEC-019** | Data Connect `COMPATIBLE` Schema Mode | **OPEN / ACCEPTED (PARTIAL)** | `dataconnect/dataconnect.yaml` remains `schemaValidation: "COMPATIBLE"`; only 4 storefront catalog queries are `@auth(level: PUBLIC)`. |
| **VV-SEC-020** | Checkout Route Custom Unbounded Rate-Limit Map | **REMEDIATED (PASS)** | `checkout/route.js` uses shared `checkRateLimit` and `getClientIp` from `src/lib/auth/rateLimit.js`. |
| **VV-SEC-021** | Public Media Route Exposing `isInternalNote` Attachments | **REMEDIATED (PASS)** | `public/shop/media/[businessId]/[fileName]/route.js` blocks business admins from reading `isInternalOnlySupportAttachment()` files (`403`). |

**Special Verification Notes:**
- **Auth Context Cache (`30s` TTL):** Bounded to 500 entries and invalidated on `updatePlatformUser`, `revokeAllUserSessions`, and `logout`.
- **Redis / Multi-Instance & Physical Verification:** Rate limiting (`rateLimit.js`) and login attempt tracking (`store.js`) remain process-local; physical multi-instance failover and live browser hydration tests were not executed in this static/local audit.

---

## H. Final Summary

1. **Total security mechanisms discovered:** 21 evaluated security mechanisms/areas.
2. **PASS count:** 13
3. **PARTIAL count:** 6
4. **FAIL count:** 1
5. **NOT VERIFIED count:** 1
6. **DEFERRED count:** 0
7. **Findings by severity:** 0 Critical, 0 High, 2 Medium (`VV-AUD-001`, `VV-AUD-002`), 4 Low (`VV-AUD-003`–`VV-AUD-006`), 1 Informational (`VV-AUD-007`).
8. **Fully implemented mechanisms:** Firebase Auth integration, `HS256` dual-cookie session isolation, persistent PostgreSQL session revocation & cutoff, Super Admin `RESET_PASSWORD`/`FORCE_LOGOUT`/impersonation, RBAC & branch scope enforcement, global HTTP security headers, `TRUST_PROXY` gating, WhatsApp webhook `HMAC-SHA256` fail-closed verification, `AES-256-GCM` messaging credential encryption, Data Connect `@auth(level: NO_ACCESS)` isolation, Razorpay `HMAC-SHA256` & atomic PostgreSQL webhook idempotency, magic-byte upload validation & internal-note isolation, and cron `CRON_SECRET` + PostgreSQL lease locking.
9. **Remaining coding work:** Upgrade `next` and `firebase` (`VV-AUD-001`), add rate limiting & monotonic status checks to `POST /api/v1/webhooks/whatsapp` (`VV-AUD-003`), optionally encrypt `renderedBody` in `PlatformAuditLog` (`VV-AUD-004`), and switch Data Connect to `STRICT` schema validation when ready (`VV-AUD-006`).
10. **Remaining configuration work:** Set `AUTH_SESSION_SECRET` (>=32 chars), `MESSAGING_ENCRYPTION_KEY` (>=16 chars), `TRUST_PROXY`, `WHATSAPP_*`, and `RAZORPAY_*` secrets in target environment variables; verify Cloud SQL encryption at rest settings.
11. **Remaining paid infrastructure work:** Provision managed Redis for distributed rate limiting (`VV-AUD-002`) and Firebase Storage / S3 for persistent media uploads (`VV-AUD-005`).
12. **Staging / Production Readiness:**
    - **Staging:** **Ready** (Next.js production build `npm run build` succeeded in 1m 11s; core auth/payment/cron unit tests pass), provided `AUTH_SESSION_SECRET` and `MESSAGING_ENCRYPTION_KEY` are configured in staging env.
    - **Production:** **Conditionally Ready (Not Yet Recommended for Multi-Instance / Live Traffic)** until `VV-AUD-001` (`next`/`firebase` dependency upgrades) is resolved, production secrets are provisioned, and distributed rate limiting (Redis) + persistent object storage (Firebase Storage/S3) are configured for horizontal scaling.
