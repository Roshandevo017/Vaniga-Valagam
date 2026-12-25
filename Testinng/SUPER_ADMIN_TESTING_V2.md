# Super Admin Testing V2

## Latest result · 25 December 2026

**47/47 failed checks fix panni retest panniyachu.** 28 affected screens-la 12 UI/UX, 17 validation, 18 negative checks pass aachu. Original results keezha preserve pannirukkom. [Fix verification](#fix-verification) section-la latest evidence irukku.

| Cumulative V2 status | PASS | FAIL | N/A | Pending |
|---|---:|---:|---:|---:|
| All 270 category results | 245 | 0 | 25 | 0 |

The total carries forward 198 earlier passes. Only the 47 previously failed checks were targeted for closure. This is local QA evidence. Live payments and deployment were outside this retest.

## Original V2 run

**Vaniga Valagam · Super Admin only · Edge · December 2026**

**Release-ku munnaadi fixes-um retest-um thevai.** 54 sub-modules-la 28 sub-modules-ku kuraindhadhu oru failed check irukku. 198 PASS · 47 FAIL · 25 N/A · 0 pending. Oru issue pala pages-layum testing categories-layum repeat aagalaam. Fail count-a unique bug count-aa eduthukka vendam.



**Mudhal priority** — Trial expiry, plan limits, tax rules, boolean settings, missing records-ku success audit varra issue. Adutha priority dates, blank content, currency validation, accessible field labels.

## Coverage

8 main modules · 54 sub-modules × 5 topics = 270 category results. Each row combines the sampled checks for one screen. FAIL takes precedence when a category contains both successful and unsuccessful cases.

| Topic | PASS | FAIL | N/A | Pending |
|---|---|---|---|---|
| Visual / UX | 42 | 12 | 0 | 0 |
| Validation | 12 | 17 | 25 | 0 |
| Security | 54 | 0 | 0 | 0 |
| Negative | 36 | 18 | 0 | 0 |
| Responsive | 54 | 0 | 0 | 0 |
| **Total** | 198 | 47 | 25 | 0 |

| Module | Screens | PASS | FAIL | N/A | Pending |
|---|---|---|---|---|---|
| Platform Governance | 9 | 36 | 6 | 3 | 0 |
| Platform Management | 6 | 26 | 2 | 2 | 0 |
| Subscription & Finance | 6 | 20 | 7 | 3 | 0 |
| Platform Monitoring | 7 | 25 | 5 | 5 | 0 |
| SaaS Configuration | 6 | 16 | 14 | 0 | 0 |
| Support & Communication | 5 | 18 | 6 | 1 | 0 |
| Analytics & Intelligence | 6 | 23 | 1 | 6 | 0 |
| Ungrouped Platform Monitors | 9 | 34 | 6 | 5 | 0 |

## Test conditions and limits

- Microsoft Edge InPrivate on localhost:8080 with a manually signed-in SUPER_ADMIN. 54/54 screens returned an authenticated admin data response. 54/54 small-screen navigation menus opened. The local development server restarted during the run. Affected screens were checked again.
- Visual checks used the rendered DOM, headings, field positions, accessible names, control size and loading or error indicators. No screenshots, image exports or video. The scope was layout and usability. A full accessibility audit was outside scope.
- Edge viewport sizes were 1920×1080, 1366×768, 768×1024, 390×844 and 360×800. Widths were applied in that order. Results reflect Edge window resizing on Windows. Physical devices and other browsers were outside scope.
- Anonymous API GETs and direct page requests used a separate local client. 54/54 checks returned the expected 401 API denial, 307 login redirect and 403 for a signed-in QA employee on the admin API. Employee identity was used only to check admin access. Security status is limited to the access checks listed here.
- Mutating tests ran against the project route handlers with isolated Firebase Auth and Data Connect emulators and signed QA sessions. Cloud-backed screens were viewed through admin routes. A test/demo record was used for business detail. No Vegetables detail, owner dashboard or impersonation action was opened. No real account, tenant or gateway was changed by the test actions.
- Only a verified MOCK_SANDBOX payment fixture was used. The simulated refund did not change real revenue totals. No live gateway dispatch, delivery, payout or restore. A separate emulator session was revoked. The other QA session remained active in the same server process.
- N/A means no create/edit data-entry form for this screen. Filters and read-only error cases are covered under Negative. For read-only pages, POST 405 denotes an unsupported method response. Each failed cell cites a finding below.

## Screen results

A screen can pass its sampled UI checks while failing a server-side validation or resize check. Each security cell lists the API response without login, page redirect and API response with the wrong role, in that order. H1 indicates the visible page heading. Control counts are for the rendered 360 px main area. API paths in the screen tables are relative to /api/v1/admin/.

### SAM-01 · Platform Governance

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 001 · Platform Overview<br>`/admin`<br>API `overview` | PASS H1, 5 controls | N/A Dashboard read-only | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu · R01 retest |
| 002 · Businesses<br>`/admin/businesses`<br>API `businesses` | FAIL V01 · 2 dropdown, 2 date unnamed | PASS Empty, bad email, phone, type length 61 → 422, valid trial → 201 | PASS 401/307/403 | PASS Duplicate → 409 | PASS 5/5 + menu |
| 003 · Business Detail (Dynamic Route)<br>`/admin/businesses/[businessId]`<br>API `businesses/[businessId]` | PASS H1, 9 controls | PASS Edit name, archive → 200 | PASS 401/307/403 | PASS Suspend without reason → 422, unknown business → 404 | PASS 5/5 + menu |
| 004 · Subscriptions<br>`/admin/subscriptions`<br>API `subscriptions` | PASS H1, 369 controls | FAIL Trial +2 days persisted, 0 became +7 days · D01 | PASS 401/307/403 | FAIL Zero unexpectedly changes expiry · D01. Fraction rejected 422 | PASS 5/5 + menu |
| 005 · Billing & Invoices<br>`/admin/billing`<br>API `billing` | PASS H1, 39 controls | N/A Read-only ledger | PASS 401/307/403 | PASS Unknown invoice 404, POST 405 | PASS 5/5 + menu |
| 006 · Support & Announcements<br>`/admin/support`<br>API `support/tickets` | PASS H1, 21 controls | FAIL Draft create/edit/delete 201/200/200, bad date → 500 · D02 | PASS 401/307/403 | FAIL Malformed date 500 · D02. Reversed range 422 | PASS 5/5 + menu |
| 007 · Users<br>`/admin/users`<br>API `users` | PASS H1, 86 controls | PASS QA employee create/edit/deactivate 201/200/200 | PASS 401/307/403 | PASS Empty, invalid email 422, protected role 403 | PASS 5/5 + menu |
| 008 · Roles & Permissions<br>`/admin/roles`<br>API `roles` | FAIL V01 · 120 checkbox unnamed | PASS Missing role 422, QA role create/delete 200 | PASS 401/307/403 | PASS Protected role change 403 | PASS 5/5 + menu |
| 009 · System Activity<br>`/admin/activity`<br>API `activity` | PASS H1, 8 controls | N/A Activity viewer | PASS 401/307/403 | PASS No match → 0 rows, POST 405 | PASS 5/5 + menu |

### SAM-02 · Platform Management

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 010 · Verification & Approvals<br>`/admin/verifications`<br>API `verifications` | PASS H1, 24 controls | PASS REJECT without reason 422 | PASS 401/307/403 | PASS Unknown action 422, missing business 404 | PASS 5/5 + menu |
| 011 · Business Categories<br>`/admin/categories`<br>API `categories` | PASS H1, 63 controls | FAIL Create 201, edit 200, text false enabled category · D03 | PASS 401/307/403 | FAIL Wrong type accepted · D03. Duplicate 409 | PASS 5/5 + menu |
| 012 · Branch Management<br>`/admin/branches`<br>API `branches` | PASS H1, 52 controls | PASS Disable without reason 422, valid active 200 | PASS 401/307/403 | PASS Wrong tenant 403, last active 409, bad type 422 | PASS 5/5 + menu |
| 013 · Tenant Management<br>`/admin/tenants`<br>API `tenants` | PASS H1, 36 controls | PASS Suspend and reactivate 200/200 | PASS 401/307/403 | PASS Invalid status 422, missing tenant 404 | PASS 5/5 + menu |
| 014 · Business Onboarding<br>`/admin/onboarding`<br>API `onboarding` | PASS H1, 84 controls | N/A Read-only progress | PASS 401/307/403 | PASS PENDING filter → 0 rows, POST 405 | PASS 5/5 + menu |
| 015 · Business Health Monitor<br>`/admin/health`<br>API `health` | PASS H1, 84 controls | N/A Health viewer | PASS 401/307/403 | PASS CRITICAL → 0 rows, POST 405 | PASS 5/5 + menu |

### SAM-03 · Subscription & Finance

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 016 · Revenue Analytics<br>`/admin/revenue`<br>API `revenue` | FAIL V01 · 2 date unnamed | N/A Revenue viewer | PASS 401/307/403 | PASS Empty period → 0 trends, POST 405 | PASS 5/5 + menu · R01 retest |
| 017 · Payment Transactions<br>`/admin/transactions`<br>API `transactions` | FAIL V01 · 2 dropdown, 2 date, 1 button unnamed | N/A Transaction viewer | PASS 401/307/403 | PASS No match → 0 rows, POST 405 | PASS 5/5 + menu |
| 018 · Payment Gateways<br>`/admin/gateways`<br>API `gateways` | PASS H1, 5 controls | FAIL Mock off works, text false enables · D03 | PASS 401/307/403 | FAIL Wrong type accepted · D03. Unknown gateway and secret field 422 | PASS 5/5 + menu |
| 019 · Refund Management<br>`/admin/refunds`<br>API `refunds` | PASS H1, 7 controls | PASS Mock create, approve, process 201/200/200 | PASS 401/307/403 | PASS Excess 422, missing 404, premature, production-mode and repeat processing 409 | PASS 5/5 + menu |
| 020 · Tax Management<br>`/admin/taxes`<br>API `taxes` | PASS H1, 2 controls | FAIL 18% accepted, invalid date and blank rate also accepted · D04 | PASS 401/307/403 | FAIL Bad date persisted, blank rate became zero · D04. -5 and 150 rejected | PASS 5/5 + menu |
| 021 · Financial Reports<br>`/admin/financial-reports`<br>API `financial-reports` | FAIL V01 · 2 date unnamed | N/A Report viewer | PASS 401/307/403 | PASS Empty period → 0 rows, POST 405 | PASS 5/5 + menu |

### SAM-04 · Platform Monitoring

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 022 · System Health Monitor<br>`/admin/system-health`<br>API `system-health` | PASS H1, 2 controls | N/A System viewer | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu |
| 023 · Error & Exception Logs<br>`/admin/error-logs`<br>API `error-logs` | FAIL V01 · 2 dropdown, 1 button unnamed | N/A Log viewer | PASS 401/307/403 | PASS No matching ERROR entries, POST 405 | PASS 5/5 + menu |
| 024 · Security Monitoring<br>`/admin/security`<br>API `security` | PASS H1, 16 controls | PASS Valid resolve 200, bad status 422 | PASS 401/307/403 | PASS Missing event → 404 | PASS 5/5 + menu |
| 025 · Login Sessions<br>`/admin/sessions`<br>API `sessions` | PASS H1, 3 controls | N/A No edit form. Revocation tested separately | PASS 401/307/403 | PASS Missing session 404. Revoke 200, old session 401, control 200 | PASS 5/5 + menu |
| 026 · Audit Logs<br>`/admin/audit-logs`<br>API `audit-logs` | FAIL V01 · 2 dropdown, 2 date, 1 button unnamed | N/A Audit viewer | PASS 401/307/403 | PASS Unknown action → 0 rows, POST 405 | PASS 5/5 + menu |
| 027 · Backup & Recovery<br>`/admin/backups`<br>API `backups` | PASS H1, 5 controls | FAIL Daily schedule 201, text false enabled it · D03, D05 | PASS 401/307/403 | FAIL Invalid schedule normalized and saved · D05. Missing action and unconfirmed restore 422 | PASS 5/5 + menu |
| 028 · API Monitoring<br>`/admin/api-monitoring`<br>API `api-monitoring` | FAIL V01 · 2 date unnamed | N/A API metrics viewer | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu · R01 retest |

### SAM-05 · SaaS Configuration

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 029 · Subscription Plan Builder<br>`/admin/plans`<br>API `plans` | PASS H1, 34 controls | FAIL Price checks 422, create 201, update and archive 200, invalid edits saved · D06 | PASS 401/307/403 | FAIL Validity 0 and branches -3 saved · D06. Duplicate 409 | PASS 5/5 + menu |
| 030 · Feature Management<br>`/admin/features`<br>API `features` | PASS H1, 188 controls | FAIL Toggle 200, text false enabled feature · D03 | PASS 401/307/403 | FAIL Bad boolean · D03. Missing or unknown mode 422 | PASS 5/5 + menu |
| 031 · Usage & Limits<br>`/admin/usage-limits`<br>API `usage-limits` | FAIL V01 · 3 number unnamed | FAIL 0, 80, 100 accepted, text false enabled hard limits · D03 | PASS 401/307/403 | FAIL Bad boolean · D03. -10, 150, null, numeric text rejected | PASS 5/5 + menu |
| 032 · Global Platform Settings<br>`/admin/settings`<br>API `settings` | FAIL V01 · 3 text, 1 email, 1 number, 1 textarea unnamed | FAIL Email checks 422/200, text false opened public registration · D03 | PASS 401/307/403 | FAIL Bad boolean · D03. Overlength email 422 | PASS 5/5 + menu |
| 033 · Notification Templates<br>`/admin/notification-templates`<br>API `notification-templates` | PASS H1, 9 controls | FAIL Subject edit 200, blank subject and bodies persisted · D07 | PASS 401/307/403 | FAIL Empty content accepted · D07. Missing template 404 | PASS 5/5 + menu |
| 034 · Localization Management<br>`/admin/localization`<br>API `localization` | PASS H1, 14 controls | FAIL INR saved, unlisted QQQ also saved · D08 | PASS 401/307/403 | FAIL Unsupported currency accepted · D08. Empty or invalid languages 422 | PASS 5/5 + menu |

### SAM-06 · Support & Communication

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 035 · Customer Management<br>`/admin/customers`<br>API `customers` | FAIL V01 · 2 dropdown, 1 button unnamed | N/A Customer viewer | PASS 401/307/403 | PASS No match → 0 customers, POST 405 | PASS 5/5 + menu |
| 036 · Feedback & Reviews<br>`/admin/reviews`<br>API `reviews` | PASS H1, 4 controls | PASS Invalid moderation status 422 | PASS 401/307/403 | FAIL Missing review → 200 and success audit · D09 | PASS 5/5 + menu |
| 037 · Ticket Management<br>`/admin/tickets`<br>API `support/tickets` | PASS H1, 21 controls | PASS Valid priority 200, invalid status 422 | PASS 401/307/403 | PASS Stale update 409, missing ticket 404 | PASS 5/5 + menu |
| 038 · Knowledge Base<br>`/admin/knowledge-base`<br>API `knowledge-base` | PASS H1, 2 controls | FAIL Draft 201, blank title and body allowed on edit · D10 | PASS 401/307/403 | FAIL Missing article → 200 · D09. Empty create 422 | PASS 5/5 + menu |
| 039 · Marketing & Promotions<br>`/admin/promotions`<br>API `promotions` | PASS H1, 3 controls | FAIL 15% and 100% valid, reversed dates and unknown type accepted · D11 | PASS 401/307/403 | FAIL Bad date 500, missing campaign 200 · D02, D09. -20%, 150% rejected | PASS 5/5 + menu |

### SAM-07 · Analytics & Intelligence

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 040 · Business Analytics<br>`/admin/business-analytics`<br>API `intelligence?module=BUSINESS` | FAIL V01 · 2 date unnamed | N/A Growth viewer | PASS 401/307/403 | PASS Reversed period → empty trend, POST 405 | PASS 5/5 + menu · R01 retest |
| 041 · Platform Usage Analytics<br>`/admin/usage-analytics`<br>API `intelligence?module=USAGE` | PASS H1, 2 controls | N/A Usage viewer | PASS 401/307/403 | PASS Unknown plan handled, unsupported module 422 | PASS 5/5 + menu |
| 042 · Churn Analytics<br>`/admin/churn-analytics`<br>API `intelligence?module=CHURN` | PASS H1, 0 controls | N/A Churn viewer | PASS 401/307/403 | PASS Empty cohort → no churn rows, POST 405 | PASS 5/5 + menu · R01 retest |
| 043 · Renewal Forecast<br>`/admin/renewal-forecast`<br>API `intelligence?module=RENEWALS` | PASS H1, 6 controls | N/A Forecast viewer | PASS 401/307/403 | PASS Negative days constrained to 7, POST 405 | PASS 5/5 + menu |
| 044 · Geographic Analytics<br>`/admin/geographic-analytics`<br>API `intelligence?module=GEO` | PASS H1, 6 controls | N/A Geography viewer | PASS 401/307/403 | PASS ACTIVE filter 200, unknown module 422 | PASS 5/5 + menu · R01 retest |
| 045 · Platform Activity Insights<br>`/admin/activity-insights`<br>API `intelligence?module=ACTIVITY` | PASS H1, 0 controls | N/A Insights viewer | PASS 401/307/403 | PASS Empty trend handled, POST 405 | PASS 5/5 + menu · R01 retest |

### SAM-08 · Ungrouped Platform Monitors

| ID / screen / route | UI/UX | Validation | Security | Negative | Responsive |
|---|---|---|---|---|---|
| 046 · WhatsApp & SMS Engine<br>`/admin/messaging`<br>API `messaging` | PASS H1, 15 controls | FAIL Disabled config saved, text false enabled SMS · D03 | PASS 401/307/403 | FAIL Wrong type accepted · D03. Invalid SMS provider 422 | PASS 5/5 + menu |
| 047 · Khata Usage Monitor<br>`/admin/khata`<br>API `khata` | PASS H1, 0 controls | N/A Khata viewer | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu |
| 048 · Store Pickup Monitor<br>`/admin/pickup`<br>API `pickup` | PASS H1, 5 controls | FAIL Policy saved, text false enabled pickup · D03 | PASS 401/307/403 | FAIL Bad boolean · D03. Durations -5 and 188 both bounded to 1 | PASS 5/5 + menu |
| 049 · Loyalty & Rewards Monitor<br>`/admin/loyalty`<br>API `loyalty` | PASS H1, 0 controls | N/A Loyalty viewer | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu |
| 050 · Accounting Monitor<br>`/admin/accounting`<br>API `accounting` | PASS H1, 0 controls | N/A Accounting viewer | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu |
| 051 · AI Assistant Monitor<br>`/admin/ai-intelligence`<br>API `ai` | PASS H1, 6 controls | FAIL Clear QA key 200, text false enabled AI · D03 | PASS 401/307/403 | FAIL Bad boolean · D03. Unknown provider 422 | PASS 5/5 + menu |
| 052 · HR Suite Monitor<br>`/admin/hr`<br>API `hr` | PASS H1, 0 controls | N/A HR viewer | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu |
| 053 · B2B Wholesale Monitor<br>`/admin/b2b`<br>API `b2b` | PASS H1, 0 controls | N/A Wholesale viewer | PASS 401/307/403 | PASS Unsupported POST → 405 | PASS 5/5 + menu |
| 054 · Partners & Resellers<br>`/admin/partners`<br>API `partners` | PASS H1, 5 controls | PASS Commission sync in emulator 200 | PASS 401/307/403 | PASS Unknown action, invalid partner id 422 | PASS 5/5 + menu |

## Findings and reproduction

### Data integrity and validation

| Ref | Priority | Affected area and reproduction | Observed | Expected and recommended fix |
|---|---|---|---|---|
| D01 | High | Subscriptions · PATCH `subscriptions`, action `EXTEND_TRIAL`, a valid QA trial and `extendDays: 0` | 200. Stored trial expiry moved forward **7 days**. A fractional value returned 422. | Zero should return 422 and preserve the date. Default only when the field is omitted. |
| D02 | Medium | POST `announcements` with a DRAFT and `startsAt: "not-a-date"`. POST `promotions` with a valid amount and `startsAt: "bad-date"` | Both returned 500. Local logs showed invalid time conversion. | Return 422 with a date field error before converting to ISO. |
| D03 | High | Send JSON string `"false"` in the boolean fields listed below. Tests ran only on local QA data. | Requests succeeded and enabled the setting. The gateway test first set boolean false, verified off, then reproduced the switch to on. | Reject incorrect types with 422 and keep stored state unchanged. Require an explicit boolean for each toggle. |
| D04 | High | POST `taxes` with rate 15 and effective date `invalid-date`, then valid date with empty rate string | Both 201. Invalid date retained, blank rate became 0. | Require a valid calendar date and an explicit numeric rate in 0–100. Keep explicit zero valid. |
| D05 | Medium | POST `backups` with `actionType: SCHEDULE_UPDATE`, invalid frequency, retention -8, and text false | 201 stored enabled, DAILY, 1 day. Empty and unsupported actions separately returned 422. | Reject invalid schedule fields before saving. A restore request without confirmation already returns 422. |
| D06 | High | PATCH a QA plan with `validityDays: 0`, then `maxBranches: -3` | Each returned 200 with the invalid value saved. Create with zero validity returned 422. | Apply the same minimums on edit and creation. |
| D07 | Medium | PATCH a notification template with whitespace subject and empty HTML and text bodies | 200. Returned template had empty subject and both bodies blank. | Require usable content before saving an active template. Verify draft requirements if blank drafts are intentional. |
| D08 | Medium | PATCH `localization` with `defaultCurrency: "QQQ"` and reload settings | 200 and QQQ persisted outside the UI currency list. | Enforce the supported currency list server-side. |
| D09 | High | PATCH fresh missing UUIDs on `reviews/[reviewId]` with APPROVED, `knowledge-base/[articleId]` with a title, and `promotions/[promoId]` with boolean false | All 200. Audit rows for nonexistent targets recorded REVIEW_MODERATED, KB_ARTICLE_UPDATED and PROMOTION_DEACTIVATED as SUCCESS. | Check affected row count. Return 404 and avoid writing a success audit when no target changed. |
| D10 | Medium | Create a valid QA article, then PATCH its title and content to empty strings | 200 saved both blank. Empty creation returned 422. | Validate resulting title and body on edit. |
| D11 | Medium | POST a promotion with 1 Feb 2027 start and 1 Jan 2027 end. Separately use `discountType: "OTHER"`. | Both 201. Reversed dates persisted and unknown type became PERCENTAGE. | Validate date order and reject unsupported discount types. |

**D03 affected fields** — Category `isActive`, mock gateway `isActive`, backup `enabled`, plan feature `enabled`, usage policy `enforceHardLimits`, global settings `allowPublicRegistration`, promotion `isActive`, messaging `sms.enabled`, pickup `enabled`, AI `enabled`. These checks used API input. The standard UI toggles normally send booleans. No SMS, AI request or live transaction was sent.

**Code references** — `src/lib/admin/service.js` (trial and plan edits), `support.js` and `engagementService.js` (dates, moderation and content), `financialService.js` (gateway and taxes), `monitoringService.js` (backups), `saasConfigService.js` (features, limits, settings, templates and localization), `platformManagement.js` (categories). Other switches are in `src/lib/messaging/configStore.js`, `src/lib/pickup/service.js` and `src/lib/ai/config.js`.

### V01 · Unnamed controls in Edge · Medium

Selected pages were checked against the Edge accessibility tree after a DOM label scan. The following controls had no computed name. Counts are for the sampled page state. At 390 px, tab to the fields on these screens and inspect their computed names. Link visible labels to the controls. In the roles matrix, include both the module and permission in each checkbox name.

| Screen | Affected controls |
|---|---|
| Businesses | 2 dropdown, 2 date unnamed |
| Roles & Permissions | 120 checkbox unnamed |
| Revenue Analytics | 2 date unnamed |
| Payment Transactions | 2 dropdown, 2 date, 1 button unnamed |
| Financial Reports | 2 date unnamed |
| Error & Exception Logs | 2 dropdown, 1 button unnamed |
| Audit Logs | 2 dropdown, 2 date, 1 button unnamed |
| API Monitoring | 2 date unnamed |
| Usage & Limits | 3 number unnamed |
| Global Platform Settings | 3 text, 1 email, 1 number, 1 textarea unnamed |
| Customer Management | 2 dropdown, 1 button unnamed |
| Business Analytics | 2 date unnamed |

### R01 · Chart resize retest

Load a populated desktop page. Resize through laptop and tablet to mobile without reloading. The values below measure extra document width in CSS pixels at the sampled viewport. For the additional chart pass the scrollbar is excluded. Zero means no document overflow. Chart containers should recalculate on resize. Keep wide tables independently scrollable.

| Screen | 1920 | 1366 | 768 | 390 | 360 |
|---|---|---|---|---|---|
| Platform Overview | 0 | 0 | 154 | 525 | 555 |
| Revenue Analytics | 0 | 0 | 154 | 525 | 555 |
| API Monitoring | 0 | 324 | 621 | 992 | 1022 |
| Business Analytics | 0 | 101 | 38 | 409 | 439 |
| Churn Analytics | 0 | 324 | 606 | 992 | 1022 |
| Geographic Analytics | 0 | 0 | 0 | 292 | 322 |
| Platform Activity Insights | 0 | 95 | 38 | 409 | 439 |

**Resize vs reload** — A loaded chart was measured at each size without navigating, then at 360 px again after 4.2 seconds and after a reload. The extra width calculation here excludes the browser scrollbar. A dash means a chart was absent at sampling.

| Screen | 1366 | 768 | 390 | 360 | 360 after wait | 360 reload |
|---|---|---|---|---|---|---|
| Platform Overview | 0 | 0 | 0 | 0 | 0 | 0 |
| Revenue Analytics | 0 | 0 | 0 | 0 | 0 | 0 |
| API Monitoring | 0 | 0 | 0 | 0 | 0 | 0 |
| Business Analytics | 0 | 0 | 0 | 0 | 0 | 0 |
| Churn Analytics | 0 | 0 | 0 | 0 | 0 | 0 |
| Geographic Analytics | 0 | 0 | 0 | 0 | 0 | 0 |
| Platform Activity Insights | 0 | 0 | 0 | 0 | 0 | 0 |

### Mobile form checks

Opened creation dialogs in Edge at 360 px without submitting cloud data. Required counts reflect native HTML constraints. Invalid counts show fields failing browser validity checks on opening. Custom validation is assessed separately by API tests.

| ID | Screen | Dialog px | Fits width | Controls | Required | Invalid on open | Internal excess px |
|---|---|---|---|---|---|---|---|
| 2 | Businesses | 332 | Yes | 10 | 8 | 8 | 0 |
| 7 | Users | 338 | Yes | 5 | 3 | 3 | 0 |
| 8 | Roles & Permissions | 332 | Yes | 2 | 2 | 2 | 0 |
| 11 | Business Categories | 360 | Yes | 5 | 1 | 1 | 0 |
| 19 | Refund Management | 360 | Yes | 3 | 3 | 3 | 0 |
| 20 | Tax Management | 360 | Yes | 5 | 4 | 1 | 0 |
| 29 | Subscription Plan Builder | 360 | Yes | 12 | 2 | 2 | 0 |
| 38 | Knowledge Base | 360 | Yes | 6 | 2 | 2 | 0 |
| 39 | Marketing & Promotions | 360 | Yes | 6 | 3 | 2 | 0 |

### Additional evidence

- **Authentication** — A separate non-admin fixture received 403 for each mapped admin GET. The branch update with a deliberately mismatched QA business ID also returned 403. The protected Super Admin role update returned 403. An attempt to create a Super Admin through the general user endpoint returned 403.
- **Session isolation** — A second signed QA session accessed the session list (200). Revocation returned 200, persisted REVOKED and the same session subsequently received 401. The control session retained 200. This check covered a single process.
- **Payment safety** — For a mock payment of 100, a refund request for 25 returned 201. Processing before approval, processing in production mode and duplicate processing each returned 409. Approval and simulated processing returned 200 with a mock reference. Rejecting a separate request also returned 200.
- **Configuration** — The usage threshold accepted 0 and 100 and rejected -10 and 150. A partial update preserved the hard-limit setting. A negative renewal window was normalized to seven days. Out-of-range pickup durations were constrained to one hour.
- **Browser interruptions** — Measurements made before the data request completed were rechecked. A local server restart and navigation timeouts were treated as environment events. The final result uses the successful repeat when available.

**Touch review** — Sub-module IDs with one or more visible controls under 24 CSS px on at least one axis at 360 px, with counts in parentheses. 1 (1), 2 (1), 3 (1), 4 (20), 8 (120), 14 (4), 15 (4), 32 (3), 34 (10), 44 (1), 46 (2), 48 (1), 51 (1). Review spacing and tap areas before treating small icons or checkboxes as defects.

## Retest order

1. Repeat D01–D11 on isolated records. Confirm invalid input leaves both records and audit results correct.
2. Retest V01 using keyboard focus and the Edge accessibility tree. Repeat R01 on populated charts after screen resizing and a direct mobile load.
3. Keep the existing negative checks for invalid prices, out-of-range thresholds, invalid email, missing backup actions, empty localization, missing security events and percentage discounts above 100%. Repeat mock refund and session isolation after changes.

This V2 report records findings only. No source fixes or changes to the earlier master report were made for this run.

## Fix verification

**25 December 2026 · Supersedes the original failure status above.** A dash indicates no prior failure in that category. Security and responsive checks had no prior failures.

| ID and screen | UI/UX | Validation | Negative |
|---|---|---|---|
| 002 · Businesses | PASS · 123 named | — | — |
| 004 · Subscriptions | — | PASS · D01 | PASS · D01 |
| 006 · Support & Announcements | — | PASS · D02 | PASS · D02 |
| 008 · Roles & Permissions | PASS · 129 named | — | — |
| 011 · Business Categories | — | PASS · D03 | PASS · D03 |
| 016 · Revenue Analytics | PASS · 14 named | — | — |
| 017 · Payment Transactions | PASS · 31 named | — | — |
| 018 · Payment Gateways | — | PASS · D03 | PASS · D03 |
| 020 · Tax Management | — | PASS · D04 | PASS · D04 |
| 021 · Financial Reports | PASS · 16 named | — | — |
| 023 · Error & Exception Logs | PASS · 4 named | — | — |
| 026 · Audit Logs | PASS · 14 named | — | — |
| 027 · Backup & Recovery | — | PASS · D03, D05 | PASS · D05 |
| 028 · API Monitoring | PASS · 11 named | — | — |
| 029 · Subscription Plan Builder | — | PASS · D06 | PASS · D06 |
| 030 · Feature Management | — | PASS · D03 | PASS · D03 |
| 031 · Usage & Limits | PASS · 4 named | PASS · D03 | PASS · D03 |
| 032 · Global Platform Settings | PASS · 10 named | PASS · D03 | PASS · D03 |
| 033 · Notification Templates | — | PASS · D07 | PASS · D07 |
| 034 · Localization Management | — | PASS · D08 | PASS · D08 |
| 035 · Customer Management | PASS · 4 named | — | — |
| 036 · Feedback & Reviews | — | — | PASS · D09 |
| 038 · Knowledge Base | — | PASS · D10 | PASS · D09 |
| 039 · Marketing & Promotions | — | PASS · D11 | PASS · D02, D09 |
| 040 · Business Analytics | PASS · 12 named | — | — |
| 046 · WhatsApp & SMS Engine | — | PASS · D03 | PASS · D03 |
| 048 · Store Pickup Monitor | — | PASS · D03 | PASS · D03 |
| 051 · AI Assistant Monitor | — | PASS · D03 | PASS · D03 |

### Evidence

- **V01** — Edge at 390 × 844. Checked the accessibility tree on all 12 affected pages. All 372 sampled controls had names. The role matrix includes 120 checkboxes with module and permission names. No images were captured.
- **D01–D02** — Zero-day trial extension returned 422 with unchanged expiry. Invalid announcement and campaign dates returned 422. Valid dates saved.
- **D03** — Text false returned 422 across all ten affected settings. Real boolean values remained usable. The mock gateway was toggled off and back on in the emulator.
- **D04–D05** — Invalid calendar dates, a blank tax rate, unsupported frequency, incorrect flag type and out-of-range retention were rejected. Explicit zero tax passed. The last valid backup schedule remained unchanged.
- **D06–D08** — Plan edit limits now match creation rules. Zero validity, negative branches, fractional employees and null customer limits were rejected. Empty template subject or body failed validation. A valid update succeeded. Unsupported currency was rejected and INR remained stored.
- **D09–D11** — Missing review, article and promotion IDs returned 404 with zero audit rows for the missing target. Blank article fields were rejected. A title-only edit preserved content. Reversed promotion dates and unrecognized discount types returned 422.
- **Regression** — [QA script](scripts/qa-super-admin.mjs) passed 105 route requests using demo-vv-qa Firebase Auth and Data Connect emulators. The suite also checked session isolation, simulated refunds and revenue accounting. ESLint and source diff whitespace checks passed. No live payment, real tenant change or Vegetables owner action was performed.
