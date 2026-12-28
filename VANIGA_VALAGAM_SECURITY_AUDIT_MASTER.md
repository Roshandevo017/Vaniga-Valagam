# VANIGA VALAGAM — COMPREHENSIVE SECURITY AUDIT (PHASE 1)

**Assessment Date:** 2026-12-28  
**Phase:** Phase 1 — Full Security Discovery & Vulnerability Assessment (Strictly Read-Only)  
**Standards Referenced:** OWASP ASVS 5.0.0, OWASP API Security Top 10 (2023), OWASP WSTG, PCI DSS 4.0.1  
**Codebase Scope:** Next.js 15.3.0 / React 19.1.0 frontend & API (`src/`), 223 API routes, Firebase Auth, Firebase Data Connect (`dataconnect/`), 26 Business Modules, Customer Storefront, Super Admin Dashboard, Payment Gateway (`MOCK`, `RAZORPAY_TEST`, `RAZORPAY_LIVE`), Cron/Background Jobs, and Infrastructure/Dependencies.

---

## 1. Executive Summary & Final Security Assessment

A comprehensive, strictly read-only source-code and configuration security assessment of **Vaniga Valagam** was conducted across authentication, authorization, multi-tenant isolation, 223 API routes, Firebase Data Connect GraphQL operations, Super Admin controls, payment gateway integration, cron jobs, frontend security, and infrastructure dependencies.

### Total Vulnerabilities by Severity

| Severity | Confirmed | Suspected | Total |
|---|---:|---:|---:|
| **Critical** | 0 | 0 | **0** |
| **High** | 5 | 0 | **5** |
| **Medium** | 8 | 0 | **8** |
| **Low** | 5 | 0 | **5** |
| **Informational** | 1 | 0 | **1** |
| **Total** | **19** | **0** | **19** |

### Domain Verdicts
- **Tenant Isolation:** Strong at the database and API layers—all non-admin business routes derive `businessId` from `session.business.id`, and Data Connect operations enforce `@auth(level: NO_ACCESS)` except 4 `@auth(level: PUBLIC)` storefront read queries. Primary gap is trusting unvalidated `x-forwarded-host` in [src/middleware.js](file:///d:/vaniga%20valagam/src/middleware.js#L29) (`VV-SEC-008`).
- **Authentication & Authorization:** Strong `scrypt` hashing, dual-cookie isolation (`vv_session` vs `vv_customer_session`), and Super Admin checks across all 72 `/api/v1/admin/*` routes. Primary gaps are process-local in-memory session revocation (`VV-SEC-002`), failure to revoke active session cookies on password reset / `FORCE_LOGOUT` (`VV-SEC-003`), Super Admin `RESET_PASSWORD` returning live `resetLink` in API responses (`VV-SEC-004`), spoofable `X-Forwarded-For` rate limiting (`VV-SEC-006`), and impersonation JWT claim inconsistency (`VV-SEC-012`).
- **Payment Integration Readiness:** **Not ready for live production payments.** Signature verification (`HMAC-SHA256`), server-to-server amount/currency checks, and test/live/mock separation are well-structured, but [src/lib/payments/webhookStore.js](file:///d:/vaniga%20valagam/src/lib/payments/webhookStore.js#L6-L54) has a TOCTOU race condition and a bounded 500-event replay window (`VV-SEC-007`).
- **Production Deployment Blockers:**
  1. `VV-SEC-001` (High): Fail-open WhatsApp webhook verification when `WHATSAPP_APP_SECRET` is unset.
  2. `VV-SEC-002` & `VV-SEC-003` (High): Persistent session revocation/invalidation across restarts, instances, password resets, and `FORCE_LOGOUT`.
  3. `VV-SEC-004` (High): Removing `resetLink` from the Super Admin `RESET_PASSWORD` API response.
  4. `VV-SEC-005` (High): Configuring global HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`).
  5. `VV-SEC-007` (Medium): Atomic PostgreSQL webhook idempotency table before enabling `RAZORPAY_LIVE`.
  6. `VV-SEC-006` & `VV-SEC-011` (Medium): Trusted-proxy IP rate limiting and upgrading `next` / `firebase` to resolve the 7 `npm audit --omit=dev` advisories.

---

## 2. Vulnerability Register

| ID | Title | Severity | Status | Primary File(s) |
|---|---|---|---|---|
| VV-SEC-001 | Fail-Open WhatsApp Webhook Signature Verification | High | Confirmed | `src/app/api/v1/webhooks/whatsapp/route.js` |
| VV-SEC-002 | Process-Local In-Memory Session Revocation (`revokedSessionIds`) | High | Confirmed | `src/lib/auth/store.js`, `src/lib/auth/session.js` |
| VV-SEC-003 | Password Reset & Force-Logout Do Not Revoke Active Session Cookies | High | Confirmed | `src/app/api/v1/auth/reset-password/route.js`, `src/lib/admin/service.js` |
| VV-SEC-004 | Super Admin `RESET_PASSWORD` Returns Live Reset Link in API Response | High | Confirmed | `src/lib/admin/service.js` |
| VV-SEC-005 | Missing Global HTTP Security Headers (CSP, HSTS, X-Frame-Options) | High | Confirmed | `next.config.mjs`, `src/middleware.js` |
| VV-SEC-006 | Rate Limiting & Lockout Bypassable via `X-Forwarded-For` + Memory Growth | Medium | Confirmed | `src/lib/auth/rateLimit.js`, `src/app/api/v1/auth/login/route.js` |
| VV-SEC-007 | Razorpay Webhook Idempotency TOCTOU Race & 500-Event Replay Window | Medium | Confirmed | `src/lib/payments/webhookStore.js` |
| VV-SEC-008 | Unvalidated `x-forwarded-host` & `x-forwarded-proto` Header Trust | Medium | Confirmed | `src/middleware.js`, `src/lib/auth/session.js` |
| VV-SEC-009 | Unrate-Limited `idToken` Login Path & Unauthenticated Email Resend | Medium | Confirmed | `src/app/api/v1/auth/login/route.js`, `src/app/api/v1/auth/verification/route.js` |
| VV-SEC-010 | Auth Context Cache (30s) Not Invalidated on Admin User Deactivation | Medium | Confirmed | `src/lib/admin/service.js`, `src/lib/auth/store.js` |
| VV-SEC-011 | Known High/Moderate Vulnerabilities in Production npm Dependencies | Medium | Confirmed | `package.json`, `package-lock.json` |
| VV-SEC-012 | Super Admin Impersonation Payload Inconsistency in JWT Claims | Medium | Confirmed | `src/lib/auth/workspace.js`, `src/app/api/v1/auth/switch-branch/route.js` |
| VV-SEC-013 | `apiError()` Argument Order Bug in Public Enquiries Route | Medium | Confirmed | `src/app/api/v1/public/shop/[businessSlug]/enquiries/route.js` |
| VV-SEC-014 | Weak Customer Password Policy (6-Char Min, No Complexity) | Low | Confirmed | `src/app/api/v1/customer-auth/register/route.js` |
| VV-SEC-015 | Cryptographic Key Coupling (`MESSAGING_ENCRYPTION_KEY` Fallback) | Low | Confirmed | `src/lib/messaging/crypto.js` |
| VV-SEC-016 | Unauthenticated `/api/v1/health` Exposes Business Data & Raw Errors | Low | Confirmed | `src/app/api/v1/health/route.js` |
| VV-SEC-017 | Ephemeral Local Filesystem Storage for Uploads | Low | Confirmed | `src/lib/support/attachmentStorage.js`, `src/app/api/v1/shop/banners/upload/route.js` |
| VV-SEC-018 | Wildcard `images.remotePatterns` (`hostname: "**"`) in Next.js Config | Low | Confirmed | `next.config.mjs` |
| VV-SEC-019 | Data Connect `COMPATIBLE` Schema Mode & Public Storefront Queries | Informational | Confirmed | `dataconnect/dataconnect.yaml`, `dataconnect/example/queries.gql` |

---

## 3. Detailed Findings

### VV-SEC-001: Fail-Open WhatsApp Webhook Signature Verification
- **Affected Module & File:** Messaging Webhooks — [whatsapp/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/webhooks/whatsapp/route.js#L51-L60)
- **Exact Code Location:** Lines 51–60 (`POST` handler)
- **Description:** `POST /api/v1/webhooks/whatsapp` only calls `verifyMetaSignature(rawBody, signature, appSecret)` inside `if (appSecret)`. When `WHATSAPP_APP_SECRET` is unset and not stored in `PlatformConfig`, signature verification is skipped completely.
- **Attack Scenario:** An unauthenticated caller sends forged WhatsApp webhook JSON payloads to `POST /api/v1/webhooks/whatsapp`, manipulating internal message dispatch logs and status tracking.
- **Business Impact:** Unauthorized state mutation of messaging logs and false delivery statuses.
- **Severity:** High | **Status:** Confirmed
- **Evidence:** `if (appSecret) { const valid = verifyMetaSignature(...); ... }`
- **Safe Verification Steps:** In a test environment where `WHATSAPP_APP_SECRET` and DB `appSecret` are empty, send a mock `POST` without `x-hub-signature-256` and observe HTTP 200 instead of 401/503.
- **Recommended Remediation:** Fail closed: if `!appSecret`, immediately return HTTP `503` (or `401`) and never invoke `processWhatsAppWebhookPayload()`.

### VV-SEC-002: Process-Local In-Memory Session Revocation (`revokedSessionIds`)
- **Affected Module & File:** Authentication & Session Management — [store.js](file:///d:/vaniga%20valagam/src/lib/auth/store.js#L17), [session.js](file:///d:/vaniga%20valagam/src/lib/auth/session.js#L266), [logout/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/auth/logout/route.js#L12-L15)
- **Exact Code Location:** `src/lib/auth/store.js` lines 17, 456–462; `src/lib/auth/session.js` line 266.
- **Description:** `revokedSessionIds` is stored in a process-local `Set` on `globalThis.__vvAuthRuntime`. Logout and branch-switch revocations are not persisted to PostgreSQL/Redis, are lost on server restart, are not shared across instances, and have no TTL cleanup.
- **Attack Scenario:** A user logs out on instance A (or before a restart), and an attacker holding the previously captured `vv_session` cookie replays it against instance B (or after restart) and remains authenticated for up to 8 hours.
- **Business Impact:** Failure of session invalidation (OWASP ASVS V3.3).
- **Severity:** High | **Status:** Confirmed
- **Evidence:** `revokedSessionIds: new Set()` in `globalForAuth.__vvAuthRuntime`.
- **Safe Verification Steps:** Log in with a test account, capture `vv_session`, call `/api/v1/auth/logout`, restart the local dev server, and replay `GET /api/v1/auth/session` with the old cookie.
- **Recommended Remediation:** Persist revoked `jti` tokens (with `exp` TTL) in PostgreSQL/Redis, or store `sessionInvalidatedAt` per `UserProfile` and reject any JWT with `iat < sessionInvalidatedAt`.

### VV-SEC-003: Password Reset & Force-Logout Do Not Revoke Active Session Cookies
- **Affected Module & File:** Authentication & Super Admin — [reset-password/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/auth/reset-password/route.js#L34-L47), [service.js](file:///d:/vaniga%20valagam/src/lib/admin/service.js#L2317-L2328)
- **Exact Code Location:** `reset-password/route.js` lines 34–47; `src/lib/admin/service.js` lines 2317–2328.
- **Description:** Completing a password reset or triggering Super Admin `FORCE_LOGOUT` (`adminAuth.revokeRefreshTokens`) does not invalidate existing `vv_session` or `vv_customer_session` HMAC cookies.
- **Attack Scenario:** After account compromise, the victim resets their password or an admin triggers Force Logout, yet the attacker's existing `vv_session` cookie remains valid for up to 8 hours.
- **Business Impact:** Inability to terminate compromised sessions during incident response.
- **Severity:** High | **Status:** Confirmed
- **Evidence:** Neither handler updates a server-side session revocation timestamp or revokes active `jti` records.
- **Safe Verification Steps:** Establish a test session cookie, execute `FORCE_LOGOUT` for that test user from Super Admin, and verify the existing `vv_session` cookie still succeeds on `/api/v1/auth/session`.
- **Recommended Remediation:** Store `sessionInvalidatedAt` on `UserProfile` in PostgreSQL; update it on password reset and `FORCE_LOGOUT`, and enforce `payload.iat * 1000 >= sessionInvalidatedAt` in `getServerSession()` and `getCustomerServerSession()`.

### VV-SEC-004: Super Admin `RESET_PASSWORD` Returns Live Reset Link in API Response
- **Affected Module & File:** Super Admin User Management — [service.js](file:///d:/vaniga%20valagam/src/lib/admin/service.js#L2299-L2315)
- **Exact Code Location:** `performUserSecurityAction()` lines 2299–2315.
- **Description:** When a Super Admin triggers `RESET_PASSWORD`, the server calls `adminAuth.generatePasswordResetLink(user.email)` and returns `{ ok: true, resetLinkGenerated: true, resetLink }` in the JSON response.
- **Attack Scenario:** A compromised or malicious Super Admin (or anyone reading admin API responses/logs) obtains the live OOB reset link for any user and resets their password directly without email inbox access.
- **Business Impact:** Single-admin account takeover of any tenant user or business owner.
- **Severity:** High | **Status:** Confirmed
- **Evidence:** `return { ok: true, resetLinkGenerated: true, resetLink };` (line 2314).
- **Safe Verification Steps:** Invoke `POST /api/v1/admin/users/<testUserId>/security` with `{"action":"RESET_PASSWORD"}` as a test Super Admin and observe `resetLink` in the JSON payload.
- **Recommended Remediation:** Send the reset link exclusively via `sendTransactionalEmail()` / `sendFirebasePasswordReset()` and return only `{ ok: true, resetEmailSent: true }`.

### VV-SEC-005: Missing Global HTTP Security Headers
- **Affected Module & File:** Next.js Configuration & Middleware — [next.config.mjs](file:///d:/vaniga%20valagam/next.config.mjs#L1-L19), [middleware.js](file:///d:/vaniga%20valagam/src/middleware.js#L1-L118)
- **Exact Code Location:** `next.config.mjs` (entire file); `src/middleware.js` (entire file).
- **Description:** No global HTTP security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) are configured for HTML pages or API responses.
- **Attack Scenario:** An attacker embeds the login, dashboard, or checkout page in a malicious `<iframe>` for clickjacking, or exploits any future DOM/reflected XSS without CSP restrictions.
- **Business Impact:** Exposure to clickjacking, MIME-sniffing, and lack of defense-in-depth against XSS.
- **Severity:** High | **Status:** Confirmed
- **Evidence:** `next.config.mjs` only configures `reactStrictMode`, `images`, and `allowedDevOrigins`.
- **Safe Verification Steps:** Inspect HTTP response headers on `GET /login` and `GET /dashboard` and verify absence of `Content-Security-Policy` and `X-Frame-Options`.
- **Recommended Remediation:** Add `headers()` in `next.config.mjs` (and/or nonce-based CSP in `src/middleware.js`) enforcing `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, and a strict `Content-Security-Policy`.

### VV-SEC-006: Rate Limiting & Lockout Bypassable via `X-Forwarded-For` + Memory Growth
- **Affected Module & File:** Rate Limiting — [rateLimit.js](file:///d:/vaniga%20valagam/src/lib/auth/rateLimit.js#L8-L35), [login/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/auth/login/route.js#L83-L86)
- **Exact Code Location:** `rateLimit.js` lines 8–35; `login/route.js` lines 83–86; `customer-auth/login/route.js` lines 35–38.
- **Description:** `getClientIp()` and login routes read the first value of `x-forwarded-for` directly without verifying a trusted proxy. Additionally, `buckets` and `loginAttempts` are unbounded in-memory `Map`s.
- **Attack Scenario:** An attacker rotates the `X-Forwarded-For` header on each request to bypass the 5-attempt login lockout and endpoint rate limits, while growing the in-memory `Map`s.
- **Business Impact:** Credential stuffing, brute-force attacks, OTP/email spam, and process memory exhaustion.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** `return forwarded.split(",")[0].trim();` in `rateLimit.js`.
- **Safe Verification Steps:** Send 6 failed login attempts for a test account while varying `X-Forwarded-For`; observe 401 instead of 429.
- **Recommended Remediation:** Use platform-verified client IP, add account-level lockout independent of IP, and back rate limiters with Redis (with TTL eviction).

### VV-SEC-007: Razorpay Webhook Idempotency TOCTOU Race & 500-Event Replay Window
- **Affected Module & File:** Payment Gateway — [webhookStore.js](file:///d:/vaniga%20valagam/src/lib/payments/webhookStore.js#L6-L54)
- **Exact Code Location:** Lines 6–54 (`hasProcessedWebhookEvent`, `markWebhookEventProcessed`).
- **Description:** Idempotency checks read a single `PlatformConfig` JSON array (`MAX_STORED_EVENTS = 500`), then write it back in a separate non-atomic operation.
- **Attack Scenario:** Concurrent webhook retries race past `hasProcessedWebhookEvent()` before `markWebhookEventProcessed()` completes; or after 500 newer webhooks, an older signed webhook event key is evicted and can be replayed.
- **Business Impact:** Duplicate subscription payment finalization or state corruption under concurrent/replayed webhooks.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** `.slice(0, MAX_STORED_EVENTS)` and separate `getPlatformConfigRecord` / `upsertPlatformConfigRecord` calls.
- **Safe Verification Steps:** Code inspection of `hasProcessedWebhookEvent` + `markWebhookEventProcessed` shows no database transaction or unique constraint.
- **Recommended Remediation:** Create a dedicated `WebhookEvent` table with a `UNIQUE` constraint on `eventKey` and insert atomically before processing.

### VV-SEC-008: Unvalidated `x-forwarded-host` & `x-forwarded-proto` Header Trust
- **Affected Module & File:** Multi-Tenant Routing & Cookies — [middleware.js](file:///d:/vaniga%20valagam/src/middleware.js#L29), [session.js](file:///d:/vaniga%20valagam/src/lib/auth/session.js#L145-L152)
- **Exact Code Location:** `middleware.js` line 29; `session.js` lines 145–152; `storefront-health/route.js` lines 5, 13.
- **Description:** `middleware.js` trusts `x-forwarded-host` for storefront tenant resolution, and `isHttpsRequest()` trusts `x-forwarded-proto` to decide whether session cookies get the `Secure` attribute.
- **Attack Scenario:** If deployed without a proxy that strips/overwrites client-supplied `x-forwarded-*` headers, an attacker can spoof `x-forwarded-host` to route requests to another tenant's storefront or spoof `x-forwarded-proto: http` to strip `Secure` from cookies.
- **Business Impact:** Cookie security downgrade and host-header tenant routing manipulation.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** `const rawHost = request.headers.get("x-forwarded-host") || request.headers.get("host");`
- **Safe Verification Steps:** Send a request with `X-Forwarded-Host: test-tenant.localhost` to `GET /api/v1/public/storefront-health` and observe reflection.
- **Recommended Remediation:** Only trust `x-forwarded-*` headers when `TRUST_PROXY=true`, and always set `secure: process.env.NODE_ENV === "production"` for session cookies.

### VV-SEC-009: Unrate-Limited `idToken` Login Path & Unauthenticated Email Resend
- **Affected Module & File:** Auth APIs — [login/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/auth/login/route.js#L38-L53), [verification/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/auth/verification/route.js#L50-L58)
- **Exact Code Location:** `login/route.js` lines 38–53; `verification/route.js` lines 50–58.
- **Description:** `POST /api/v1/auth/login` Path A (`body.idToken`) performs no rate limiting before calling Firebase `verifyIdToken`. `POST /api/v1/auth/verification` allows unauthenticated `action: "resend"` using only an email address.
- **Attack Scenario:** Attackers flood `auth/login` with invalid `idToken`s or abuse `auth/verification` to spam verification emails to known addresses.
- **Business Impact:** Third-party API/email quota exhaustion and user inbox harassment.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** `checkLoginRateLimit` is only inside the `else` branch (Path B) of `login/route.js`.
- **Safe Verification Steps:** Send repeated `POST /api/v1/auth/login` requests with `{"idToken":"invalid"}` and observe no 429 response.
- **Recommended Remediation:** Apply rate limiting to Path A in `auth/login` and enforce per-email cooldowns in `auth/verification`.

### VV-SEC-010: Auth Context Cache (30s) Not Invalidated on Admin User Deactivation
- **Affected Module & File:** Admin & Auth Cache — [service.js](file:///d:/vaniga%20valagam/src/lib/admin/service.js#L2230-L2277), [store.js](file:///d:/vaniga%20valagam/src/lib/auth/store.js#L11)
- **Exact Code Location:** `src/lib/admin/service.js` lines 2230–2277 (`updatePlatformUser`).
- **Description:** `updatePlatformUser()` sets `isActive: false` in PostgreSQL but does not call `invalidateAuthContextCache(existing.authUid)`.
- **Attack Scenario:** A deactivated user continues making authenticated API requests for up to 30 seconds until the local cache TTL expires.
- **Business Impact:** Delayed enforcement of account suspension.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** `invalidateAuthContextCache` is not imported or called in `updatePlatformUser`.
- **Safe Verification Steps:** Deactivate an active test user via `PATCH /api/v1/admin/users/<id>` and immediately call `/api/v1/auth/session` with that user's cookie within 30s.
- **Recommended Remediation:** Call `invalidateAuthContextCache(existing.authUid)` in `updatePlatformUser` and back revocation/suspension checks with a shared store.

### VV-SEC-011: Known High/Moderate Vulnerabilities in Production npm Dependencies
- **Affected Module & File:** Dependencies — [package.json](file:///d:/vaniga%20valagam/package.json), `package-lock.json`
- **Exact Code Location:** `next: ^15.3.0`, `firebase: ^12.19.0`
- **Description:** `npm audit --omit=dev` reports **7 vulnerabilities (6 High, 1 Moderate)** affecting `postcss` (via `next`), `@grpc/grpc-js`, `@firebase/firestore`, and `firebase`.
- **Attack Scenario:** Exploitation of known upstream CVEs in `next`/`postcss` or `@grpc/grpc-js`.
- **Business Impact:** Supply-chain / framework vulnerability exposure.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** `npm audit --omit=dev` output: `7 vulnerabilities (1 moderate, 6 high)`.
- **Safe Verification Steps:** Run `npm audit --omit=dev`.
- **Recommended Remediation:** Upgrade `next` and `firebase` to patched releases and re-verify `npm audit --omit=dev`.

### VV-SEC-012: Super Admin Impersonation Payload Inconsistency in JWT Claims
- **Affected Module & File:** Workspace & Branch Switching — [workspace.js](file:///d:/vaniga%20valagam/src/lib/auth/workspace.js#L294-L310), [switch-branch/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/auth/switch-branch/route.js#L76-L91)
- **Exact Code Location:** `workspace.js` lines 304–305; `switch-branch/route.js` lines 82–83.
- **Description:** `workspace.js` sets `role: impContext.user.role` (`BUSINESS_OWNER`) and `permissions: []`, whereas `switch-branch/route.js` sets `role: "SUPER_ADMIN"` and `permissions: impContext.user.permissions`. `middleware.js` evaluates `canAccessPath()` directly from JWT `payload.role` and `payload.permissions`.
- **Attack Scenario:** An impersonating Super Admin is blocked by `middleware.js` on `/dashboard/business` after `workspace.js`, or allowed to navigate to `/admin` pages in `middleware.js` after `switch-branch`.
- **Business Impact:** Broken RBAC consistency between Next.js middleware and API routes during impersonation.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** Direct comparison of JWT payload construction in `workspace.js` vs `switch-branch/route.js`.
- **Safe Verification Steps:** Inspect JWT claims issued by `POST /api/v1/admin/businesses/[id]/impersonate` vs `POST /api/v1/auth/switch-branch`.
- **Recommended Remediation:** Standardize impersonation JWT claims to `role: impContext.user.role` and `permissions: impContext.user.permissions` (which excludes `platform:manage`).

### VV-SEC-013: `apiError()` Argument Order Bug in Public Enquiries Route
- **Affected Module & File:** Public Storefront API — [enquiries/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/public/shop/[businessSlug]/enquiries/route.js#L11-L21)
- **Exact Code Location:** Lines 13 and 19.
- **Description:** Calls `apiError("Storefront not found.", 404, "SHOP_NOT_FOUND")` instead of `apiError(code, message, status)`. Passing a string as `status` causes `NextResponse.json(..., { status: "SHOP_NOT_FOUND" })` to throw `RangeError`.
- **Attack Scenario:** Submitting an enquiry to a non-existent slug or triggering an error causes an unhandled exception (HTTP 500) and leaks `err.message` in `error.code`.
- **Business Impact:** Service instability and potential internal error message disclosure.
- **Severity:** Medium | **Status:** Confirmed
- **Evidence:** `return apiError("Storefront not found.", 404, "SHOP_NOT_FOUND");`
- **Safe Verification Steps:** Send `POST /api/v1/public/shop/nonexistent-slug/enquiries` and observe 500 `RangeError`.
- **Recommended Remediation:** Fix argument order to `apiError("SHOP_NOT_FOUND", "Storefront not found.", 404)` and sanitize caught errors.

### VV-SEC-014: Weak Customer Password Policy
- **Affected Module & File:** Customer Registration — [customer-auth/register/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/customer-auth/register/route.js#L52)
- **Exact Code Location:** Line 52 (`password.length < 6`).
- **Description:** Customer registration only requires 6 characters with no complexity rules, whereas `reset-password` requires 8+ characters with letters and numbers.
- **Attack Scenario:** Customers register with weak 6-character passwords susceptible to brute-force/credential-stuffing.
- **Business Impact:** Increased risk of customer account takeover.
- **Severity:** Low | **Status:** Confirmed
- **Recommended Remediation:** Enforce minimum 8 characters and consistent complexity checks across registration and reset flows.

### VV-SEC-015: Cryptographic Key Coupling (`MESSAGING_ENCRYPTION_KEY` Fallback)
- **Affected Module & File:** Secret Encryption — [crypto.js](file:///d:/vaniga%20valagam/src/lib/messaging/crypto.js#L7-L14)
- **Exact Code Location:** Lines 7–14 (`getEncryptionKey`).
- **Description:** Falls back to `getSessionSecret()` (`AUTH_SESSION_SECRET`) when `MESSAGING_ENCRYPTION_KEY` is unset.
- **Attack Scenario:** Rotating `AUTH_SESSION_SECRET` breaks decryption of all stored WhatsApp/SMS/gateway secrets in `PlatformConfig`.
- **Business Impact:** Operational coupling and inability to rotate session secrets independently.
- **Severity:** Low | **Status:** Confirmed
- **Recommended Remediation:** Require a dedicated `MESSAGING_ENCRYPTION_KEY` in production and fail closed if missing.

### VV-SEC-016: Unauthenticated `/api/v1/health` Exposes Business Data & Raw Errors
- **Affected Module & File:** Health Endpoint — [health/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/health/route.js#L5-L38)
- **Exact Code Location:** Lines 5–38 (`GET` handler).
- **Description:** `GET /api/v1/health?slug=...` is unauthenticated and returns `business: result.data` and raw `result.error`.
- **Attack Scenario:** Unauthenticated callers enumerate business slugs and inspect internal Data Connect error messages.
- **Business Impact:** Minor information disclosure.
- **Severity:** Low | **Status:** Confirmed
- **Recommended Remediation:** Return only `{ status: "healthy" | "degraded" }` without business records or internal error objects.

### VV-SEC-017: Ephemeral Local Filesystem Storage for Uploads
- **Affected Module & File:** File Storage — [attachmentStorage.js](file:///d:/vaniga%20valagam/src/lib/support/attachmentStorage.js#L42-L44), [banners/upload/route.js](file:///d:/vaniga%20valagam/src/app/api/v1/shop/banners/upload/route.js#L76-L86)
- **Exact Code Location:** `attachmentStorage.js` lines 42–44; `banners/upload/route.js` lines 76–86.
- **Description:** Writes uploaded files to `.storage/support-attachments` on local disk.
- **Attack Scenario:** In multi-instance or serverless deployments, files uploaded to one instance are unavailable on others and lost on redeploy.
- **Business Impact:** Data loss and broken attachments/banners in scaled production.
- **Severity:** Low | **Status:** Confirmed
- **Recommended Remediation:** Implement the Firebase Storage / S3 adapter before production deployment.

### VV-SEC-018: Wildcard `images.remotePatterns` (`hostname: "**"`)
- **Affected Module & File:** Next.js Config — [next.config.mjs](file:///d:/vaniga%20valagam/next.config.mjs#L5-L7)
- **Exact Code Location:** Lines 5–7.
- **Description:** Allows `/_next/image` to proxy images from any external HTTPS domain.
- **Attack Scenario:** Attackers abuse `/_next/image?url=https://...` to proxy arbitrary external images through the application's origin/bandwidth.
- **Business Impact:** Bandwidth abuse and potential SSRF-adjacent proxying.
- **Severity:** Low | **Status:** Confirmed
- **Recommended Remediation:** Restrict `remotePatterns` to trusted storage/CDN hostnames.

### VV-SEC-019: Data Connect `COMPATIBLE` Schema Mode & Public Storefront Queries
- **Affected Module & File:** Data Connect — [dataconnect.yaml](file:///d:/vaniga%20valagam/dataconnect/dataconnect.yaml#L10), [queries.gql](file:///d:/vaniga%20valagam/dataconnect/example/queries.gql#L3)
- **Exact Code Location:** `dataconnect.yaml` line 10; `queries.gql` lines 3, 500, 542, 582.
- **Description:** `schemaValidation: "COMPATIBLE"` allows schema drift between Postgres and Data Connect; 4 storefront read queries use `@auth(level: PUBLIC)`.
- **Business Impact:** Informational; requires periodic schema drift checks and field-level review of public queries.
- **Severity:** Informational | **Status:** Confirmed
- **Recommended Remediation:** Transition to `STRICT` schema validation once migrations stabilize and audit fields returned by the 4 `@auth(level: PUBLIC)` queries.

---

## 4. Domain-by-Domain Technical Summary

### 4.1 Authentication & Authorization
- **Dual-Cookie Isolation:** `vv_session` (business/admin) and `vv_customer_session` (customer) are strictly separated in `src/lib/auth/session.js`.
- **Password Hashing & Token Verification:** `scrypt` with 16-byte salt and `timingSafeEqual` (`src/lib/auth/crypto.js`); Firebase ID tokens verified with `verifyIdToken(token, true)`.
- **RBAC:** 7 roles and module permission matrix in `src/lib/auth/rbac.js`. All 223 API routes were scanned; every protected route enforces `getServerSession()` / `getCustomerServerSession()`.

### 4.2 Multi-Tenant Isolation
- **API & BOLA:** Automated scan confirmed **zero** non-admin business routes trust client-supplied `businessId` over `session.business.id`. Dynamic `[id]` routes (`sales/[saleId]`, `hr/payslip/[payrollId]`, `b2b/quotations/[quotationId]/pdf`, `subscription/invoices/[paymentId]`, `khata/accounts/[customerId]/statement`, `employees/[membershipId]`, `businesses/gst-registrations/[registrationId]`) verify UUIDs and tenant/branch ownership.
- **Attachment Isolation:** `authorizeAttachmentOperation()` (`src/lib/support/attachmentStorage.js`) enforces UUID/filename regex, `path.resolve()` prefix checks, magic-byte validation, tenant ownership, and blocks business users from reading `isInternalNote: true` admin attachments.

### 4.3 API & GraphQL (OWASP API Top 10)
- **Data Connect GraphQL:** All operational queries/mutations use `@auth(level: NO_ACCESS)` and parameterized variables via `executeAdminGraphql()`. Client-side `getDataConnectClient()` is unused. No SQL/GraphQL string-interpolation injection was found.

### 4.4 Payment Gateway (`MOCK`, `RAZORPAY_TEST`, `RAZORPAY_LIVE`)
- **Controls Verified:** Server-side amount/tax calculation (`src/lib/shop/checkout-commit.js`, `src/lib/subscription/service.js`), HMAC-SHA256 checkout & webhook signature verification (`razorpayProvider.js`), server-to-server `fetchPaymentStatus()` order/amount/currency checks, `ALLOW_RAZORPAY_LIVE=true` + `NODE_ENV=production` live gate, and tenant-vs-platform merchant separation (`getMerchantOwnershipPolicy()`).
- **Blocker:** `VV-SEC-007` (atomic webhook idempotency).

### 4.5 Super Admin Security
- **Controls Verified:** All 72 `/api/v1/admin/*` routes enforce `assertSuperAdminSession()` (or equivalent), block access during business impersonation, block `isSuperAdmin` modification and `SUPER_ADMIN` role creation, and log to `PlatformAuditLog`.
- **Blockers:** `VV-SEC-004` (`resetLink` exposure), `VV-SEC-003` (`FORCE_LOGOUT` cookie revocation), `VV-SEC-010` (`authContextCache` invalidation), `VV-SEC-012` (impersonation JWT claims).

### 4.6 Cron, Frontend & Infrastructure
- **Cron (`src/lib/cron/`):** `authorizeCronOrAdmin` uses `timingSafeEqual` on `CRON_SECRET` and fails closed (`503`); `locking.js` uses PostgreSQL `UNIQUE` constraint leases with owner-checked renewal/release; state-mutating `GET` is disabled (`405`) on `subscription-reminders`.
- **Frontend:** Only 2 safe `dangerouslySetInnerHTML` usages (escaped JSON-LD and static theme script); no `eval()`/`innerHTML`; `localStorage`/`sessionStorage` hold only non-sensitive UI state.
- **Git & Secrets:** `.gitignore` excludes `.env`, `.env*.local`, `.dataconnect`, `.storage/`. Only `.env.example` is tracked in git.

---

## 5. Security Remediation Roadmap

### Phase 2A — Production Blockers (High Severity)
1. **VV-SEC-001:** Fail-closed WhatsApp webhook verification (`src/app/api/v1/webhooks/whatsapp/route.js`).
2. **VV-SEC-002 & VV-SEC-003:** Persistent session revocation/invalidation (`sessionInvalidatedAt` on `UserProfile` / Redis-backed `jti` store) enforced in `getServerSession()` and `getCustomerServerSession()`, updated on logout, password reset, and `FORCE_LOGOUT`.
3. **VV-SEC-004:** Remove `resetLink` from `performUserSecurityAction` API response (`src/lib/admin/service.js`) and send via email only.
4. **VV-SEC-005:** Configure global HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) in `next.config.mjs` / `src/middleware.js`.

### Phase 2B — Medium-Risk Hardening (Pre-Launch / Live Payments)
5. **VV-SEC-007:** Replace 500-item `PlatformConfig` JSON webhook store with an atomic PostgreSQL `WebhookEvent` table (`UNIQUE` on `eventKey`).
6. **VV-SEC-006 & VV-SEC-009:** Back rate limiting with Redis/DB, gate `x-forwarded-for` behind `TRUST_PROXY=true`, rate-limit `auth/login` Path A (`idToken`), and add per-email resend cooldowns.
7. **VV-SEC-008:** Restrict `x-forwarded-host` / `x-forwarded-proto` trust to `TRUST_PROXY=true`; force `secure: true` on cookies in production.
8. **VV-SEC-010 & VV-SEC-012:** Invalidate `authContextCache` in `updatePlatformUser()`, and standardize impersonation JWT `role`/`permissions`.
9. **VV-SEC-011:** Upgrade `next` and `firebase` to resolve the 7 `npm audit --omit=dev` advisories.
10. **VV-SEC-013:** Fix `apiError()` argument order in `src/app/api/v1/public/shop/[businessSlug]/enquiries/route.js`.

### Phase 2C — Defense-in-Depth & Operational Hygiene (Low / Informational)
11. **VV-SEC-014:** Align customer registration password policy to 8+ characters with letters and numbers.
12. **VV-SEC-015:** Require dedicated `MESSAGING_ENCRYPTION_KEY` in production.
13. **VV-SEC-016:** Strip business records and raw errors from unauthenticated `GET /api/v1/health`.
14. **VV-SEC-017:** Migrate local `.storage/support-attachments` to Firebase Storage or S3.
15. **VV-SEC-018:** Restrict `images.remotePatterns` in `next.config.mjs` to approved hosts.
16. **VV-SEC-019:** Enable `schemaValidation: "STRICT"` in `dataconnect/dataconnect.yaml` when schema migrations stabilize.
