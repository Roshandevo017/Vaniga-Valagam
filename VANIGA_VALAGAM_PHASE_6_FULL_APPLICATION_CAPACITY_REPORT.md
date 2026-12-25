# Vaniga Valagam | Phase 6 concurrent-user capacity

25 December 2026 · Local production build · Existing Firebase project

## Executive summary

**25 concurrent authenticated owner sessions** was the highest level reached and sustained for five minutes. It passed twice, including once with the customer storefront enabled. The storefront-enabled hold served 417 requests at 1.39 requests/s with p95 of 2.75 s, ten HR entitlement denials, zero other errors and zero timeouts. All 25 VUs completed a QA write. Across that ramp and hold, 122 of 145 journeys completed, ten ended at HR and 13 were still in progress at cutoff.

**The 50-VU ramp stopped after three HTTP 401 login failures.** Only 24 VUs started and 21 authenticated. The maximum configured stage attempted was 50. No more than 25 VUs were ever active together. The true application ceiling and capacity for 25 distinct business owners remain unknown. This test shared a QA identity and a small tenant within each run, and database resource utilization could not be verified.

| Target | Owner logins passed / attempted | Peak sessions | Peak HTTP in flight | Hold | Outcome |
|---|---:|---:|---:|---:|---|
| 25 BASIC | 25 / 25 | 25 | 11 | 300.12 s | Passed with shop and HR gated |
| 25 storefront-enabled | 25 / 25 | 25 | 9 | 300.23 s | Passed with HR gated |
| 50 | 21 / 24 | 21 | 8 | 0 s | Authentication stop during ramp |
| 100 | — | — | — | — | Skipped after stop |
| 250 | — | — | — | — | Skipped after stop |
| 500 | — | — | — | — | Skipped after stop |
| 1,000 | — | — | — | — | Skipped after stop |

## Failure analysis

The 50-VU ramp stopped 28.09 s after launch. Attempts 22–24 each returned **401 UNAUTHORIZED** in 299, 313 and 306 ms. This was 12.5% of owner login attempts. The first 15 s window also recorded p95 of 6.151 s. The next partial window was 3.830 s, so the sustained latency rule did not trigger. One in-flight QA write finished during shutdown. No stage recorded a 5xx or timeout.

The confirmed constraint was admission through [owner login](./src/app/api/v1/auth/login/route.js). The handler returns 429 for its local rate limiter, but can return the same 401 code for upstream password sign-in failure, token verification failure or a missing Firebase user. The identical identity had already worked for 25 owners and 13 customer logins in this run. Repeated use of one identity is a plausible confounder. The logs do not establish provider throttling or a distinct-user ceiling. The runner did not capture the upstream reason. Server process CPU and memory stayed within guardrails and no SDK errors were recorded in this ramp.

The [quota check](./scripts/phase6-plans.mjs) returned 8,200 daily free data requests plus connection minutes and 6,000 regional requests plus connection minutes per minute. The [billing and telemetry check](./scripts/phase6-telemetry.mjs) showed billing disabled. The second run capped server SDK calls at 4,800 and checked the next stage's linear projection with 15% margin. This was a precaution because remaining shared usage was unavailable. The server counted 1,227 calls at 25 and 161 at the partial 50 stage, excluding runner setup and cleanup. Authentication stopped the test before the quota guard. SDK figures are observations of the client library, not billing totals.

## Comparison with Phase 5

Phase 5 sent 25 concurrent product requests and measured 26.9 requests/s and 2.031 s p95. Its dashboard spike at 40 requests in flight had 15% 5xx, and GST stress at 30 had 13.3% 5xx. The second Phase 6 baseline peaked at nine simultaneous HTTP requests **across all routes**. Its overall product, dashboard and GST p95 values were 2.658, 2.159 and 2.025 s respectively. There was no comparable concentrated spike. These results cannot establish that the earlier breaking points have changed.

## Recommendations

1. Record sanitized provider failure categories and separate password exchange, token verification and profile resolution timings. Preserve existing rate limits and avoid logging credentials or tokens.
2. Before another ramp, provision distinct QA owners across several isolated businesses with representative order histories and explicit HR and storefront entitlements. Keep customer identities separate. Measure login bursts and returning sessions independently.
3. Obtain read-only Cloud SQL and quota telemetry, reserve test capacity, then repeat 25 and 50 before higher stages. Trace the storefront and account paths first. Their baseline p95 values were 4.297 and 4.077 s, based on only 14 and 12 samples. Confirm where time is spent before changing queries or infrastructure.

## Scope and measurement

The target was the existing Next.js 15.5.29 production build on 127.0.0.1 port 8080, Node 26.14.0, backed by the configured Firebase Auth and remote PostgreSQL through Firebase Data Connect. The load generator and server shared the Windows host. No deployment, optimization, production code edit or schema change was made. The [Phase 5 report](./VANIGA_VALAGAM_PHASE_5_LOAD_SCALABILITY_REPORT.md) was available. Its runner was not found in the workspace. The existing emulator-only Super Admin QA script was inspected. Phase 6 used the configured Firebase Admin credential for setup and verification and real application password logins for the workload.

Each run used one fresh QA business, one branch, one owner Firebase identity with a linked customer record, one sample product, zero stock, and no historical transactions. The shop was temporarily configured as enabled and published at a random QA slug. Each VU obtained a distinct owner cookie through the login endpoint. Store visitors obtained independent customer cookies. Counts represent concurrent owner sessions, including think time, with customer sessions nested within those VUs. They do not represent distinct accounts, simultaneous HTTP requests, or distinct tenants. The shared identity benefits from the 30-second auth-context cache in src/lib/auth/store.js. Capacity on populated businesses, separate identities and browsers remains unmeasured.

The [driver](./scripts/phase6.mjs) exercised API journeys with one outstanding request per VU. The initial run used the Phase 5 BASIC trial code, a login every 2 s, 4–12 s between actions and 8–17 s between journeys. The shop returned SHOP_ERROR 403. In src/lib/shop/public-service.js that response follows a failed entitlement check. The active plan list did not include BASIC. HR explicitly reported plan denial. Denials ended the relevant journey. I stopped the first server after recovery to change the fixture. The first log's server exit was intentional, with zero sessions and requests outstanding.

The second run used an active storefront-enabled GOLD_5150 plan code on a temporary trial, one login every 1.2 s, 11–21 s between actions and 15–25 s between journeys to control shared quota consumption. It scheduled a category creation by the third journey, then skipped repeat writes. Different pacing and access make the two runs unsuitable for a direct throughput comparison. The retained driver implements the second protocol.

- POS used sales bootstrap, QA customer selection and QA item lookup for bill preparation. No invoice, payment, order, notification or approval was submitted. The write was a uniquely named expense category. The **selection**, **bill** and **write** rows describe these actions.
- **store**, **browse**, **account** and **b2b** refer to the QA storefront, product list, authenticated customer profile and signed-in wholesale catalog. Khata used the QA customer's CSV statement. The owner B2B overview and general Khata listing were avoided because their services can read platform-wide records before filtering.
- A completed journey required all attempted steps to pass. Plan denials and unfinished journeys count against the gross completion rate. Valid requests passed the driver's response checks. The hold includes responses completed before the cutoff after all owner logins. Overall rates include ramp and drain. Percentiles use nearest ranks including errors. The peak request count uses the number outstanding at response completion.
- The [server probe](./scripts/phase6-server.cjs) sampled process CPU, RSS, available host memory and Node timer delay every 2 s. Recovery required three checks after drain with process CPU below 30% of one core, free RAM above 600 MiB and delay below 50 ms. Sampling resolution limits precision. Remote database recovery is unknown.
- Cloud Monitoring denied access (HTTP 403). **Database CPU, active connections, saturation and SQL execution time are unavailable.** SDK times include network, service and database work. Process CPU is not host-wide utilization. No database bottleneck can be inferred from the SDK measurements alone.

## Safety and verification

The driver required exactly one BUSINESS_OWNER match for each of Parlor and Salon with Sarav and Fresh Garden Vegetables with Roshan, and two distinct protected IDs. Both checks passed before each run using only the required directory metadata. No protected session or business endpoint was targeted. Each VU checked the generated QA ID, verified the returned owner role, user, business and unique cookie, and checked the bound ID before writes. The driver scanned responses for protected IDs. No match triggered. This evidence is limited to the runner and selected code paths. Independent database access logs were unavailable.

Two consecutive nonempty 15 s windows above 2% HTTP 5xx or above 5,000 ms p95 triggered a halt. The authentication cutoff was three failures at these stage sizes. Other triggers were inability to reach target, tenant or identity mismatch, visible connection exhaustion or quota errors, process CPU above 95% of one core for five samples, RSS above 3,000 MiB, host free RAM below 512 MiB or failed recovery. Request timeout was 15 s. No failed request was retried by the driver.

Cleanup selected only generated seed IDs and category IDs whose names matched the in-memory run list under the verified QA slug. It checked Firebase user absence and queried all ten seed IDs after deletion. No existing business records were deleted. The local test servers were stopped. The raw logs contain generated QA identifiers and timings, with no passwords, cookies, protected IDs or response bodies.


## Initial BASIC run

Evidence in [phase6-evidence/qa-p6-dcdd0d82-2282-46bd-96c4-3b2a9de8f1e8.jsonl](./phase6-evidence/qa-p6-dcdd0d82-2282-46bd-96c4-3b2a9de8f1e8.jsonl). The log uses QA identifiers only.

### 25 configured VUs

Started 2026-12-25T11:40:57.718Z. 25 authenticated owner sessions, 25 peak active owner sessions, 11 peak simultaneous HTTP requests. Target hold 300.12 s. Time to drain 0.25 s. Local recovery 6.267 s from load reduction.

**Ramp through drain** covered 806 requests at 2.29 req/s. HTTP 2xx 93.55%, 4xx 52 (including 52 entitlement denials), 5xx 0, timeouts 0%, transport failures 0. p50 / p95 / p99 in ms were 479 / 2498 / 3381.

**Hold** covered 712 requests at 2.37 req/s. HTTP 2xx 93.12%, 4xx 49 (including 49 entitlement denials), 5xx 0, timeouts 0%, transport failures 0. p50 / p95 / p99 in ms were 364 / 2040 / 2771.

Journeys completed 212/276 (76.81%). 52 gated, 0 failed and 12 unfinished at cutoff. Successful QA writes by 25 virtual users.

Next.js peaked at 33.59% of one CPU core and 323.21 MiB RSS. Minimum host free RAM was 879.62 MiB. Worst sampled p99 event-loop delay above timer resolution was 296.18 ms. SDK timings unavailable.

| Module or action | Requests | Valid | Plan 403 | Other 4xx | 5xx | Timeout | p50 / p95 / p99 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| accounting | 27 | 27 | 0 | 0 | 0 | 0 | 1565 / 2549 / 3045 |
| auth/login | 25 | 25 | 0 | 0 | 0 | 0 | 3204 / 4621 / 5200 |
| bill | 27 | 27 | 0 | 0 | 0 | 0 | 329 / 2218 / 2843 |
| branches | 27 | 27 | 0 | 0 | 0 | 0 | 628 / 2485 / 3268 |
| customers | 54 | 54 | 0 | 0 | 0 | 0 | 636 / 2704 / 3387 |
| dashboard | 27 | 27 | 0 | 0 | 0 | 0 | 329 / 406 / 3301 |
| employees | 27 | 27 | 0 | 0 | 0 | 0 | 612 / 2895 / 3320 |
| expenses | 81 | 81 | 0 | 0 | 0 | 0 | 325 / 1794 / 2771 |
| gst/reports | 27 | 27 | 0 | 0 | 0 | 0 | 331 / 2017 / 2018 |
| hr | 26 | 0 | 26 | 0 | 0 | 0 | 602 / 2464 / 2498 |
| inventory | 52 | 52 | 0 | 0 | 0 | 0 | 326 / 2038 / 2253 |
| khata | 27 | 27 | 0 | 0 | 0 | 0 | 679 / 2204 / 2497 |
| notifications | 27 | 27 | 0 | 0 | 0 | 0 | 311 / 2017 / 2209 |
| offers | 27 | 27 | 0 | 0 | 0 | 0 | 312 / 1627 / 2353 |
| products | 52 | 52 | 0 | 0 | 0 | 0 | 320 / 1939 / 1997 |
| purchases | 28 | 28 | 0 | 0 | 0 | 0 | 319 / 2070 / 2625 |
| reports | 28 | 28 | 0 | 0 | 0 | 0 | 320 / 2238 / 2721 |
| sales | 55 | 55 | 0 | 0 | 0 | 0 | 341 / 2092 / 2216 |
| selection | 28 | 28 | 0 | 0 | 0 | 0 | 645 / 2202 / 2426 |
| shop | 55 | 55 | 0 | 0 | 0 | 0 | 341 / 2133 / 2938 |
| store | 26 | 0 | 26 | 0 | 0 | 0 | 601 / 720 / 787 |
| suppliers | 28 | 28 | 0 | 0 | 0 | 0 | 327 / 1702 / 1960 |
| write | 25 | 25 | 0 | 0 | 0 | 0 | 913 / 2705 / 3287 |

| Journey | Started | Completed | Gated | Failed | Interrupted |
|---|---:|---:|---:|---:|---:|
| Dashboard → products → inventory | 27 | 26 | 0 | 0 | 1 |
| POS → customer → item lookup | 29 | 27 | 0 | 0 | 2 |
| Purchases → suppliers → inventory | 28 | 26 | 0 | 0 | 2 |
| Reports → GST → accounting | 28 | 27 | 0 | 0 | 1 |
| Shop → storefront → browse → customer session → account → B2B | 29 | 0 | 26 | 0 | 3 |
| Branches → employees → HR | 27 | 0 | 26 | 0 | 1 |
| Customers → Khata statement → expenses | 28 | 27 | 0 | 0 | 1 |
| Notifications → offers → shop | 27 | 26 | 0 | 0 | 1 |
| Expenses → category creation → expenses | 27 | 27 | 0 | 0 | 0 |
| Products → sales → customers | 26 | 26 | 0 | 0 | 0 |

15-second windows (requests / 5xx % / p95 ms, final window may be partial)

12/0/5200 · 26/0/3238 · 38/0/3393 · 38/0/3287 · 38/0/1772 · 33/0/2285 · 30/0/1578 · 40/0/2353 · 35/0/1580 · 39/0/2485 · 33/0/1603 · 37/0/1848 · 39/0/1838 · 34/0/1595 · 36/0/2843 · 35/0/1602 · 37/0/3268 · 38/0/1781 · 31/0/2083 · 43/0/1936 · 27/0/2068 · 34/0/1849 · 37/0/2204 · 16/0/1651

Cleanup checks for this run recorded 25 expense categories removed. Firebase identity absence verified. All seeded database IDs absent verified.

## Storefront-enabled run

Evidence in [phase6-evidence/qa-p6-8509be14-5bc5-49b3-8b50-297ced057970.jsonl](./phase6-evidence/qa-p6-8509be14-5bc5-49b3-8b50-297ced057970.jsonl). The log uses QA identifiers only.

### 25 configured VUs

Started 2026-12-25T11:53:05.479Z. 25 authenticated owner sessions, 25 peak active owner sessions, 9 peak simultaneous HTTP requests. Target hold 300.23 s. Time to drain 0.82 s. Local recovery 6.849 s from load reduction.

**Ramp through drain** covered 477 requests at 1.43 req/s. HTTP 2xx 97.9%, 4xx 10 (including 10 entitlement denials), 5xx 0, timeouts 0%, transport failures 0. p50 / p95 / p99 in ms were 682 / 3207 / 3981.

**Hold** covered 417 requests at 1.39 req/s. HTTP 2xx 97.6%, 4xx 10 (including 10 entitlement denials), 5xx 0, timeouts 0%, transport failures 0. p50 / p95 / p99 in ms were 620 / 2750 / 3560.

Journeys completed 122/145 (84.14%). 10 gated, 0 failed and 13 unfinished at cutoff. Successful QA writes by 25 virtual users.

Next.js peaked at 32.79% of one CPU core and 330.93 MiB RSS. Minimum host free RAM was 1131.46 MiB. Worst sampled p99 event-loop delay above timer resolution was 52.52 ms. Data Connect SDK duration p50 / p95 / p99 was 312 / 1592 / 1801 ms over 1227 timed calls.

| Module or action | Requests | Valid | Plan 403 | Other 4xx | 5xx | Timeout | p50 / p95 / p99 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| account | 12 | 12 | 0 | 0 | 0 | 0 | 2478 / 4077 / 4077 |
| accounting | 13 | 13 | 0 | 0 | 0 | 0 | 1648 / 3029 / 3029 |
| auth/login | 25 | 25 | 0 | 0 | 0 | 0 | 2995 / 4172 / 5359 |
| b2b | 12 | 12 | 0 | 0 | 0 | 0 | 1368 / 3981 / 3981 |
| bill | 12 | 12 | 0 | 0 | 0 | 0 | 349 / 2003 / 2003 |
| branches | 11 | 11 | 0 | 0 | 0 | 0 | 679 / 3530 / 3530 |
| browse | 13 | 13 | 0 | 0 | 0 | 0 | 1009 / 2434 / 2434 |
| customer-auth/login | 13 | 13 | 0 | 0 | 0 | 0 | 1315 / 3123 / 3123 |
| customers | 21 | 21 | 0 | 0 | 0 | 0 | 787 / 2423 / 2750 |
| dashboard | 13 | 13 | 0 | 0 | 0 | 0 | 343 / 2159 / 2159 |
| employees | 11 | 11 | 0 | 0 | 0 | 0 | 664 / 2820 / 2820 |
| expenses | 70 | 70 | 0 | 0 | 0 | 0 | 350 / 2148 / 2827 |
| gst/reports | 13 | 13 | 0 | 0 | 0 | 0 | 351 / 2025 / 2025 |
| hr | 10 | 0 | 10 | 0 | 0 | 0 | 689 / 1489 / 1489 |
| inventory | 24 | 24 | 0 | 0 | 0 | 0 | 343 / 2042 / 2193 |
| khata | 11 | 11 | 0 | 0 | 0 | 0 | 637 / 3409 / 3409 |
| notifications | 13 | 13 | 0 | 0 | 0 | 0 | 365 / 3560 / 3560 |
| offers | 13 | 13 | 0 | 0 | 0 | 0 | 347 / 3473 / 3473 |
| products | 26 | 26 | 0 | 0 | 0 | 0 | 353 / 2658 / 3417 |
| purchases | 13 | 13 | 0 | 0 | 0 | 0 | 312 / 3306 / 3306 |
| reports | 13 | 13 | 0 | 0 | 0 | 0 | 328 / 2173 / 2173 |
| sales | 26 | 26 | 0 | 0 | 0 | 0 | 426 / 3357 / 3729 |
| selection | 13 | 13 | 0 | 0 | 0 | 0 | 661 / 2828 / 2828 |
| shop | 25 | 25 | 0 | 0 | 0 | 0 | 377 / 2177 / 3170 |
| store | 14 | 14 | 0 | 0 | 0 | 0 | 1033 / 4297 / 4297 |
| suppliers | 12 | 12 | 0 | 0 | 0 | 0 | 295 / 2248 / 2248 |
| write | 25 | 25 | 0 | 0 | 0 | 0 | 920 / 2264 / 2584 |

| Journey | Started | Completed | Gated | Failed | Interrupted |
|---|---:|---:|---:|---:|---:|
| Dashboard → products → inventory | 13 | 13 | 0 | 0 | 0 |
| POS → customer → item lookup | 14 | 12 | 0 | 0 | 2 |
| Purchases → suppliers → inventory | 13 | 11 | 0 | 0 | 2 |
| Reports → GST → accounting | 13 | 13 | 0 | 0 | 0 |
| Shop → storefront → browse → customer session → account → B2B | 14 | 12 | 0 | 0 | 2 |
| Branches → employees → HR | 11 | 0 | 10 | 0 | 1 |
| Customers → Khata statement → expenses | 11 | 10 | 0 | 0 | 1 |
| Notifications → offers → shop | 13 | 11 | 0 | 0 | 2 |
| Expenses → category creation → expenses | 30 | 30 | 0 | 0 | 0 |
| Products → sales → customers | 13 | 10 | 0 | 0 | 3 |

15-second windows (requests / 5xx % / p95 ms, final window may be partial)

20/0/4172 · 33/0/3530 · 25/0/2363 · 20/0/2091 · 20/0/2193 · 22/0/2358 · 21/0/2478 · 18/0/2106 · 22/0/1943 · 19/0/3813 · 21/0/2437 · 21/0/1707 · 26/0/2828 · 18/0/2584 · 21/0/2152 · 16/0/3729 · 22/0/3409 · 23/0/982 · 21/0/3170 · 21/0/2531 · 20/0/3473 · 21/0/2023 · 6/0/2003

### 50 configured VUs

Started 2026-12-25T11:59:08.632Z. 21 authenticated owner sessions, 21 peak active owner sessions, 8 peak simultaneous HTTP requests. Target hold 0 s. Time to drain 0.3 s. Local recovery 6.317 s from load reduction.

**Ramp through drain** covered 51 requests at 1.78 req/s. HTTP 2xx 94.12%, 4xx 3 (including 0 entitlement denials), 5xx 0, timeouts 0%, transport failures 0. p50 / p95 / p99 in ms were 2073 / 4326 / 6201.

Journeys completed 0/21 (0%). 0 gated, 0 failed and 21 unfinished at cutoff. Successful QA writes by 1 virtual users.

Next.js peaked at 23.39% of one CPU core and 252.27 MiB RSS. Minimum host free RAM was 1123.79 MiB. Worst sampled p99 event-loop delay above timer resolution was 14.87 ms. Data Connect SDK duration p50 / p95 / p99 was 285 / 1557 / 1621 ms over 161 timed calls.

| Module or action | Requests | Valid | Plan 403 | Other 4xx | 5xx | Timeout | p50 / p95 / p99 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| auth/login | 24 | 21 | 0 | 3 | 0 | 0 | 2902 / 6151 / 6201 |
| branches | 2 | 2 | 0 | 0 | 0 | 0 | 580 / 2308 / 2308 |
| customers | 2 | 2 | 0 | 0 | 0 | 0 | 2258 / 2288 / 2288 |
| dashboard | 3 | 3 | 0 | 0 | 0 | 0 | 2073 / 3370 / 3370 |
| employees | 1 | 1 | 0 | 0 | 0 | 0 | 3574 / 3574 / 3574 |
| expenses | 2 | 2 | 0 | 0 | 0 | 0 | 1995 / 2041 / 2041 |
| notifications | 2 | 2 | 0 | 0 | 0 | 0 | 1976 / 2002 / 2002 |
| products | 3 | 3 | 0 | 0 | 0 | 0 | 1611 / 3121 / 3121 |
| purchases | 2 | 2 | 0 | 0 | 0 | 0 | 300 / 2073 / 2073 |
| reports | 2 | 2 | 0 | 0 | 0 | 0 | 311 / 828 / 828 |
| sales | 3 | 3 | 0 | 0 | 0 | 0 | 2228 / 3324 / 3324 |
| selection | 1 | 1 | 0 | 0 | 0 | 0 | 2273 / 2273 / 2273 |
| shop | 2 | 2 | 0 | 0 | 0 | 0 | 1596 / 2023 / 2023 |
| suppliers | 1 | 1 | 0 | 0 | 0 | 0 | 1248 / 1248 / 1248 |
| write | 1 | 1 | 0 | 0 | 0 | 0 | 2004 / 2004 / 2004 |

| Journey | Started | Completed | Gated | Failed | Interrupted |
|---|---:|---:|---:|---:|---:|
| Dashboard → products → inventory | 3 | 0 | 0 | 0 | 3 |
| POS → customer → item lookup | 2 | 0 | 0 | 0 | 2 |
| Purchases → suppliers → inventory | 2 | 0 | 0 | 0 | 2 |
| Reports → GST → accounting | 2 | 0 | 0 | 0 | 2 |
| Shop → storefront → browse → customer session → account → B2B | 2 | 0 | 0 | 0 | 2 |
| Branches → employees → HR | 2 | 0 | 0 | 0 | 2 |
| Customers → Khata statement → expenses | 2 | 0 | 0 | 0 | 2 |
| Notifications → offers → shop | 2 | 0 | 0 | 0 | 2 |
| Expenses → category creation → expenses | 2 | 0 | 0 | 0 | 2 |
| Products → sales → customers | 2 | 0 | 0 | 0 | 2 |

15-second windows (requests / 5xx % / p95 ms, final window may be partial)

20/0/6151 · 31/0/3830

Cleanup checks for this run recorded 26 expense categories removed. Firebase identity absence verified. All seeded database IDs absent verified.


