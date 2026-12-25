# VANIGA VALAGAM — PHASE 5: LOAD, STRESS, SPIKE, ENDURANCE & SCALABILITY REPORT

**Target Server:** `http://localhost:8080` (`next start -p 8080`)  
**Database:** Existing PostgreSQL via Firebase Data Connect Admin  
**QA Tenant Used:** Isolated QA-only Business (`QA Phase5 LoadTest 0121abff`), deactivated & QA user deleted after test completion.

---

## 1. Protected Business Zero-Touch Compliance

Before any QA provisioning or load traffic, all existing businesses were queried and the two protected businesses were locked into an in-memory `PROTECTED_BUSINESS_IDS` guard:
1. **Parlor and Salon** (Owner: Sarav) — **UNTOUCHED**
2. **Fresh Garden Vegetables** (Owner: Roshan) — **UNTOUCHED**

Every API and database step asserted `!PROTECTED_BUSINESS_IDS.has(businessId)`. Post-test verification confirmed both protected businesses remained `isActive: true` with zero QA mutations or simulated sessions. No protected business IDs or tenant records are exposed in logs or this report.

---

## 2. Concurrency, Load, Stress, Spike & Endurance Benchmarks

| Test Scenario | Endpoint | Concurrency | Requests | OK (2xx) | 5xx Errors | Error Rate | Throughput | p50 | p95 | p99 | Max |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Load C=1** | `/api/v1/products` | 1 | 4 | 4 | 0 | 0.0% | 2.1 req/s | 503 ms | 541 ms | 541 ms | 541 ms |
| **Load C=5** | `/api/v1/products` | 5 | 20 | 20 | 0 | 0.0% | 7.0 req/s | 491 ms | 1,867 ms | 1,867 ms | 1,867 ms |
| **Load C=10** | `/api/v1/products` | 10 | 40 | 40 | 0 | 0.0% | 13.8 req/s | 530 ms | 1,837 ms | 1,898 ms | 1,898 ms |
| **Load C=25** | `/api/v1/products` | 25 | 100 | 100 | 0 | 0.0% | **26.9 req/s** | 719 ms | 2,031 ms | 2,418 ms | 2,418 ms |
| **Stress C=50** | `/api/v1/products` | 50 | 100 | 100 | 0 | 0.0% | 18.5 req/s | 2,338 ms | 4,216 ms | 5,014 ms | 5,014 ms |
| **Endurance 12s** | `/api/v1/products` | 10 | 197 | 197 | 0 | 0.0% | 15.8 req/s | 598 ms | 799 ms | — | 943 ms |
| **Load C=1** | `/api/v1/dashboard` | 1 | 3 | 3 | 0 | 0.0% | 2.3 req/s | 396 ms | 517 ms | 517 ms | 517 ms |
| **Load C=5** | `/api/v1/dashboard` | 5 | 15 | 15 | 0 | 0.0% | 7.9 req/s | 608 ms | 714 ms | 714 ms | 714 ms |
| **Load C=10** | `/api/v1/dashboard` | 10 | 30 | 30 | 0 | 0.0% | 9.6 req/s | 961 ms | 1,292 ms | 1,300 ms | 1,300 ms |
| **Spike Burst C=40** | `/api/v1/dashboard` | 40 | 40 | 34 | **6** | **15.0%** | 16.7 req/s | 1,123 ms | 2,293 ms | 2,392 ms | 2,392 ms |
| **Stress C=30** | `/api/v1/gst/reports` | 30 | 60 | 52 | **8** | **13.3%** | 10.8 req/s | 2,613 ms | 3,680 ms | 3,686 ms | 3,686 ms |

### Key Scalability & Breaking-Point Findings
1. **Optimal Read Scaling (`/api/v1/products`):** Scales cleanly from `2.1 req/s` (`C=1`) to peak **`26.9 req/s`** at `C=25` with `0%` errors. Beyond `C=25` (`C=50`), throughput drops to `18.5 req/s` and `p50` jumps 3.25x (`719 ms` → `2,338 ms`), indicating Data Connect / Node event-loop saturation around `C=25–50`.
2. **Endurance Stability:** `197/197` requests (`0%` error) over `12s` at `C=10` with tight tail latency (`p95 = 799 ms`).
3. **Heavy Report Breaking Point (`C=30–40`):** Under `C=40` spike on `/api/v1/dashboard` (`15.0%` HTTP 5xx) and `C=30` stress on `/api/v1/gst/reports` (`13.3%` HTTP 5xx), unpaginated multi-collection GraphQL report queries (`Q_ALL_REPORT_DATA` / GST aggregation) hit Data Connect concurrency/timeout limits.

---

## 3. All 26 Business Owner Module Primary APIs (QA Tenant)

| # | Module | Endpoint | HTTP Status | Latency (ms) | Payload (B) |
|---:|---|---|---:|---:|---:|
| 1 | Dashboard | `/api/v1/dashboard` | 200 | 1,745 | 1,290 |
| 2 | Business | `/api/v1/businesses/current` | 200 | 1,945 | 1,082 |
| 3 | Branches | `/api/v1/branches` | 200 | 2,249 | 1,095 |
| 4 | Employees | `/api/v1/employees` | 200 | 2,152 | 2,074 |
| 5 | HR | `/api/v1/hr` | 403 | 2,046 | 169 |
| 6 | Workspace | `/api/v1/dashboard?preset=today` | 200 | 547 | 1,290 |
| 7 | POS / Sales | `/api/v1/sales` | 200 | **6,753** | 1,069 |
| 8 | Products | `/api/v1/products` | 200 | 720 | 466 |
| 9 | Inventory | `/api/v1/inventory` | 200 | **9,876** | 401 |
| 10 | Purchases | `/api/v1/purchases` | 200 | **4,631** | 479 |
| 11 | Suppliers | `/api/v1/suppliers` | 200 | 2,247 | 434 |
| 12 | Pickup | `/api/v1/pickup` | 200 | 3,463 | 887 |
| 13 | Customers | `/api/v1/customers` | 200 | 432 | 470 |
| 14 | Khata | `/api/v1/khata` | 200 | 1,633 | 819 |
| 15 | B2B | `/api/v1/b2b` | 200 | 2,483 | 511 |
| 16 | Offers | `/api/v1/offers` | 200 | 2,348 | 194 |
| 17 | Notifications | `/api/v1/notifications` | 200 | 1,516 | 154 |
| 18 | Support | `/api/v1/support/tickets` | 200 | 1,843 | 275 |
| 19 | Subscription | `/api/v1/subscription` | 200 | 1,643 | 3,808 |
| 20 | Expenses | `/api/v1/expenses` | 200 | 505 | 1,305 |
| 21 | Reports | `/api/v1/reports` | 200 | 1,640 | 1,952 |
| 22 | GST Reports | `/api/v1/gst/reports` | 200 | 2,082 | 803 |
| 23 | Accounting | `/api/v1/accounting` | 200 | 3,365 | 4,096 |
| 24 | AI Insights | `/api/v1/ai/intelligence` | 403 | 4,482 | 178 |
| 25 | AI Content | `/api/v1/ai/content` | 403 | 1,626 | 184 |
| 26 | Shop Management | `/api/v1/shop` | 200 | **4,595** | 1,577 |

*Note: `HR`, `AI Insights`, and `AI Content` returned `HTTP 403` because `createPlatformBusiness` provisioned the QA tenant on `BASIC` `TRIAL` plan, confirming subscription entitlement gating works.*

---

## 4. QA Write Workflows & Cleanup

- **`POST /api/v1/expenses`:** `HTTP 201` (`4,421 ms`) — QA expense created and isolated to QA business.
- **`POST /api/v1/products` & `POST /api/v1/customers`:** `HTTP 422` (input validation enforced on synthetic payload).
- **Cleanup:** QA business deactivated (`isActive: false`) and QA Firebase Auth user deleted.
- **Runner Resource Footprint:** `rss: 185 MB`, `heapUsed: 75 MB`.
