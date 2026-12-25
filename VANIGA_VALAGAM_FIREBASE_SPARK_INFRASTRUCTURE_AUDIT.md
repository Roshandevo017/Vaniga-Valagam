# VANIGA VALAGAM — FIREBASE FREE (SPARK) PLAN INFRASTRUCTURE AUDIT

**Audit Date:** 25 December 2026  
**Project ID:** `vaiga-valagam` (Project Number: `876448425690`)  
**Target Workload:** 1,000 concurrent active users (performance & data correctness equally prioritized)  
**Audit Mode:** Strictly Read-Only (no billing changes, no deployments, no schema/code edits, no load tests, no secrets exposed)

> [!IMPORTANT]
> **Executive Verdict:** Remaining on the **Firebase Spark (Free) plan** is **NOT FEASIBLE** for Vaniga Valagam — neither for its current Next.js SSR + 220-API-route architecture, nor for 1,000 concurrent active users, nor for long-term database availability. Even at light usage, the Spark Data Connect cap (**8,200 operations/day**) and the **90-day Cloud SQL free trial expiry** will halt the application.

---

## 1. Verified Current Infrastructure

All items below were verified directly via read-only `firebase` CLI commands and repository configuration files (without exposing any credentials or `.env` values):

| Component | Verified Value / State | Source / Evidence | Status |
|---|---|---|---|
| **Firebase Project** | `vaiga-valagam` (`876448425690`), Display Name: `Vaniga Valagam`, State: `ACTIVE` | `firebase projects:list --json`, `.firebaserc` | **VERIFIED** |
| **Billing Plan** | **Spark (Free) Plan** (Blaze not enabled) | `firebase apphosting:backends:list` failed with: *"Your project vaiga-valagam must be on the Blaze (pay-as-you-go) plan to complete this command. Required API firebaseapphosting.googleapis.com can't be enabled until the upgrade is complete."* | **VERIFIED** |
| **Web App** | `Vaniga Valagam` (`1:876448425690:web:41e06c98516727408c27e3`), State: `ACTIVE` | `firebase apps:list --project vaiga-valagam --json` | **VERIFIED** |
| **Data Connect Service** | `vanigavalagam`, Region: `us-east4`, Connector: `example` (`2026-12-21T10:04:31Z`), Schema updated: `2026-12-21T10:05:02Z` | `firebase dataconnect:services:list --project vaiga-valagam --json` | **VERIFIED** |
| **Cloud SQL Instance** | Instance ID: `vanigavalagam-fdc`, Database: `fdcdb`, Region: `us-east4` | `firebase dataconnect:services:list`, `dataconnect/dataconnect.yaml` | **VERIFIED** |
| **Cloud SQL Trial / Tier / Pool** | Exact creation date, vCPU, RAM, `max_connections`, and trial expiry timestamp | `gcloud` unavailable; Cloud SQL Admin / Monitoring inaccessible | **UNKNOWN** |
| **Firebase Hosting** | Site `vaiga-valagam` (`https://vaiga-valagam.web.app`), channel `live` created `2026-12-03T12:36:49Z`. No `hosting` block in `firebase.json`. | `firebase hosting:sites:list`, `firebase hosting:channel:list`, `firebase.json` | **VERIFIED** |
| **Firebase App Hosting** | Disabled / Blocked (requires Blaze plan) | `firebase apphosting:backends:list` | **VERIFIED** |
| **Cloud Functions** | `firebase functions:list` returned error (`Failed to list functions`) | `firebase functions:list --project vaiga-valagam --json` | **VERIFIED** |
| **Firebase Extensions** | None installed (`[]`) | `firebase ext:list --project vaiga-valagam --json` | **VERIFIED** |
| **Local `dataconnect.yaml` vs Live** | `serviceId`, `location`, `database`, `instanceId`, `connectorDirs` match live service. **Mismatch:** Local `dataconnect.yaml` sets `schemaValidation: "COMPATIBLE"` while live validation is `STRICT` (per Phase 1 audit). | `dataconnect/dataconnect.yaml:1-13` | **VERIFIED** |

---

## 2. Spark Free Plan Compatibility & Quota Limitations

Based on official Firebase / Google Cloud Spark plan documentation and current codebase inspection:

| Service | Spark (Free) Plan Limit | Current Vaniga Valagam Usage / Impact | Compatible? |
|---|---|---|---|
| **Firebase Data Connect** | **8,200 GraphQL operations/day** (hard stop once reached); **10 GiB/month** egress | **Blocker:** A single POS sale uses `5+3N` ops; online checkout uses `8–11` ops; auth context miss uses `5` ops. 1,000 concurrent users would exhaust 8,200 ops in **~33–82 seconds**. | **NO** |
| **Cloud SQL for PostgreSQL** | **90-day (3-month) free trial** for 1st default Data Connect instance on Spark | **Critical Risk:** After 90 days without Blaze, the Cloud SQL instance (`vanigavalagam-fdc`) is **archived and becomes inaccessible**. | **NO (Temporary 90d only)** |
| **Firebase App Hosting (Next.js SSR)** | **Not available on Spark** (requires Blaze for Cloud Run, Cloud Build, Artifact Registry) | **Blocker:** App uses Next.js 15 App Router SSR, `src/middleware.js`, and **220 dynamic API routes** (`src/app/api/v1/**`). | **NO** |
| **Firebase Hosting (Static)** | Free up to 10 GB storage, ~10 GB/month transfer | Only serves static HTML/CSS/JS (`output: 'export'`). Cannot execute Node.js API routes or SSR. | **NO (for SSR/APIs)** |
| **Firebase Auth (Email/Password)** | **50,000 MAUs/month**, **3,000 DAUs/day**, **100 new accounts/hour/IP**, **1,000 verification emails/day**, **150 password reset emails/day** | Compatible for email/password & Google Sign-In up to 3,000 DAUs, **provided** daily reset/verification emails stay under 150 / 1,000. | **YES (within limits)** |
| **Firebase Auth (Phone/SMS)** | **Not supported on Spark** (requires Blaze) | Codebase uses email+password lookup by phone (`login/route.js`), not native Firebase Phone OTP. Native Phone Auth cannot be enabled on Spark. | **NO** |
| **File Storage** | App uses **local disk** `.storage/support-attachments/` (not Firebase Storage) | Works only on a single stateful server; fails on serverless/multi-instance hosting. Cloud Storage default buckets on new projects require Blaze. | **NO (for multi-instance)** |

---

## 3. Database Trial Expiry Risks (**VERIFIED**)

- Under Firebase Data Connect on the Spark plan, the first Cloud SQL for PostgreSQL instance (`vanigavalagam-fdc` in `us-east4`) receives a **3-month (90-day) no-cost trial**.
- **Expiry Consequence:** When the 90-day trial ends, if `vaiga-valagam` is still on Spark, **Cloud SQL archives the instance and all database reads/writes fail immediately**.
- **Timeline Risk:** Hosting channel `live` was created `2026-12-03` and Data Connect schema was updated `2026-12-21`. Assuming `vanigavalagam-fdc` was created in December 2026, the 90-day trial will expire around **March 2027** (exact creation date is **UNKNOWN** without Cloud SQL Admin access).
- **Post-Trial Cost:** Upgrading to Blaze keeps `vanigavalagam-fdc` active; minimum Cloud SQL PostgreSQL instance pricing starts around **$9.37/month** (depending on region/tier), plus Data Connect usage beyond 250,000 free ops/month ($0.90 per million ops).

---

## 4. Hosting, Deployment, Storage & External Services

### 4.1 Hosting & Deployment Restrictions (**VERIFIED**)
- `package.json` runs `next start -p 8080` (full Node.js SSR + 220 API routes + `src/middleware.js`).
- `firebase.json` has **no `hosting` configuration**, and there is no `apphosting.yaml`, `Dockerfile`, or `vercel.json` in the repository.
- **Deployment on Spark is impossible** for the current Next.js backend because neither Firebase Hosting (static-only) nor Firebase App Hosting (Blaze-only) can run Next.js SSR/API routes on Spark.

### 4.2 Storage Dependencies (**VERIFIED**)
- `src/lib/support/attachmentStorage.js` and `src/app/api/v1/shop/banners/upload/route.js` write up to 2 MiB files to local disk (`.storage/support-attachments/<businessId>/`).
- Zero Firebase Storage (`firebase/storage`) or GCS SDKs exist in `package.json`.
- Remaining on local disk prevents horizontal scaling (multiple workers cannot share uploaded banners or support attachments).

### 4.3 External Services & Billing Requirements (**VERIFIED**)
- **Email (`src/lib/email/config.js`):** Configured for `mailtrap_sandbox` (dev/testing only). Production email requires a paid/free-tier external provider (Resend, Postmark, AWS SES, SendGrid).
- **Payments (`src/lib/payments/config.js`):** `MOCK` / `RAZORPAY_TEST` / `RAZORPAY_LIVE`. Live Razorpay requires merchant KYC and per-transaction gateway fees.
- **AI (`src/lib/ai/geminiClient.js`):** `@google/genai` (`GEMINI_API_KEY`). Free tier has strict RPM/RPD caps; 1,000 concurrent users require paid API quotas.
- **Messaging (`src/lib/messaging/`):** WhatsApp Cloud API & SMS (`TWILIO`/`MSG91`/`GENERIC_HTTP`) incur per-message carrier/Meta charges in production.
- **Geocoding (`src/lib/shop/geocode.js`):** Nominatim OpenStreetMap enforces a strict 1 req/sec public fair-use limit; production scale requires Google Maps / Mapbox / self-hosted geocoding.

---

## 5. Feasibility of 1,000 Concurrent Active Users

| Metric / Requirement | 1,000 Concurrent Users Demand (**ESTIMATED**) | Spark Plan Capability (**VERIFIED**) | Feasibility |
|---|---|---|---|
| **HTTP Request Rate** | `53.3 req/s` (mean: 1 req/20s + 300s refresh) to `203.3 req/s` (busy: 1 req/5s) | `0 req/s` for dynamic SSR/APIs (no SSR compute on Spark) | **INFEASIBLE** |
| **Data Connect Ops/Day** | `100–250+ ops/s` (`8.6M–21.6M ops/day` sustained) | **8,200 ops/day** hard cap (exhausted in **< 90 seconds**) | **INFEASIBLE** |
| **Auth Daily Active Users** | `1,000` concurrent (likely `1,000–3,000+` DAUs) | `3,000 DAUs/day`, `50,000 MAUs/month` | **MARGINAL** |
| **Data Correctness (POS/Stock)** | Requires `@transaction` + OCC + distributed locks + Redis rate limits | Process-local `Map` locks; no Redis; Cloud SQL pool unknown | **INFEASIBLE WITHOUT REFACTOR** |

---

## 6. Features That Can Remain Free vs. Requiring Paid Infrastructure

### Can Remain Free (Within Limits)
- **Firebase Authentication (Email/Password & Google Sign-In):** Free up to 50,000 MAUs / 3,000 DAUs on Spark (watch the 150/day password-reset email cap).
- **Static Storefront Assets (if decoupled):** Static marketing pages / client bundles on Firebase Hosting (up to 10 GB/month transfer).
- **Local Development Emulators:** Firebase Auth (`:9099`) and Data Connect PGlite (`:9399`) emulators in `firebase.json` are 100% free for local dev/CI.

### Require Paid Infrastructure (Blaze or External Paid Tier)
1. **Cloud SQL PostgreSQL (`vanigavalagam-fdc`):** Mandatory after 90-day trial expiry (~$9.37+/month minimum, significantly more for 1,000 concurrent users).
2. **Firebase Data Connect:** Exceeding 8,200 ops/day requires Blaze ($0.90/M ops after 250k/month free).
3. **Next.js SSR & 220 API Routes Compute:** Requires Firebase App Hosting / Cloud Run (Blaze) or an external Node/Docker host.
4. **Shared Object Storage (GCS):** Required for banners & support attachments across scaled instances.
5. **Distributed Cache / Rate Limiter (Redis / Memorystore):** Required for `authContextCache`, rate limiting, and distributed locks at 1,000 concurrent users.
6. **Production Email, SMS/WhatsApp, Gemini AI, and Geocoding APIs.**

---

## 7. Recommended Zero-Cost Architecture (Where Feasible) & Reality Check

If you must minimize or defer cloud spend during **early development / internal QA (1–10 users, NOT 1,000 concurrent users)**:
1. **Local / Self-Hosted Dev & QA:** Run Next.js + Firebase Auth Emulator + Data Connect PGlite Emulator locally (`firebase emulators:start`) at **$0/month** without touching cloud quotas or the 90-day Cloud SQL trial.
2. **Zero-Cost External Alternative (Small Pilot Only, < 50 concurrent users):**
   - Keep **Firebase Auth** on Spark ($0).
   - Host Next.js on a self-managed VPS/free container tier, replace Data Connect with direct PostgreSQL (`pg` + Prisma/Drizzle) on a free-tier Postgres provider (e.g., Supabase/Neon free tier), and use Cloudflare R2 free tier (10 GB) for media.
   - *Note:* Free-tier external databases pause on inactivity, cap connections/storage, and **cannot** reliably serve 1,000 concurrent active users with strict POS/inventory data correctness.

For **1,000 concurrent active users** with performance and data correctness, **there is no viable zero-cost architecture**. A paid production stack (Blaze + sized Cloud SQL + Cloud Run/App Hosting + Memorystore Redis + GCS) is required alongside the Phase A–C code optimizations identified in [VANIGA_VALAGAM_SYSTEM_CAPACITY_ASSESSMENT_PHASE_2.md](file:///d:/vaniga%20valagam/VANIGA_VALAGAM_SYSTEM_CAPACITY_ASSESSMENT_PHASE_2.md).

---

## 8. Exact Blockers & Recommended Next Actions

### Immediate Blockers
1. **8,200/day Data Connect cap on Spark** blocks any realistic multi-user testing or production traffic.
2. **90-day Cloud SQL trial expiry** will archive `vanigavalagam-fdc` and break the database if Blaze is not enabled before expiry.
3. **No SSR/API hosting on Spark** (`firebaseapphosting.googleapis.com` disabled).
4. **Local `dataconnect.yaml` (`COMPATIBLE`) vs Live (`STRICT`)** mismatch must be reconciled before any schema push.

### Recommended Next Actions (No Changes Executed)
1. **Decide on Hosting & Billing Strategy:** Either upgrade `vaiga-valagam` to **Blaze** with strict GCP **Budget Alerts & Caps** (and provision a separate staging project), OR plan a migration off Data Connect to direct PostgreSQL if avoiding Blaze permanently.
2. **Verify Cloud SQL Trial Start Date:** Check the Firebase/GCP Console Billing & Cloud SQL page for `vanigavalagam-fdc` to confirm the exact 90-day trial expiration date.
3. **Keep QA on Emulators Until Staging Is Funded:** Do not run functional QA or load tests against `vaiga-valagam` on Spark.
4. **Execute Phase A–C Optimizations:** Before targeting 1,000 concurrent users, fix unbounded queries (`Q_ALL_REPORT_DATA`, `Q_PLATFORM_ALL`), add `@transaction` + OCC to POS/Purchases/B2B, and replace local `.storage/` and `Map` rate limits.
