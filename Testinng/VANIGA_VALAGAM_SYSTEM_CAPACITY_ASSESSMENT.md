# Vaniga Valagam system capacity assessment

Phase 1 · 24 December 2026 · Repository baseline `a984bc8` · Read-only review

**Decision. No concurrent-user tier has been demonstrated.** Treat 100 active users as a plausible first staging target for small businesses with staggered requests. Even that target could fail for large tenants or simultaneous billing against the same inventory. There is no defensible maximum or production capacity commitment. A separate QA environment must be confirmed before starting functional QA.

## 1. Architecture overview

The Next.js App Router serves React pages and server-rendered views. Client components call versioned route handlers. Server pages can also call services directly, so counting API requests alone misses database work. Middleware checks signed cookies and roles on protected paths and rewrites storefront hosts. API routes rely on their own session and authorization checks.

The principal business path runs from Next.js services through Firebase Admin Data Connect GraphQL to Cloud SQL PostgreSQL. The Admin app is reused. The helper submits operations with variables and surfaces errors. The generated connector also exists, but many services supply inline GraphQL. One GraphQL request can retrieve many collections, and one user action can make many GraphQL requests.

Password login uses Firebase Auth REST. The login handler also accepts ID tokens, verifies tokens with revocation checking, resolves Firebase user and business context and records last login. Signed HTTP-only business and customer cookies have separate names. Session resolution can require profile, membership, branch and Firebase verification lookups. React request caching and a process-local context cache reduce some repeated work.

## 2. Infrastructure inventory

| Component | Evidence and scope |
|---|---|
| Web and API | Lockfile resolves Next 15.5.29, React 19.3.1, Firebase JS 12.19.0 and Admin 14.5.1. Counted 216 `route.js` files under `src/app/api`. Development and production start scripts use port 8080. Deployed build, machine size, worker count, request timeout and scaling policies unknown. |
| Firebase | Default and local project ID `vaiga-valagam`. Live Auth configuration confirms email sign-in enabled. Phone provider enablement, other providers, actual quotas and utilization unverified. Phone identifier lookup in code does not prove phone sign-in is enabled. |
| Data Connect | Live service `vanigavalagam`, region `us-east4`, connector `example`. Live main schema points to `vanigavalagam-fdc` database `fdcdb`. Both deployed schema sources matched local files after newline and outer whitespace normalization. **Live validation is STRICT. Local YAML specifies COMPATIBLE.** Reconcile before any future deployment. No deployment performed. |
| PostgreSQL | Instance reference verified through the service. Cloud SQL Admin returned 403 notAuthorized and Monitoring denied access. Engine version, tier, vCPU, RAM, HA, replicas, disk, IOPS, flags, pool configuration, active sessions and historical saturation remain unknown. |
| Hosting | One Firebase Hosting site exists. Its release listing returned no release entries. Cloud Run and App Hosting inventory calls reported disabled APIs in this project. This does not establish where the application runs. No Hosting target in `firebase.json`, root Dockerfile, Vercel config or App Hosting YAML found. No runtime region, edge cache, balancing or autoscaling credited. |
| Local environment | Auth and Data Connect emulators are defined on loopback ports 9099 and 9399 with local PGlite storage for Data Connect. Local Data Connect emulator flag is false. Treat this checkout as cloud-connected. No independent staging target established. |
| Jobs | Subscription reminders have a cron route and PowerShell/Node launchers. The scan loads subscriptions, roles and log data before processing candidates in batches with recipient, email, log and notification work. Schedule, overlap prevention and actual runs unverified. |
| Media | Support attachments and shop banners use multipart parsing and in-memory buffers, then the local adapter under `.storage/support-attachments`. No shared volume or object store verified. Files can become inaccessible across workers or replacement hosts. |
| External services | Local settings select Mailtrap sandbox, generic HTTP SMS and allow mock payments. Gemini AI and Nominatim geocoding paths exist. Provider limits, latency, production payment path and delivery readiness unverified. Mock timings cannot qualify real payment capacity. |
| Caching | React cache wraps session and public shop lookups. Geocoding has a 24-hour local cache and in-flight deduplication. Connector generation includes client cache settings. No shared application cache or cross-worker invalidation verified. |

## 3. Verified capacity limits

These are source-level controls. Deployment of this web revision is unconfirmed. None establishes server throughput.

| Control | Observed setting | Consequence |
|---|---|---|
| Session | 8-hour lifetime, visible authenticated tab refresh every 300 seconds, refresh on stale tab return | Sessions can be idle. Synchronized returns can cause bursts. |
| Auth context | 500 entries per process, 30-second TTL, multiple key types | Entries are shared across lookup types. Eviction and worker changes can raise miss rates well below 500 people. |
| Password login | 5 failed attempts in 15 minutes per IP and identifier in local state | Applies to the guarded password path. No project-wide login rate inferred. |
| Public shop | Per IP and shop per process, checkout 10/min, cart quote 60/min, coupon 30/min, enquiries 10 per 10 minutes | Shared networks can see 429s at low overall load. Additional workers maintain separate counters. |
| Customer reservations | Visible polling path every 15 seconds | 150 open polling views can add approximately 10 requests/s. |
| File size | 2 MiB per accepted attachment or banner | Parsing happens before size validation. This does not cap aggregate request memory. |
| Query windows | Public product pages 500, inventory pages 1,000, accounting journal query 500 | Larger datasets can require more pages or completeness checks. |

No measured sustained requests/s, concurrent users, p95 latency, CPU or memory headroom, database connection ceiling or effective provider quota was available.

## 4. Estimated concurrent-user capacity

**Demand model.** An active user has one visible signed-in tab. Assume one dynamic request every 20 seconds plus one session refresh every 300 seconds. Mean incoming requests/s = users × (1/20 + 1/300). For sensitivity, the busy column uses one dynamic request every 5 seconds plus refresh. A nominal 2–5 Data Connect calls per foreground request illustrates fan-out only. That column excludes refresh work, jobs, retries and login. A large report can cost much more than several simple calls. No measured workload mix supports a narrower forecast.

| Active users | Mean req/s | Busy req/s | Illustrative foreground GraphQL calls/s | Refresh req/s included in both HTTP columns |
|---:|---:|---:|---:|---:|
| 100 | 5.3 | 20.3 | 10–25 | 0.33 |
| 500 | 26.7 | 101.7 | 50–125 | 1.67 |
| 1,000 | 53.3 | 203.3 | 100–250 | 3.33 |
| 5,000 | 266.7 | 1,016.7 | 500–1,250 | 16.67 |
| 10,000 | 533.3 | 2,033.3 | 1,000–2,500 | 33.33 |
| 25,000 | 1,333.3 | 5,083.3 | 2,500–6,250 | 83.33 |
| 50,000 | 2,666.7 | 10,166.7 | 5,000–12,500 | 166.67 |

These are offered rates, not throughput predictions. Multiple requests per navigation, reservation polling, retries and synchronized activity can increase demand. Idle logged-in users generate less. A login wave over one minute adds users ÷ 60 login requests/s before downstream calls. For example, 5,000 simultaneous arrivals spread over a minute require about 83 logins/s.

| Users | Current outlook | API, CPU and memory pressure | Database and connection risk | Auth risk and prerequisite for advancing |
|---:|---|---|---|---|
| 100 | Plausible for light use, unverified | A few large dashboards can dominate heap and CPU | Slow reads occupy slots, same-product bills queue | Cold contexts and shared-IP limits. Establish runtime size, pool baseline and hot-stock safety. |
| 500 | Possible with small tenants, low confidence | Report serialization overlaps POS round trips | Per-line calls can queue behind reports | Cache churn possible. Measure misses, page reads at source and validate connection headroom. |
| 1,000 | High uncertainty, no readiness claim | Concurrent list filtering, uploads and report allocations raise GC risk | Longer waits and competing stock writes | Worker-local state fragments. Verify quotas, use coordinated limits, shared media and database-safe commits. |
| 5,000 | High risk as implemented | Bursts can exhaust request slots and event-loop time | Large scans and writes compete for pool and I/O | Refresh and login waves amplify misses. Bound concurrency, precompute summaries and isolate jobs. |
| 10,000 | Unsupported by available evidence | Repeated catalog assembly and analytics can saturate workers | Sustained fan-out risks pool queues, hot rows and storage saturation | Validate provider burst budgets, shared caching, autoscaling ceilings and separate read workloads. |
| 25,000 | Very high risk | Large tenants can monopolize memory and worker time | History scans and write bursts risk long waits across tenants | Distributed session lookups and retries compound load. Enforce tenant budgets, isolate analytics and evaluate read capacity. |
| 50,000 | No credible sign-off | Thousands of dynamic requests/s require demonstrated fleet capacity | Connection, I/O and write-hotspot budgets all unproven | Prove auth quota and failover margin, test overload shedding and evaluate tenant partitioning if measured limits require it. |

The risk ordering assumes a similar workload mix at each tier. It does not identify a failure threshold. At the same concurrency, one large retailer sharing popular stock can be harder to serve than many small businesses.

## 5. Database capacity analysis

**Connection path.** No application-managed PostgreSQL pool or direct driver configuration was identified on the reviewed business path. Admin SDK reuse does not reveal Data Connect's backend pool size. There is no basis for assigning one database connection per user or per HTTP request. Obtain live `max_connections`, reserved slots, other consumers, actual Data Connect pool ceilings and waits, peak active/idle backends, CPU, disk latency and lock waits before sizing.

For a steady workload, average occupied connections roughly equal database work units per second multiplied by mean seconds holding a connection, summed across classes. For illustration, 100 units/s at 50 ms average occupy about 5 connections, rising to 50 at 500 ms. These units must be measured at the database. GraphQL call counts cannot substitute for them. Compare peak occupancy with usable slots after reservations and operational headroom, and check CPU and I/O even when slots remain.

**Schema evidence.** The two matched schema sources contain 66 `@table`, 97 `@index`, 46 `@unique` and 133 `@ref` declarations. These are directive counts, not a catalog inventory. Physical index validity, constraints, statistics, table sizes and plan use were not inspected.

| Access pattern | Declared support and remaining risk |
|---|---|
| Identity, CRM and catalog | Unique auth UID, email and phone on profiles, business/phone on customers, business/barcode and active/published product indexes. Search and sorting after retrieval cannot benefit from index selectivity. |
| Inventory | Unique business/branch/product, movement indexes by business with created time, branch or product. Check combined branch/time pagination and high-frequency stock updates. |
| Sales | Business-scoped unique sale number, invoice number and idempotency key. Business with branch, status, customer or transaction type indexed. No business/soldAt composite in SaleOrder. Test business/time and business/branch/time plans after pushing date predicates down. |
| Purchasing and returns | Purchase number scoped to business, receipt key scoped to purchase, return key scoped to sale. Duplicate prevention alone cannot repair incomplete multi-call workflows. |
| Accounting and HR | Check target type/target ID/time ordering on audit history and business/cashier filtering on sales. Validate representative plans and existing indexes before adding any. Extra indexes increase write and storage cost. |

**Transactions and contention.** POS acquires sorted business/branch/product locks in a process-local Map. Separate inventory reads, order, item, payment and absolute stock writes span multiple calls. No encompassing transaction was evident. Overlapping workers may read stale quantities, and interrupted sequences require reconciliation. Purchase receiving similarly splits receipt, inventory and status operations. Online checkout instead reads a branch snapshot then uses a dynamic `@transaction` with conditional quantity checks and `@check` on the affected count. This reduces stale-write risk for that path. Conflicts can still force retries, particularly when POS and checkout share stock. Actual PostgreSQL deadlocks and slow queries were not measured.

Growth in sales lines, payments, movements, notifications and audit history increases payloads, aggregation work, storage and maintenance. Review slow-query statistics, row estimates, dead tuples, vacuum progress, temporary spills and index use with authorized database visibility. Use staging for execution-plan experiments. No SQL or business-data query was run.

## 6. API and backend bottlenecks

- A completed stocked POS sale with N distinct lines follows roughly N inventory lookups, N item inserts and N stock/log mutations. Five lines therefore contribute about 15 calls before duplicate checks, validation, order, payment, notifications and detail reload. Sequential waits lengthen the local lock interval.
- Dashboard generation invokes the reporting service. Its initial query takes only business ID and requests 13 root collections including sales, lines, payments and movements. Date and branch filters applied later cannot reduce that initial transfer. A small dashboard result can still require a large working set.
- The shared GraphQL helper exposes no explicit application concurrency cap, queue or timeout policy. SDK and platform behavior remains unknown. No universal distributed API limiter was verified. Local rate maps reset by key and can retain many distinct keys.
- In-flight requests grow with latency. At 1,000 users under the mean model, 0.25 seconds average response time implies about 13 simultaneous requests, versus 107 at 2 seconds. Neither latency was observed. Heap demand depends on the live payloads, buffers and copies held during those requests.

## 7. Performance risks by workflow

| Priority | Workflow | Likely failure mode |
|---|---|---|
| Critical | POS, billing, returns, purchases and receiving | Hot inventory queues, competing absolute writes, partial commits, repeated detail reads and costly retries. |
| High | Dashboard, accounting, GST and reports | Business-wide financial reads, in-memory aggregation and export allocation compete with checkout. Validate totals beyond query windows. |
| High | Product, inventory and customer management | Product, movement and customer lists slice in JavaScript. Inventory overview retrieves multiple business-wide collections. Online customer filtering adds sale history. |
| High | Online Shop Management and public catalog | Review moderation loads history for review IDs. Wishlist analysis adds purchase lookups. Catalog assembly can collect multiple product and inventory pages. Checkout reads branch inventory before committing. |
| High | Online orders, reservations and notifications | Polling, contested stock, synchronous notification work and membership/preference reads can amplify peaks. |
| Medium to high | HR, employee reporting, subscriptions and support | Audit windows, cashier history, cross-business reminder scans, external provider waits and buffered uploads contend for workers. |

## 8. Scalability improvements

1. **Before scaling out**, establish runtime ownership, quotas and monitoring. Make inventory changes conditional and atomic across POS, purchases and online orders. Preserve idempotency through retries and verify reconciliation. Shared storage and coordinated throttling are needed for independent workers.
2. **Reduce work per request.** Apply authorized business, branch, date and search filters in queries. Select required columns, use stable cursor pagination, batch line work and compute dashboard summaries incrementally. Validate indexes against plans and realistic tenant sizes.
3. **Protect interactive traffic.** Bound concurrent expensive reads and uploads. Separate exports, reminders and delivery work with durable queues, idempotent workers and retry budgets. Cache public catalogs with tenant-aware invalidation. Preserve authorization freshness.
4. **Size from telemetry.** Match worker ceilings to downstream budgets. Evaluate regional placement, database sizing, read isolation, replicas or partitioning only after measuring the limiting resource and confirming Data Connect compatibility. Increasing connection count alone can worsen contention.

## 9. Evidence and assumptions

Read-only cloud control-plane GETs checked Firebase Auth sign-in settings, Hosting sites and releases, Data Connect service/schema/connectors, runtime inventory, SQL instance metadata and Monitoring access. No application endpoint, user record, database row or provider delivery path was exercised. Access failures are unknowns. Local environment values are not deployment proof.

| Finding | Reproduction pointers |
|---|---|
| Runtime and data path | `package.json`, `package-lock.json`, `next.config.mjs`, `.firebaserc`, `firebase.json`, `dataconnect/dataconnect.yaml`, `dataconnect/example/connector.yaml`, `dataconnect/schema/*.gql`, `src/lib/firebase/{admin,dataconnectAdmin}.js` |
| Session and request controls | `src/middleware.js`, `src/lib/auth/{config,session,store,rateLimit}.js`, `src/app/api/v1/auth/login/route.js`, `src/app/api/v1/public/shop/[businessSlug]/`, `src/components/providers/AuthProvider.jsx:175`, `src/components/shop/CustomerAccountPages.jsx:148` |
| Reads and reports | Under `src/lib/`, see `dashboard/service.js:44`, `reports/service.js:9–186`, `accounting/service.js:199,355`, `product/service.js:128,806`, `inventory/service.js:38,369,1019`, `crm/service.js:413,466`, `hr/service.js:70,280` |
| Writes and commerce | Under `src/lib/`, see `pos/service.js:17–38,1168–1524`, `purchase/service.js:835–859,958–1089`, `shop/checkout-commit.js:6–33`, `shop/public-service.js:64–257,1057`, `shop/management.js:17–58` |
| Supporting work | `src/lib/subscription/reminders.js:367–577`, `scripts/run-subscription-scheduler.*`, `src/lib/shop/geocode.js`, `src/lib/support/attachmentStorage.js:47,272`, `src/app/api/v1/shop/banners/upload/route.js`, `src/lib/notifications/service.js` |

No representative tenant size, workload telemetry, production service objectives or peak distribution was supplied. Numerical demand scenarios are planning assumptions. No external default quota has been treated as an account limit.

## 10. Recommended safe load-testing strategy

**Future work only, subject to approval.** No traffic generated against the application. No functional QA started.

1. Provision a separate Firebase project, Auth tenant or isolated identities, Data Connect service, Cloud SQL instance, storage and production-mode web deployment. Match intended region, tier, schema, indexes, concurrency and network path. Block production destinations and verify project IDs before enabling a generator. Use emulators for script checks only.
2. Prepare synthetic small, medium and history-heavy tenants, separate branches and deliberately hot products. Use sandbox or stub email, SMS, payments, maps and AI. Disable external delivery and unrelated schedules. Establish spend caps, a kill switch and an owner.
3. Record idle baselines and instrument route p50/p95/p99, error and 429 rates, GraphQL calls and bytes per action, cache misses, event-loop delay, CPU, RSS, heap, GC, instance count, database connections, pool waits, lock waits, deadlocks, I/O, provider throttles and queue age.
4. After separate authorization, calibrate with 1, 10 and 25 users. Ramp to 100, 500, 1,000, 5,000, 10,000, 25,000 and 50,000 only after lower steps pass, inserting smaller steps near saturation. Hold each stable stage at least 20 minutes. Repeat cold and warm, with staggered sessions, synchronized login, concentrated tenants and simultaneous reporting. Run a two-hour soak at the candidate sustainable tier.
5. Start with read scenarios. Only in isolated staging under separate write approval, exercise synthetic POS, checkout, receiving and retry bursts. Reconcile stock, invoices, ledger totals and duplicate keys. Include multi-worker overlap. Keep all business records outside the test.
6. Proposed gates pending owner agreement: p95 interactive reads under 1 second, checkout under 2 seconds, unexpected failures below 0.5%, sustained CPU and usable connection occupancy below 70%, stable memory and no growing queues. Stop immediately on production routing, inconsistent stock, duplicate commits or data leakage. Stop escalation for sustained gate breaches, rising waits or unexpected throttling. Report the highest repeatably passing tier with workload, dataset, configuration and remaining headroom.

## 11. Final capacity assessment and confidence

| Decision | Finding |
|---|---|
| Verified | Live Firebase email sign-in, Data Connect target and matching schema sources, plus repository-level controls. **No user tier or sustained throughput verified.** |
| Estimated | 100 light active users is a reasonable initial target. 500 is conditional. 1,000 and above lack sufficient evidence for sign-off. Confidence in numerical capacity is low, confidence in the identified source patterns is high. |
| Requires staging | Actual runtime and SQL budgets, latency under realistic data growth, session bursts, pool contention, multi-worker stock correctness and recovery under sustained load. |
| Next QA phase | **Hold the 26-module cycle.** The current checkout points to cloud services and isolated QA infrastructure has not been established. Functional QA can proceed separately after isolation, synthetic fixtures and approval are confirmed. It need not wait for proof of 50,000-user capacity. |
