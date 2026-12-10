# Vaniga Valagam – Deployment Guide

**Project:** Vaniga Valagam – Multi-Tenant SaaS CRM & Retail Management System  
**Approved Technology Stack:** Next.js (Frontend & Backend), Tailwind CSS, Firebase Data Connect, PostgreSQL  
**Related Documentation:** [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md), [ARCHITECTURE.md](file:///d:/vaniga%20valagam/docs/ARCHITECTURE.md), [API-SPECIFICATION.md](file:///d:/vaniga%20valagam/docs/API-SPECIFICATION.md), [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md)

---

## 1. Mandatory Deployment Governance

This document defines deployment procedures **only**. In strict compliance with [RULES.md](file:///d:/vaniga%20valagam/docs/RULES.md):

1. **Never automatically push code** to GitHub or any remote repository. Pushing requires explicit user approval.
2. **Never automatically deploy code** to any environment (Development, Staging, or Production). Deployment requires explicit user approval.
3. **Never break, ignore, or bypass** these rules under any circumstances.

---

## 2. Deployment Architecture

Each environment (`development`, `staging`, `production`) runs an isolated stack consisting of the **Next.js** full-stack application, **Firebase Data Connect** service/connector, and a dedicated **PostgreSQL** database instance.

```mermaid
flowchart TD
    Client["User Browser / POS Terminal"] -->|HTTPS / TLS| Edge["Edge / Reverse Proxy"]
    Edge --> NextApp["Next.js Application (Frontend + /api/v1 Backend)"]
    NextApp -->|Server Credentials| FDC["Firebase Data Connect Service"]
    FDC -->|SSL / Parameterized SQL| PG[("PostgreSQL Database Instance")]
```

### Isolation Principles
- **Environment Separation:** Development, Staging, and Production must never share Firebase projects, Data Connect services, PostgreSQL databases, or authentication secrets.
- **Private Database Access:** PostgreSQL is never exposed directly to public internet clients; all application access flows through Next.js Backend Route Handlers and Firebase Data Connect.

---

## 3. Application Environment Requirements

| Component | Requirement | Notes |
| :--- | :--- | :--- |
| **Runtime** | Node.js LTS | Consistent major version across local, CI, staging, and production |
| **Framework** | Next.js (App Router) | Serves both Tailwind CSS UI and `/api/v1/*` Route Handlers |
| **Data Connectivity** | Firebase Data Connect | Typed queries, mutations, and `@transaction` operations |
| **Database** | PostgreSQL | Managed PostgreSQL instance with SSL enabled |
| **Transport** | HTTPS (TLS 1.2+) | Mandatory for all client and inter-service traffic |

---

## 4. Next.js Deployment Configuration

- **Unified Build:** Next.js builds both the Server/Client UI bundle (styled with Tailwind CSS) and the `/api/v1/*` backend Route Handlers as a single deployable artifact.
- **Runtime Mode:** Server-side rendering and API Route Handlers require a Node.js server runtime (not static-only export) to verify auth tokens, resolve `tenantId`, and invoke Firebase Data Connect securely.
- **Security Headers:** Configure HTTP security headers (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) at the Next.js or edge layer.
- **Health Probe:** Configure platform health checks against `GET /api/v1/health`, which verifies Next.js responsiveness and Firebase Data Connect / PostgreSQL connectivity.

---

## 5. Firebase Project Configuration

Maintain separate Firebase projects per environment (e.g., `vaniga-valagam-dev`, `vaniga-valagam-staging`, `vaniga-valagam-prod`):

- **Authentication:** Enable required sign-in providers and configure authorized domains per environment.
- **Service Accounts:** Provision least-privilege server credentials for the Next.js backend to invoke Firebase Data Connect and verify ID tokens.
- **Credential Hygiene:** Store service account credentials in secret management or environment variables; never commit private keys to version control.

---

## 6. Firebase Data Connect Configuration

- **Connector & Schema Binding:** Bind each environment's Data Connect service to its corresponding PostgreSQL instance and database name.
- **Operation Deployment:** Deploy Data Connect schema definitions and named queries/mutations **only after** explicit approval and before releasing dependent Next.js backend changes.
- **SDK Synchronization:** Ensure the Next.js application is built against the exact Data Connect generated SDK version matching the deployed connector operations.

---

## 7. PostgreSQL Database Configuration

- **Dedicated Instances:** Use separate PostgreSQL instances (or strictly isolated clusters) for Staging and Production.
- **SSL/TLS Enforcement:** Require SSL connections (`sslmode=require` or managed Data Connect TLS) for all database connections.
- **Connection Pooling:** Size connection pools according to Next.js server concurrency and PostgreSQL `max_connections` limits.
- **Time Zone:** Configure database session timezone to `UTC` to match ISO 8601 UTC timestamps across all tables.

---

## 8. Environment Variables

All environment-specific configuration is injected at runtime/build time via environment variables. Never commit `.env` files containing secrets.

| Variable | Scope | Required | Sensitivity | Description |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | Server | Yes | Public | `development`, `staging`, or `production` |
| `NEXT_PUBLIC_APP_URL` | Client & Server | Yes | Public | Canonical HTTPS base URL of the Next.js app |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Client & Server | Yes | Public | Target Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Client & Server | Yes | Public | Firebase web API key for client auth |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Client & Server | Yes | Public | Firebase auth domain |
| `FIREBASE_CLIENT_EMAIL` | Server Only | Yes | Secret | Service account email for server token/Data Connect auth |
| `FIREBASE_PRIVATE_KEY` | Server Only | Yes | Secret | Service account private key |
| `FIREBASE_DATACONNECT_SERVICE_ID` | Server Only | Yes | Internal | Firebase Data Connect service identifier |
| `FIREBASE_DATACONNECT_LOCATION` | Server Only | Yes | Internal | Region of the Data Connect service |
| `DATABASE_URL` | Migration / Data Connect | Conditional | Secret | PostgreSQL connection string for Data Connect / migrations |
| `CORS_ALLOWED_ORIGINS` | Server Only | Yes | Internal | Comma-separated allow-listed frontend origins |
| `LOG_LEVEL` | Server Only | No | Public | `debug`, `info`, `warn`, or `error` |

---

## 9. Environment Profiles

### 9.1 Development Environment
- **Purpose:** Local feature development, schema prototyping, and unit/integration testing.
- **Database:** Local PostgreSQL instance or isolated development database with synthetic seed data only (never production customer data).
- **Logging:** Verbose (`debug` / `info`) logging enabled locally; error details visible for debugging.

### 9.2 Staging Environment
- **Purpose:** Pre-production validation, end-to-end QA, migration dry-runs, and performance checks.
- **Parity:** Mirrors Production topology (Next.js server runtime, Firebase Data Connect, managed PostgreSQL, HTTPS).
- **Access:** Restricted to internal team and authorized QA testers; uses anonymized or synthetic test tenants.
- **Approval Gate:** Staging deployment requires explicit user approval.

### 9.3 Production Environment
- **Purpose:** Live multi-tenant SaaS CRM & Retail operations.
- **Hardening:** Strict CORS, rate limiting, sanitized error responses (no stack traces or SQL details), automated backups, and audit logging enabled.
- **Change Control:** Production releases require explicit user approval, verified Staging sign-off, and a pre-release database backup.

---

## 10. Database Migration Procedure

1. **Pre-Migration Backup:** Take a verified snapshot of the target PostgreSQL database before any schema change.
2. **Schema Review:** Review all changes against [DATABASE-SCHEMA.md](file:///d:/vaniga%20valagam/docs/DATABASE-SCHEMA.md) to confirm `business_id` / `branch_id` constraints, indexes, and non-destructive backward compatibility.
3. **Dry Run in Staging:** Apply the Firebase Data Connect schema update to Staging first and verify all queries, mutations, and `@transaction` operations.
4. **Approval Gate:** Obtain explicit user approval before applying migrations to Staging or Production.
5. **Apply & Verify:** Deploy Data Connect schema/operations, confirm zero migration errors, and validate table constraints and `GET /api/v1/health`.

---

## 11. Build and Release Process

1. **Pre-Build Quality Gates (Local):**
   - Run linter and type checks.
   - Run unit and integration test suites.
   - Confirm no unapproved technologies or secrets are present.
2. **Production Build Verification:**
   - Execute the Next.js production build locally to confirm zero compilation or bundling errors.
3. **Explicit Approval Checkpoint:**
   - Present build/test results and target environment to the user.
   - **Stop and wait** for explicit approval before any `git push` or deployment action.
4. **Controlled Release (Upon Approval Only):**
   - Deploy Firebase Data Connect schema/operations (if updated).
   - Deploy the Next.js application artifact.
   - Execute post-deployment verification.

---

## 12. Deployment Verification

After an approved deployment, verify the following before marking the release healthy:

- **Health Check:** `GET /api/v1/health` returns `200 OK` with healthy Firebase Data Connect and PostgreSQL status.
- **Authentication & RBAC:** Confirm valid login succeeds and unauthenticated `/api/v1/*` requests return `401 Unauthorized`.
- **Multi-Tenant Smoke Test:** Verify tenant-scoped read/write operations succeed for a test tenant and cross-tenant access is rejected (`403` / `404`).
- **UI & Assets:** Confirm Next.js pages render with Tailwind CSS styles intact and zero console/network errors.
- **Monitoring:** Check server logs for unexpected `500` or `503` responses during the initial observation window.

---

## 13. Backup and Recovery

- **Automated Daily Snapshots:** Enable automated daily PostgreSQL backups in Staging and Production.
- **Point-in-Time Recovery (PITR):** Enable write-ahead log (WAL) archiving in Production to support point-in-time recovery.
- **Retention Policy:** Retain daily backups for at least 30 days (or per compliance requirements) and store snapshots in a separate region/storage tier.
- **Recovery Drills:** Periodically test restoring a Production snapshot into an isolated recovery environment to verify backup integrity and Recovery Time Objective (RTO).

---

## 14. Rollback Procedure

If a release introduces critical defects or availability issues:

1. **Approval & Triage:** Confirm the failure scope (Next.js application vs. Data Connect / PostgreSQL schema) and obtain approval to roll back.
2. **Application Rollback:** Re-point traffic / redeploy the previous known-good Next.js release artifact.
3. **Data Connect Rollback:** If Data Connect operations changed incompatibly, redeploy the prior Data Connect connector version matching the rolled-back Next.js build.
4. **Database Recovery (Only if Data Corruption Occurred):** Restore PostgreSQL from the pre-migration snapshot or PITR timestamp rather than running untested destructive down-migrations.
5. **Post-Rollback Verification:** Re-run `GET /api/v1/health` and core smoke tests to confirm service stability.
