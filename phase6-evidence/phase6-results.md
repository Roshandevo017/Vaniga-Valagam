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

