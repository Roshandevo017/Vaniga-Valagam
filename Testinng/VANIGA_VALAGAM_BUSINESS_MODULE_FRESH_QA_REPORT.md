# Vaniga Valagam | Fresh Business Owner QA

## Cycle opening | 2026-12-24

This append-only report covers Business Owner operations and internal Online Shop Management. Each dated update supersedes earlier counts while preserving the original observations. Use the latest entry for each test ID.

### Project summary

0 of 26 modules started or completed. No module inventories supplied yet. Zero sub-modules registered and zero category results recorded. Total sub-module count and coverage percentage remain unknown. No earlier QA results carried forward.

### Environment and blockers

Microsoft Edge 159.0.4402.78 opened http://localhost:8080/login in an isolated InPrivate session. Browser automation confirmed HTTP 200, document ready, one form and a password input. This setup check carries no module credit. Manual Business Owner login confirmation and the MOD-01 prompt are pending. No authenticated tests, physical device checks or viewport simulations performed.

### Module coverage at opening

| Module | Name | Sub-modules | TC-01 | TC-02 | TC-03 | TC-04 | TC-05 |
|---|---|---|---|---|---|---|---|
| MOD-01 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-02 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-03 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-04 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-05 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-06 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-07 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-08 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-09 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-10 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-11 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-12 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-13 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-14 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-15 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-16 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-17 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-18 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-19 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-20 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-21 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-22 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-23 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-24 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-25 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| MOD-26 | Pending prompt | Unknown | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |

### Sub-module coverage and test cases

No cases executed. Append one matrix row per supplied sub-module with all five statuses and linked case IDs. Keep partial coverage explicit. Use the case fields and method labels in section 8 below.

### Bug register and retests

No defects recorded. No retests performed.

### Database and cleanup

Cloud integration, reads, writes, constraints and persistence remain untested. No QA records created, updated or deleted. No cleanup pending.

### Screenshot index

No screenshots captured. Store verified, privacy-safe evidence under VANIGA_VALAGAM_FRESH_QA_EVIDENCE/ by module, sub-module and case.

### Completion

Cycle open. Final assessment pending all 26 modules.

---

## Standing instructions supplied for this cycle

The following text governs subsequent entries and does not describe executed tests.

# VANIGA VALAGAM — GLOBAL BUSINESS QA INSTRUCTION
## Fresh QA Cycle | 26 Main Modules | 5 Testing Categories

You are conducting a completely new Business Module QA cycle for the Vaniga Valagam project.

This document establishes the permanent common testing instructions for all 26 Business Main Modules.

Apply these instructions to every subsequent module-specific QA prompt (MOD-01 to MOD-26).

Do not repeat these global instructions in individual module prompts.

---

## 1. TESTING SCOPE

Test all 26 Business Owner Main Modules and every sub-module, tab, page, modal, form and internal workflow belonging to them.

Include:
- Business Owner dashboard.
- Internal business operations.
- Internal Online Shop Management.
- All business-related modules and sub-modules.

Strictly exclude:
- Super Admin dashboard and modules.
- Super Admin APIs and workflows.
- Public customer-facing storefront.
- Public customer registration and login.
- Public customer APIs.

Do not accidentally test excluded functionality through shared navigation or links.

## 2. FIVE MANDATORY TESTING CATEGORIES

Every sub-module must independently undergo all five categories.

### TC-01 — UI/UX AND DESIGN TESTING
Inspect:
- Overall design and visual consistency.
- Layout, spacing, padding and margins.
- Typography and readability.
- Colors and contrast.
- Icons and buttons.
- Navigation and sidebar.
- Cards, tables and data presentation.
- Dropdowns and modals.
- Alignment and overlapping elements.
- Broken or missing components.
- Horizontal and vertical overflow.
- Loading, empty and error states.
- Actual Microsoft Edge rendering.

Capture genuine screenshots.

### TC-02 — FORM VALIDATION TESTING
Inspect all applicable forms:
- Required fields.
- Empty fields.
- Invalid formats.
- Minimum and maximum lengths.
- Numeric boundaries.
- Email and phone formats.
- Date validation.
- Duplicate values.
- Invalid characters.
- Conditional fields.
- Dropdown validation.
- Field-level errors.
- Server-side validation.
- Error message accuracy.

Where a form performs a database write, execute the operation only under the database safety rules in Section 7.

### TC-03 — SECURITY TESTING
Inspect:
- Authentication.
- Session management.
- Protected routes.
- Role-based permissions.
- Unauthorized access.
- Direct URL access.
- API authorization.
- Input sanitization.
- XSS risks.
- SQL injection risks.
- CSRF protections where applicable.
- Sensitive data exposure.
- Browser storage security.
- Error message information leakage.
- Insecure access-control patterns.

Use safe, non-destructive testing techniques.

### TC-04 — NEGATIVE TESTING
Inspect:
- Missing values.
- Invalid input.
- Boundary values.
- Invalid identifiers.
- Unauthorized requests.
- Invalid routes.
- Expired sessions.
- Duplicate requests.
- Empty search results.
- Network failure handling.
- API failure handling.
- Unexpected server responses.
- Invalid workflow transitions.
- Error recovery.

Do not intentionally damage business data.

### TC-05 — RESPONSIVE DESIGN AND DEVICE COMPATIBILITY

Test every sub-module at these viewport sizes:

| Device category | Resolution |
|---|---|
| Desktop | 1920 × 1080 |
| Laptop | 1366 × 768 |
| Tablet | 768 × 1024 |
| Mobile | 390 × 844 |
| Small mobile | 360 × 800 |

Inspect:
- Navigation and sidebar behaviour.
- Mobile menu.
- Tables and scrolling.
- Cards and grids.
- Forms and inputs.
- Buttons and touch target sizes.
- Modals and dropdowns.
- Text wrapping.
- Horizontal overflow.
- Content clipping.
- Responsive consistency.

Record viewport simulation separately from physical-device testing.

## 3. MICROSOFT EDGE BROWSER REQUIREMENT

Use actual Microsoft Edge browser automation.

Do not report Chrome results as Edge results.

Open the existing application login page.

Pause and allow me to manually log in using my existing Business Owner account.

Never request, copy, store or expose login credentials.

Start authenticated testing only after I confirm login.

If actual Edge automation is unavailable:
- Report the exact limitation.
- Do not falsely claim Edge testing.
- Do not silently substitute another browser.

## 4. MODULE-BY-MODULE TESTING

There are 26 Main Modules.

Every module has its own module-specific prompt.

Follow the exact sub-module inventory provided in each prompt.

For every sub-module:
- Execute all five testing categories independently.
- Inspect every relevant tab and internal page.
- Inspect applicable forms and workflows.
- Capture genuine evidence.
- Record all defects.
- Do not skip categories because a component is shared with another module.

Do not mark a sub-module complete until all five categories have a recorded status.

## 5. BUSINESS OWNER REAL-WORLD WORKFLOW TESTING

Test the application as an actual Business Owner would use it.

Examples:
- Add and view records.
- Edit and verify saved changes.
- Delete permitted test records.
- Verify validation messages.
- Verify database persistence.
- Refresh pages and confirm saved data.
- Verify error handling.
- Verify correct UI updates after operations.

Use the actual application interface wherever possible.

Do not bypass application permissions or business rules merely to obtain a PASS result.

## 6. EXISTING CLOUD DATABASE

Use the existing Vaniga Valagam Cloud Database and its existing Firebase/Data Connect and Cloud SQL PostgreSQL integration.

Do not create a replacement database or change the existing database configuration.

Database testing must verify:
- Application-to-database integration.
- Data persistence.
- CREATE operation.
- READ operation.
- UPDATE operation.
- DELETE operation.
- Validation and constraints.
- Referential integrity.
- Duplicate handling.
- Error handling.
- Database consistency after refresh.

## 7. PRODUCTION DATABASE CRUD SAFETY

The user has explicitly authorized testing against the existing Cloud Database.

This authorization does not mean unrestricted modification of production business data.

Follow these rules:

### CREATE
- Create only clearly identifiable QA test records.
- Use a unique identifier/prefix such as `VV_QA_TEST_`.
- Confirm the record is a test record.
- Never create fake real-world transactions or trigger external side effects.

### READ
- Read existing records only as necessary.
- Do not expose personal, financial or confidential information in screenshots or reports.
- Use masked or minimum necessary data in evidence.

### UPDATE
- Update only test records created by the current QA run.
- Never update existing real business records.
- Record the original test values and updated values.

### DELETE
- Delete only test records created by the current QA run.
- Verify the exact record identity before deletion.
- Never delete existing business records.
- Confirm deletion and verify the resulting application state.

### RELATIONSHIPS AND CASCADE SAFETY
Before creating, updating or deleting records:
- Inspect foreign-key relationships.
- Inspect cascade delete behaviour.
- Inspect triggers and side effects where discoverable.
- Identify linked records.
- Avoid irreversible changes.
- Do not modify existing linked production records.

### HIGH-RISK OPERATIONS
Do not trigger real:
- Payments or refunds.
- Bank transactions.
- GST filings.
- E-invoices or e-way bills.
- Customer notifications.
- SMS, WhatsApp or emails.
- Push notifications.
- Storefront publication.
- Subscription charges.
- Payroll payments.
- External integrations with real side effects.

These workflows require separate explicit approval and a safe test mechanism.

If a workflow cannot be safely tested against production, mark it BLOCKED and explain why.

### CLEANUP
At the end of each module:
- Identify all test records created by that module.
- Delete only those exact test records when safe.
- Verify cleanup.
- Report records that could not be safely removed.
- Never perform broad or unfiltered deletion.

Never run database migrations or schema modifications.

## 8. TESTING EVIDENCE

Every individual test must include:

- Unique Test Case ID.
- Main Module ID.
- Main Module Name.
- Sub-module ID.
- Sub-module Name.
- Testing Category.
- Testing Method.
- Test Scenario.
- Expected Result.
- Actual Result.
- Status.
- Severity.
- Screenshot Evidence Path.
- Reproduction Steps.
- Bug ID.
- Root Cause, if confirmed.
- Recommended Fix.
- Retest Status.

Allowed statuses:

- PASS
- FAIL
- BLOCKED
- NOT TESTED
- N/A

Never report PASS without genuine evidence.

Distinguish:
- LIVE EDGE BROWSER TEST
- VISUAL TEST
- FORM VALIDATION TEST
- SECURITY TEST
- NEGATIVE TEST
- VIEWPORT SIMULATION
- DATABASE CRUD TEST
- DATABASE READ-ONLY TEST

Source-code inspection alone cannot count as live browser testing.

## 9. SINGLE MASTER QA REPORT

Create one new report:

`VANIGA_VALAGAM_BUSINESS_MODULE_FRESH_QA_REPORT.md`

This is the only consolidated report for this fresh 26-module QA cycle.

All module prompts must append their results to this same file.

Never create separate module reports.

Never overwrite existing entries in this new report.

Maintain:
- Project QA summary.
- Module-wise coverage.
- Sub-module-wise coverage.
- Five-category testing matrix.
- Test case details.
- Bug register.
- Database CRUD results.
- Test-record cleanup status.
- Screenshot references.
- Remaining blockers.
- Final QA completion summary.

Evidence folder:

`VANIGA_VALAGAM_FRESH_QA_EVIDENCE/`

Organize screenshots by module, sub-module and test case.

Use genuine screenshots only. Do not invent screenshot paths.

## 10. DEFECT MANAGEMENT

For every failure:
- Assign a unique Bug ID.
- Record severity.
- Record reproduction steps.
- Record actual and expected results.
- Identify root cause only when evidence supports it.
- Suggest a recommended fix.
- Record retest status.

Avoid duplicate bug entries.

Do not modify source code to fix bugs during the QA cycle.

Fixing defects will be a separate approved phase.

## 11. STRICT PROJECT SAFETY

During QA:
- Do not modify source code.
- Do not modify configuration.
- Do not change authentication settings.
- Do not change database schema.
- Do not deploy.
- Do not run migrations.
- Do not modify infrastructure.
- Do not alter business settings.
- Do not change real business records.
- Do not trigger external financial or communication side effects.

## 12. GLOBAL COMPLETION REQUIREMENT

The complete QA cycle contains:

26 Main Modules × all identified sub-modules × 5 testing categories.

Maintain exact coverage counts.

Every applicable category must have a genuine recorded result.

BLOCKED, NOT TESTED and N/A must remain visible in the coverage matrix.

Never claim 100% completion while applicable testing remains pending.

After each module prompt:
- Update the single master report.
- Provide the module completion summary.
- Report outstanding defects and blockers.
- Wait for the next module prompt.

Do not automatically skip ahead to another module.

## FINAL INSTRUCTION

This Global QA Instruction is the permanent common baseline for MOD-01 to MOD-26.

Individual module prompts will specify only:
- Module ID and name.
- Route.
- Sub-module IDs and names.
- Module-specific tabs and workflows.
- Module-specific test scenarios.

Apply this entire global instruction automatically to every module prompt without requiring it to be repeated.

---

## Module execution log

### MOD-01 · Business Dashboard · SUB-001 · Complete Business Owner Dashboard

**24 December 2026 · /dashboard · Open with defects and coverage gaps**

Business Owner login confirmed by the user. Microsoft Edge 159.0.4402.78 InPrivate on localhost:8080. Project coverage is 1 of 26 modules exercised, 0 closed, 25 awaiting prompts. One sub-module registered. All five categories have observations. The final sub-module denominator is unknown.

| Scope | TC-01 design | TC-02 validation | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| MOD-01 / SUB-001 | FAIL · B01, X02 NOT TESTED | FAIL · B02, X01 N/A | BLOCKED · C01–04 passed, C05–06 blocked | FAIL · B02, B03 | FAIL · B04 |

46 cases comprise 37 PASS, 5 FAIL, 2 BLOCKED, 1 NOT TESTED and 1 N/A. Four distinct bugs. Cross-category checks share observations where noted. Failure takes precedence in the matrix. No fixes or fix retests.

#### Live inventory

- The header and sidebar include workspace search, branch context, language, notifications, POS, appearance, logout, assistant and 26 navigation links. Only dashboard-local controls and navigation presentation were exercised. The six visible keyboard-focusable main links target POS, reports twice, customers, inventory and products. Destination workflows, global settings, assistant calls, notification actions and logout were excluded to preserve scope and session.
- Eight date presets, optional From and To dates, dashboard branch and category selectors, Refresh, loading and error views. No separate dashboard record form, recent activity feed, transaction list or standalone dashboard search found. Absence alone is not a defect.
- Sales Trends area chart, Revenue Summary with orders, tax, estimated costs, gross profit, expenses and P&L link. Commercial Pulse shows purchases, expenses, customers and loyalty. Inventory Health shows available units, SKU count and reorder badge. Operational Alerts lists up to three low-stock items.
- Product Performance table with product, units and revenue, Branch Performance and Top Products by Revenue plots. Each plot produced SVG marks and labels. Tooltip checks used synthetic DOM pointer movement in Edge after ordinary automated hover was inconclusive in the background window. Screenshots omit sensitive plotted values and tooltips.
- Desktop and laptop use multi-column cards. Tablet and phone layouts stack the sections. All five rendered six section headings. Presets measured 30 px tall at larger widths and 44 px on phones. Phone subtitle text exceeded its clipped container by 13 and 43 px respectively. The full heading remained visible. During background resizing chart widths briefly reflected the preceding viewport. After forced paint all five fit, also confirmed by reloading at 360. No persistent page overflow established. Viewport simulation only, no physical devices.

#### Case register and evidence

Every row inherits MOD-01 Business Dashboard and SUB-001 Complete Business Owner Dashboard. The case ID is the row key prefixed with MOD-01-SUB-001-. Each scenario gives the reproduction steps from the signed-in dashboard unless specified. Category numbers use the TC- prefix. All browser runs used live Edge. VIS means visual test, FORM form validation, SEC security, NEG negative, VP viewport simulation and DB database read-only test through the application. API-only observations have no screen capture. Linked PNGs are genuine Edge captures with temporary privacy masking of values, identifiers, image content, chart series and some labels. Blank selectors and hidden marks in evidence reflect masking. DOM and status checks occurred outside masking. Evidence for H01–03 shows chart locations, not tooltip contents.

| Key | TC · method | Component and steps | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| D01 | 01 · VIS | Open /dashboard as owner and scroll through every section | All sections, chart labels and table render | Six headings, three plotted charts, three table columns and six focusable shortcuts. Destinations matched inventory | PASS | — | [initial](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/D01/D01_initial.png) |
| D02 | 01 · DB | Click Refresh and compare product table with prior state | Loading feedback then consistent results | Refresh disabled while pending. Table matched after 4193 ms | PASS | — | [loading](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/D02/D02_loading.png) [refresh](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/D02/D02_refresh.png) |
| F01 | 02 · FORM | Choose Today | Both dates equal local today | 24 Dec 2026 in both fields with empty sales state | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F01/F01_state.png) |
| F02 | 02 · FORM | From Today set start to 1 Jan 2099 | Block start after end and explain | Both fields valid, HTTP 200 and empty sales instead of validation | FAIL | B02 | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F02/F02_state.png) |
| F03 | 02 · FORM | Set end to 1 Jan 2099 as well | Equal dates accepted with empty sales | Both dates valid, no sales charts and empty row | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F03/F03_state.png) |
| F04 | 02 · FORM | Clear end date | Open upper bound accepted | Start retained and no validation error | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F04/F04_state.png) |
| F05 | 02 · FORM | Choose All Time | Clear both dates | Both blank and all three charts returned | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F05/F05_state.png) |
| F06 | 02 · FORM | Choose first specific category | Selected option and product table update | First category selected and fewer product rows. Totals checked separately in A01 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F06/F06_state.png) |
| F07 | 02 · FORM | Restore all categories | Restore original products | Default selection and baseline row count returned | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F07/F07_state.png) |
| F08 | 02 · FORM | Choose all authorized branches in dashboard filter | Selection accepted within session scope | Index zero retained and widgets loaded. Only one specific option available | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F08/F08_state.png) |
| F09 | 02 · FORM | Reselect specific authorized branch | Selection retained | Original selection restored and all charts rendered | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/F09/F09_state.png) |
| A01 | 01 · DB | Choose first category and compare daily and branch sums to sales total on same response | Each net sales sum agrees within 0.01 | Both comparisons false. Product row count agreed | FAIL | B01 | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/A01/A01_state.png) |
| A02 | 01 · DB | Clear category and repeat reconciliation | Both sums agree | Both comparisons true before selection and after reset | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/A02/A02_state.png) |
| C01 | 03 · SEC | Open /dashboard in fresh isolated Edge context | Login redirect without business content | /login with unauthenticated reason, password field and no dashboard table | PASS | — | [login](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/C01/C01_login.png) |
| C02 | 03 · SEC | Refresh signed-in dashboard and inspect response role and console | Owner access and no security errors | BUSINESS_OWNER, one HTTP 200, zero observed console errors or security log entries during refresh | PASS | — | [owner](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/C02/C02_owner.png) |
| C03 | 03 · SEC | GET /api/v1/dashboard with credentials omitted | 401 with no sales payload | 401 UNAUTHORIZED without sales or stack detail | PASS | — | None |
| C04 | 03 · SEC | GET dashboard API with branchId=VV_QA_TEST_INVALID | Reject invalid scope | 403 FORBIDDEN without sales or stack detail | PASS | — | None |
| C05 | 03 · SEC | Verify alternate tenant and restricted role visibility | Independent authorized fixtures required | Only current owner context available. No other business accessed | BLOCKED | — | None |
| C06 | 03 · SEC | Observe actual session expiry and reauthentication | Expired session cannot read data | No natural expiry observed. No auth changes. Simulated response covered separately | BLOCKED | — | None |
| S01 | 04 · NEG | Open workspace search and enter VV_QA_TEST_NO_MATCH_888 | No destination or unintended navigation | No matching authorized workspace destinations shown | PASS | — | [empty](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/S01/S01_empty.png) |
| N01 | 04 · NEG | GET /dashboard/vv-qa-nonexistent in Edge | Unknown route rejected | HTTP 404 | PASS | — | None |
| N02 | 04 · NEG | GET dashboard API with fromDate=invalid | 400 validation error | HTTP 200 success with sales payload | FAIL | B02 | None |
| N03 | 04 · NEG | Request /dashboard without credentials and follow redirect | Login page only | HTTP 200 at /login after redirect. See independent C01 capture | PASS | — | None |
| N04 | 04 · NEG | Use invalid branch sentinel as in C04 | No fallback to unrestricted data | 403 and no sales data | PASS | — | None |
| Nserver | 04 · NEG | Simulate 503 on Refresh then Retry | Error and recovery | Simulated service error and Retry shown, three charts restored | PASS | — | [error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nserver/Nserver_error.png) [retry](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nserver/Nserver_retry.png) |
| Noffline | 04 · NEG | Simulate disconnected dashboard request then Retry | Recoverable network error | Failed to fetch and Retry shown, charts restored | PASS | — | [error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Noffline/Noffline_error.png) [retry](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Noffline/Noffline_retry.png) |
| Nbad | 04 · NEG | Simulate HTTP 200 with non-JSON body then Retry | Graceful fallback | Generic load error and Retry shown, charts restored | PASS | — | [error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nbad/Nbad_error.png) [retry](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nbad/Nbad_retry.png) |
| Nexpired | 04 · NEG | Simulate 401 on widget refresh then restore live API | Hide metrics and indicate auth failure | Authentication required and Retry shown, table removed, live retry recovered | PASS | — | [error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nexpired/Nexpired_error.png) [retry](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nexpired/Nexpired_retry.png) |
| Nmissing | 04 · NEG | Simulate HTTP 200 with success true and empty data object | Explicit unavailable state instead of fabricated values | Partial dashboard, default revenue and no error or Retry. Real Refresh recovered | FAIL | B03 | [error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nmissing/Nmissing_error.png) [retry](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/Nmissing/Nmissing_retry.png) |
| P08 | 04 · NEG | Quickly select Today, 7 Days, All Time | Latest range wins | Blank dates, all charts and reconciled totals returned | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/P08/P08_state.png) |
| X01 | 02 · FORM | Check dashboard for standalone record-entry forms | Only test existing forms | Filter controls and workspace search only | N/A | — | None |
| X02 | 01 · VIS | Compare after another module changes data | Verify propagation of a permitted change | No upstream test change in this module | NOT TESTED | — | None |
| P02 | 02 · FORM | Choose Yesterday | Inclusive local range | Fields matched 23 Dec 2026 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/P02/P02_state.png) |
| P03 | 02 · FORM | Choose 7 Days | Inclusive local range | Fields matched 18–24 Dec 2026 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/P03/P03_state.png) |
| P04 | 02 · FORM | Choose 30 Days | Inclusive local range | Fields matched 25 Nov–24 Dec 2026 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/P04/P04_state.png) |
| P05 | 02 · FORM | Choose This Month | Inclusive local range | Fields matched 1–24 Dec 2026 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/P05/P05_state.png) |
| P06 | 02 · FORM | Choose Last Month | Inclusive local range | Fields matched 1–30 Nov 2026 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/P06/P06_state.png) |
| P07 | 02 · FORM | Choose This Year | Inclusive local range | Fields matched 1 Jan–24 Dec 2026 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/P07/P07_state.png) |
| H01 | 01 · VIS | Hover Sales Trends plot | Show populated tooltip | Edge DOM mouse events produced visible nonempty tooltip after repaint | PASS | — | [chart](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/H01/H01_chart.png) |
| H02 | 01 · VIS | Hover Branch Performance plot | Show populated tooltip | Edge DOM mouse events produced visible nonempty tooltip after repaint | PASS | — | [chart](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/H02/H02_chart.png) |
| H03 | 01 · VIS | Hover Top Products by Revenue plot | Show populated tooltip | Edge DOM mouse events produced visible nonempty tooltip after repaint | PASS | — | [chart](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/H03/H03_chart.png) |
| R1920 | 05 · VP | Render 1920 × 1080, inspect controls, scroll and check navigation | Fit width and keep controls accessible | Charts 863/513/513px, table 795px. Sidebar visible. No page overflow after paint | PASS | — | [painted](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R1920/R1920_painted.png) |
| R1366 | 05 · VP | Render 1366 × 768, inspect controls, scroll and check navigation | Fit width and keep controls accessible | Charts 609/355/355px, table 572px. Sidebar visible. No page overflow after paint | PASS | — | [painted](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R1366/R1366_painted.png) |
| R768 | 05 · VP | Render 768 × 1024, inspect controls, scroll and check navigation | Fit width and keep controls accessible | Charts 665/665/665px, table 713px. 26-link drawer opened and closed. No page overflow after paint | PASS | — | [painted](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R768/R768_painted.png) [drawer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R768/R768_drawer.png) |
| R390 | 05 · VP | Render 390 × 844, inspect controls, scroll and check navigation | Fit width and keep controls accessible | Charts 301/301/301px, table 341px. 26-link drawer opened and closed. No page overflow after paint | PASS | — | [painted](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R390/R390_painted.png) [drawer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R390/R390_drawer.png) |
| R360 | 05 · VP | Render 360 × 800, inspect controls, scroll and check navigation | Fit width and keep controls accessible | Charts 271/271/271px, table 311px. 26-link drawer opened and closed. Assistant intercepted Category arrow location | FAIL | B04 | [painted](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R360/R360_painted.png) [drawer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R360/R360_drawer.png) [filter](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R360/R360_filter.png) [reload](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-01/SUB-001/R360/R360_reload.png) |

#### Bug register

Each failed case inherits severity, cause, recommendation and retest status from its bug. Other cases have no assigned defect, severity, root cause, fix or retest. All four defects remain open and retest is NOT TESTED.

| ID | Severity · cases | Finding and cause | Recommended fix |
|---|---|---|---|
| B01 | High · A01 | Category selection changes summary sales but daily and branch totals still include other categories. In src/lib/reports/service.js around lines 240–291, the filtered item loop feeds net sales while the chart loop uses whole filtered orders. Both sums reconciled again on reset. | Aggregate selected item net amounts by order date and branch using the same returns and rounding rules. Add reconciliation tests with mixed baskets. |
| B02 | Medium · F02, N02 | Reversed dates display a plausible empty report. Malformed API dates also succeed. MainDashboardClient.jsx sets each field independently, route.js passes raw dates and reports/service.js parses without validating order or calendar validity. | Validate both bounds in the UI and API. Preserve valid open-ended filters, show an inline error and reject invalid requests with 400. |
| B03 | Medium · Nmissing | Simulated incomplete success data hides widgets and leaves misleading defaults. normalizeDashboardPayload accepts an empty object and MainDashboardClient.jsx falls back to zero for absent revenue. No genuine outage inferred. | Check response shape and visibility before rendering. Distinguish missing data from true zeros and offer Retry. |
| B04 | Medium · R360 | At scroll top on 360 × 800 the floating assistant overlaps Category. Hit testing 16 px inside the right edge at mid-height returned Open Business AI Assistant. Other parts remain usable. | Reposition or collapse the launcher near controls. Test select hit targets at narrow widths and on scroll. |

#### Data flow, safety and remaining coverage

GET /api/v1/dashboard accepts fromDate, toDate, branchId and categoryId. The server page checks session and path access. The API checks session and business context. getMainDashboardData resolves branch scope, computes visibility and calls generateBusinessReports using the session business. The Firebase Admin Data Connect helper executes GetAllReportData. Source and dataconnect/schema/schema.gql map the query to online_shops, branches, product_categories, products, customers, suppliers, sale_orders, sale_items, sale_payments, purchase_orders, expenses, inventory_items and stock_movements. This is a source trace, not direct database telemetry. No public storefront requests were issued by QA.

The query loads business-scoped collections before most range, branch and category filtering in JavaScript. Sales exclude cancelled orders. Date bounds use UTC, while presets use local calendar dates. Product ranking returns up to eight rows and charts up to six. Review query pushdown and local-day boundaries with controlled fixtures. Initial resource timing showed one status-zero entry followed by HTTP 200 in 5204 ms. A manual Refresh produced one successful dashboard response. No duplicate completed query was established. Database plans, row counts and direct SQL reconciliation were unavailable.

READ passed at the application layer for owner retrieval and refresh stability. A01 failed aggregation consistency. CREATE, UPDATE and DELETE are N/A for this dashboard. No records created, edited, deleted or left for cleanup. No configuration, authentication, schema, infrastructure or source edits. Simulated failures applied only to the dashboard request in the test tab and were removed before recovery. Original filter choices restored.

C05 and C06 remain blocked. The 401 simulation checks presentation only. The invalid branch check does not establish tenant isolation. X02 requires a future safe upstream change. Browser storage secrets were not read, no exploit probes were run and no independent audit of storage, CSRF or sanitization is claimed. Full notification and shortcut destination behaviour remains outside this dashboard run. No physical-device result or production database performance guarantee. MOD-01 remains open. MOD-02 has not started.


### MOD-02 · Staff Workspace & Protected Shell

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

2 of 26 modules exercised, 0 closed, 24 awaiting prompts. Three sub-modules registered so far. All 10 MOD-02 category cells have a status. MOD-02 has 62 cases, comprising 46 PASS, 5 FAIL, 8 BLOCKED, 1 NOT TESTED and 2 N/A. Cycle totals are 108 cases with 83 PASS, 10 FAIL, 10 BLOCKED, 2 NOT TESTED and 3 N/A. Five distinct open bugs across both modules.

| Sub-module | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-002 Staff Workspace | FAIL B01 | FAIL B02 · W18 N/A | BLOCKED W14, W20 | FAIL B03 · W17, W22 BLOCKED | FAIL B04 |
| SUB-003 Protected Shell | PASS for observed shell | FAIL B05 · L20 N/A, L21 BLOCKED | BLOCKED L16–17 | BLOCKED L22 · L24 NOT TESTED | PASS for tested layouts |

Each row inherits MOD-02 Staff Workspace & Protected Shell and its section's sub-module ID and name. Prefix row IDs with MOD-02-SUB-002- or MOD-02-SUB-003- respectively. TC numbers use the TC- prefix. VIS denotes visual test, FORM form validation, SEC security, NEG negative, VP viewport simulation, DB database read-only via application. Executed cases used live Microsoft Edge. Signed-in dashboard or workspace at localhost:8080 is the starting point unless noted. Simulations changed only matching requests in the Edge tab. No real outage inferred. Defect details apply to linked failed cases only. All other rows have no bug, severity, cause, fix or retest assigned.

Only linked captures count as evidence. The 36 references point to genuine PNGs with temporary privacy masks over identity, business data, selections, labels and plotted values. Measurements and comparisons used DOM or response observations without recording business values. None means no separate screenshot. Preliminary captures during a route transition are excluded, especially the first mobile workspace series and Noffline_mock, N200_mock and N11_restored. The five verified workspace captures had the route and heading checked before and after capture. Shell captures cover both main routes. No physical-device results.

#### SUB-002 · Staff Workspace · /dashboard/workspace

31 cases with 22 PASS, 4 FAIL, 4 BLOCKED and 1 N/A. The only nested route file is src/app/dashboard/workspace/page.jsx. The landing page supplies a staff title and branch subtitle to ProtectedShell and renders MainDashboardClient. Owner view includes eight range presets, two dates, branch and category filters, Refresh, Sales Trends, revenue and profit, Commercial Pulse, inventory, low-stock alerts, product table and branch and product charts. Six shortcuts lead to POS, reports twice, customers, inventory and products. Staff tasks, activity feed, profile editor, private settings, separate workspace search and a distinct task API were not present. The shell supplies identity, alerts and search. A staff-specific rendering remains unverified.

| ID | TC · method | Component and reproduction | Expected | Actual | Status | Bug | Capture |
|---|---|---|---|---|---|---|---|
| W01 | 01 · VIS | Open /dashboard/workspace directly as owner and scroll | Staff Workspace header, operational cards, links and table | One shell, six links, three charts and one table rendered | PASS | — | [initial](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W01/W01_initial.png) |
| W02 | 02 · FORM | Select Today | Same local date at both ends | Both 24 Dec 2026 with empty sales | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W02/W02_state.png) |
| W03 | 02 · FORM | Keep Today end and set start to 1 Jan 2099 | Reject reversed range | Both fields valid and HTTP 200 with empty sales | FAIL | B02 | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W03/W03_state.png) |
| W04 | 02 · FORM | Set both dates to 1 Jan 2099 | Allow equal dates, show empty results | Empty sales presentation with no charts | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W04/W04_state.png) |
| W05 | 02 · FORM | Choose All Time | Clear dates and restore plots | Both dates cleared and three charts returned | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W05/W05_state.png) |
| W06 | 01 · DB | Select first category and sum net sales by day and by branch in the same API response | Both totals match net sales to 0.01 | Neither matched. Product row count changed | FAIL | B01 | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W06/W06_state.png) |
| W07 | 02 · FORM | Clear category | Restore products | Default selection and original table size returned | PASS | — | None |
| W08 | 02 · FORM | Choose all authorized branches in report filter | Accept selection without session switch | Option zero retained and charts present | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W08/W08_state.png) |
| W09 | 02 · FORM | Restore original report branch | Original selection and data | Original index and charts restored | PASS | — | None |
| W10 | 04 · NEG | Rapidly cycle Yesterday, 7 Days, 30 Days, This Month, Last Month, This Year, All Time | Correct local dates and last selection wins | 23 Dec, 18 Dec, 25 Nov, 1 Dec, 1 Nov and 1 Jan starts respectively. Last Month ended 30 Nov. All Time cleared both fields | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W10/W10_state.png) |
| W11 | 03 · SEC | Request workspace URL with credentials omitted | No internal page | Followed redirect to login with next=/dashboard/workspace | PASS | — | None |
| W12 | 03 · SEC | GET /api/v1/dashboard without credentials | Reject request | 401 UNAUTHORIZED | PASS | — | None |
| W13 | 03 · DB | Read dashboard data with owner session | Owner visibility and scoped data | HTTP 200 and BUSINESS_OWNER visibility in W06 | PASS | — | None |
| W14 | 03 · SEC | Verify lower-role and other-business separation | Distinct authorized test contexts | Only owner session available | BLOCKED | — | None |
| W15 | 04 · NEG | GET /dashboard/workspace/vv-qa-unknown | Reject unknown page | 404 | PASS | — | None |
| W16 | 04 · NEG | Open workspace without session and check recovery destination | Retain workspace return path | W11 redirect preserved exact path | PASS | — | None |
| W17 | 04 · NEG | Load simulated expired dashboard API on Refresh | Recover without revealing new data | 401 triggered route change to dashboard while real cookie remained valid. Cannot infer real expiry | BLOCKED | — | None |
| W18 | 02 · FORM | Check for staff profile, preference or task forms | Only exercise present controls | No such forms in route | N/A | — | None |
| N503 | 04 · NEG | Simulate dashboard 503 then Retry | Error and recovery | Alert and Retry, then table and charts restored | PASS | — | [mock](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/N503/N503_mock.png) |
| Noffline | 04 · NEG | Disconnect only dashboard request then Retry | Graceful error and recovery | Alert and Retry, live data recovered | PASS | — | [workspace](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/Noffline/Noffline_workspace.png) |
| N200 | 04 · NEG | Return success true with empty data object | Explain unavailable widgets | No error or Retry, missing charts and table. Refresh recovered | FAIL | B03 | [workspace](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/N200/N200_workspace.png) |
| N11 | 01 · VIS | Restore live GET and refresh workspace | Data and active navigation persist | Three plots and table restored. Reload retained workspace active link | PASS | — | [workspace](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/N11/N11_workspace.png) |
| W19 | 04 · NEG | Open Dashboard via sidebar then Back and Forward | Restore each route | Workspace returned on Back, dashboard on Forward | PASS | — | None |
| W20 | 03 · SEC | Verify real expired or revoked session | Reject invalid session | No naturally expired session during run | BLOCKED | — | None |
| W21 | 04 · NEG | Request dashboard data with branchId=VV_QA_TEST_INVALID from workspace | Reject invalid filter | 403 FORBIDDEN | PASS | — | None |
| W22 | 04 · NEG | Simulate missing business on workspace boot | Prevent unscoped read | No safe missing-context fixture | BLOCKED | — | None |
| W1920 | 05 · VP | Render workspace at 1920 × 1080, inspect controls and grid | Cards, plots, table and filters fit and remain usable | Charts 863/513/513 px, table 795 px, presets 30 px tall. No page overflow | PASS | — | [verified](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W1920/W1920_verified.png) |
| W1366 | 05 · VP | Render workspace at 1366 × 768, inspect controls and grid | Cards, plots, table and filters fit and remain usable | Charts 609/355/355 px, table 572 px, presets 30 px tall. No page overflow | PASS | — | [verified](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W1366/W1366_verified.png) |
| W768 | 05 · VP | Render workspace at 768 × 1024, inspect controls and grid | Cards, plots, table and filters fit and remain usable | Charts 665/665/665 px, table 713 px, presets 30 px tall. No page overflow | PASS | — | [verified](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W768/W768_verified.png) |
| W390 | 05 · VP | Render workspace at 390 × 844, inspect controls and grid | Cards, plots, table and filters fit and remain usable | Charts 301/301/301 px, table 341 px, presets 44 px tall. No page overflow | PASS | — | [verified](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W390/W390_verified.png) |
| W360 | 05 · VP | Render workspace at 360 × 800, inspect controls and grid | Cards, plots, table and filters fit and remain usable | Charts 271/271/271 px, table 311 px, presets 44 px tall. Assistant intercepted Category arrow hit test | FAIL | B04 | [verified](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-002/W360/W360_verified.png) |

#### SUB-003 · Protected Shell · /dashboard and /dashboard/workspace

31 cases with 24 PASS, 1 FAIL, 4 BLOCKED, 1 NOT TESTED and 1 N/A. The dashboard layout wraps children once. NestedProtectedShell registers the page header. Loading UI is in dashboard/loading.jsx. There is no dashboard-local error.jsx. The observed UI includes skip link, icon rail, grouped sidebar, active link, business and role, branch selector, avatar, read-only name and email, Settings link, breadcrumbs, command palette, notifications, POS link, language, theme, Logout, floating assistant and compact drawer. No independent editable account dropdown appeared. WorkspaceSwitcher is conditional and no multi-business switch was attempted. The header omits Quick Jump at phone widths. The sidebar becomes a drawer below desktop. Error and live notification states were observed. No notification was opened or marked read.

| ID | TC · method | Component and reproduction | Expected | Actual | Status | Bug | Capture |
|---|---|---|---|---|---|---|---|
| L01 | 01 · VIS | Open dashboard and inspect shell | Single shell with owner context and navigation | One shell, 26 sidebar destinations, identity, role, branch, settings, header and rail present | PASS | — | [initial](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L01/L01_initial.png) |
| L03 | 01 · DB | Reopen bell after failure without opening items | Loading feedback then notification list | GET 200, list appeared. No mark-read action | PASS | — | [wait](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L03/L03_wait.png) [list](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L03/L03_list.png) |
| L04 | 02 · FORM | Open Quick Jump with blank input | Focus search and show authorized routes | Input focused, 26 destinations plus close button | PASS | — | [empty](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L04/L04_empty.png) |
| L05 | 02 · FORM | Search Dashboard | Matching routes available | 26 matches because every authorized path contains dashboard | PASS | — | [search](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L05/L05_search.png) |
| L06 | 02 · FORM | Enter spaces only | Treat as blank | 26 destinations retained | PASS | — | [search](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L06/L06_search.png) |
| L07 | 04 · NEG | Enter 311-character unique string then press Enter | Empty state without accidental navigation | No matching destinations and only close button. Dashboard retained | PASS | — | [search](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L07/L07_search.png) |
| L08 | 01 · VIS | Open Logout | Explicit confirmation with safe initial focus | Native dialog opened, Cancel focused on repeat | PASS | — | [confirm](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L08/L08_confirm.png) |
| L09 | 03 · SEC | Activate Cancel in Logout dialog | Preserve session without POST | Dialog closed, no logout resource and shell still accessible | PASS | — | [cancel](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L09/L09_cancel.png) |
| L10 | 02 · FORM | Search Quick Jump for Staff Workspace | Find authorized page by its displayed heading | No matching destination for exact page title | FAIL | B05 | [match](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L10/L10_match.png) |
| L401 | 04 · NEG | Simulate 401 on notification GET | Do not show notification items | Error text and no item buttons. Real session still valid | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L401/L401_state.png) |
| L503 | 04 · NEG | Simulate 503 on bell GET | Explain failed read | Error text, no items. Reopen recovered in L03 | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L503/L503_state.png) |
| Loffline | 04 · NEG | Disconnect notification GET only | Explain failure without navigation | Error text, no item buttons | PASS | — | [state](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/Loffline/Loffline_state.png) |
| L12 | 03 · SEC | Request /dashboard with credentials omitted | Redirect to login | Login with next=/dashboard | PASS | — | None |
| L13 | 03 · SEC | GET session, workspace and notifications with credentials omitted | Reject all three | Each returned 401 UNAUTHORIZED | PASS | — | None |
| L14 | 03 · DB | GET session and workspace with owner credentials managed by Edge | Valid business and workspace context | 200 on both, BUSINESS_OWNER with business, active branch and workspace | PASS | — | None |
| L15 | 03 · SEC | Inspect navigation and sensitive storage key names only | Business routes only and no obvious named credentials | All 26 nav paths inside /dashboard. No password, vv_session, access_token or refresh_token keys in local or session storage. Values not read | PASS | — | None |
| L16 | 03 · SEC | Confirm logout and verify revocation | Invalidate actual session | Separate approval required for account consequence | BLOCKED | — | None |
| L17 | 03 · SEC | Verify genuine expiry, missing context, alternate roles and tenants | Deny unauthorized data | No safe distinct or expired contexts available | BLOCKED | — | None |
| L18 | 04 · NEG | GET /dashboard/vv-qa-shell-unknown | Reject unknown path | 404 | PASS | — | None |
| L19 | 04 · NEG | Refresh Workspace then navigate to Dashboard, Back and Forward | Keep correct active route | Workspace active after reload, then Dashboard, Workspace and Dashboard | PASS | — | None |
| L20 | 02 · FORM | Inspect profile and account editing | Exercise actual fields only | Identity display and Settings link only, no inline account form | N/A | — | None |
| L21 | 02 · FORM | Submit branch, business, language or theme changes | Preserve current context and preferences | Changes excluded by account and settings restrictions | BLOCKED | — | None |
| L22 | 04 · NEG | Test missing business and malformed live session | Fail closed | No safe fixture. Cookie and context not altered | BLOCKED | — | None |
| L11 | 02 · FORM | Repeat search with Workspace | Authorized route included | Eight results included /dashboard/workspace | PASS | — | [short](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/L11/L11_short.png) |
| L23 | 04 · NEG | Scroll desktop sidebar to 130 px, reload and inspect active link | Restore position and mark current page | Stored numeric scroll and restored 130 px with one active link. Returned scroll to top | PASS | — | None |
| L24 | 04 · NEG | Trigger fatal shell rendering exception | Recoverable boundary | No scoped crash fixture. API failures tested separately | NOT TESTED | — | None |
| T1920 | 05 · VP | Inspect shell at 1920 × 1080, open bell and check navigation | Header and menu fit and navigation usable | Bell within x=1407–1787. Sidebar and notification list visible | PASS | — | [bell](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/T1920/T1920_bell.png) |
| T1366 | 05 · VP | Inspect shell at 1366 × 768, open bell and check navigation | Header and menu fit and navigation usable | Bell within x=939–1319. Sidebar and notification list visible | PASS | — | [bell](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/T1366/T1366_bell.png) |
| T768 | 05 · VP | Inspect shell at 768 × 1024, open bell and check navigation | Header and menu fit and navigation usable | Bell within x=369–749. Drawer showed 26 links and closed with Escape | PASS | — | [drawer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/T768/T768_drawer.png) |
| T390 | 05 · VP | Inspect shell at 390 × 844, open bell and check navigation | Header and menu fit and navigation usable | Bell within x=16–374. Drawer showed 26 links and closed with Escape | PASS | — | [drawer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/T390/T390_drawer.png) |
| T360 | 05 · VP | Inspect shell at 360 × 800, open bell and check navigation | Header and menu fit and navigation usable | Bell within x=16–344. Drawer showed 26 links and closed with Escape | PASS | — | [drawer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-02/SUB-003/T360/T360_drawer.png) |

#### Defect register update

| Bug | Severity and cases | Confirmed evidence and cause | Recommendation | Retest |
|---|---|---|---|---|
| B01 | High · W06 | Existing category mismatch reproduced on workspace. Shared reports service aggregates whole orders for day and branch while summary uses selected items. | Use identical category-scoped line totals across all three. | NOT TESTED |
| B02 | Medium · W03 | Existing date-order defect reproduced through shared client and dashboard GET. | Validate ordered calendar dates before fetching and on server. | NOT TESTED |
| B03 | Medium · N200 | Existing empty-success handling reproduced on workspace. Shared normalizer accepts an empty object. | Validate required sections and present an unavailable state with retry. | NOT TESTED |
| B04 | Medium · W360 | Assistant again receives pointer hit 16 px inside Category's right edge at mid-height. | Reserve space or move the launcher away from the control. | NOT TESTED |
| B05 | Low · L10 | Exact visible heading Staff Workspace gives no match. Workspace returns the authorized route. ProtectedShell localizes the item to Workspace. CommandPalette.jsx searches only that label, group and URL, losing the original heading. | Include the source title as a search alias for already-authorized items. Test both titles. | NOT TESTED |

B01–04 are additional reproductions of existing defects. No duplicate IDs or fixes. B05 is new. The mobile assistant collision is counted under the affected workspace control.

#### Read path, security and cleanup

- SUB-002 uses GET /api/v1/dashboard. The signed-in response and chart/table recovery verify application-level reads. GetAllReportData, the 13 mapped tables and aggregation path are documented in MOD-01 above. The workspace uses the same service. The initial workspace trace had two status-zero entries and one 200. No duplicate successful read was proven.
- SUB-003 uses getServerSession and canAccessPath in the layout and page. Source inspection shows an HTTP-only, SameSite Lax business cookie, validity and revocation checks, then user, business and role resolution. The server memoizes context per request. GetUserProfileByAuthUid reads user_profiles. ListMembershipsByUser connects business_memberships and businesses. ListUserRolesByMembership links user_roles and roles. ListBranchesByBusiness and GetRoleModulePermissions resolve branches and role_module_permissions. The service can fall back to role defaults on matrix read errors. Restricted-role behaviour was not exercised.
- GET /api/v1/auth/session confirmed owner, business and branch presence. GET /api/v1/workspace supplies switcher context via ListUserBusinessesForWorkspace, separate from workspace analytics. GET /api/v1/notifications?limit=5 uses ListUserNotifications scoped by recipient and business in notifications. These mappings are source traces, not direct PostgreSQL logs. No raw credential, storage value containing credentials or personal detail was retained.
- AuthProvider responds to protected API 401 with a client-state reset and login redirect. Simulated 401 occurred with a valid server session, and the browser returned to /dashboard. This does not prove expiry, cross-business isolation or logout invalidation. Source maps confirmed logout to Firebase sign-out and POST /api/v1/auth/logout with revocation and cookie clearing. No confirmed logout, branch switch, workspace switch, permission change, staff edit or settings change was performed. The visible confirmation and Cancel path were tested.
- READ exercised in both sub-modules. CREATE, UPDATE and DELETE are N/A for the authorized read-only scope. No QA records, account edits, real session mutations requested through write endpoints, or cleanup items. No direct SQL, schema, source or configuration changes.
- Other gaps include physical devices, native select popup geometry, a naturally empty notification inbox, alternate staff roles, genuine session expiry, upstream data changes, notification actions, downstream shortcut pages and third-party assistant actions. Sensitive browser storage values and exploit scenarios were excluded. No complete security assessment is claimed. MOD-02 remains open. MOD-03 has not started.


### MOD-03 · POS & Sales · /dashboard/pos

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

3 of 26 modules exercised, 0 closed, 23 awaiting prompts. Five sub-modules registered. MOD-03 has 55 cases with 40 PASS, 4 FAIL, 7 BLOCKED, 2 NOT TESTED and 2 N/A. Cumulative 163 cases with 123 PASS, 14 FAIL, 17 BLOCKED, 4 NOT TESTED and 5 N/A. Seven unique open defects across the cycle. No fixes applied.

| Scope | TC-01 UI | TC-02 validation | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-004 POS Billing & Checkout | PASS for inspected UI | BLOCKED P20 · P09 N/A | BLOCKED P12–13 · P11 NOT TESTED for writes | BLOCKED P19 | FAIL B04 |
| SUB-005 Sales Management & Transactions | NOT TESTED for output in S12, preview passed | PASS · S05 N/A | BLOCKED S08–09 | FAIL B06, B07 · S11 BLOCKED | FAIL B04 |

Case IDs combine MOD-03, the section's SUB number and the case key. Every row inherits the section's name and module POS & Sales. Steps start on the specified tab unless noted. TC numbers use the TC- prefix. VIS means visual test, FORM form validation, DB database read-only via the application, SEC security, NEG negative, VP viewport simulation. Live tests used Edge with the existing cloud integration. P10 and S06 also used independent sessionless HTTP requests. SOURCE is implementation inspection only and LOCAL is a separate arithmetic execution. None means no standalone screenshot. Failed cases inherit severity, cause and recommendation from the bug register. Retest after fixes is NOT TESTED. Other rows have no defect, severity, root cause, fix or retest assigned.

#### SUB-004 · POS Billing & Checkout

33 cases with 26 PASS, 1 FAIL, 4 BLOCKED, 1 NOT TESTED and 1 N/A. The only page file under dashboard/pos is page.jsx. PosTerminalClient renders both tabs. POS Counter has branch, barcode/name/SKU search, available stock, price, tax badges and cart counters. No separate product details page was found. A category strip is conditional and absent in this catalog. Current Bill includes walk-in or registered customer dropdown, quantity controls, fixed order discount, optional reference, offers, supply type, calculated tax and totals, Hold Pending and Complete Sale. No separate customer text search. Khata exposes partial payment and approval controls. Loyalty and offers depend on eligibility. Reservation verification is separate from barcode search and supports scan/paste and manual ID with OTP.

| ID | TC · method | Scenario and reproduction | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| P01 | 01 · VIS | Open /dashboard/pos as owner | Catalog, cart and checkout controls | 50 product cards, current bill and two sale actions rendered | PASS | — | [P1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/P1366/P1366_view.png) |
| P02 | 01 · VIS | Search with one existing barcode and SKU in browser memory | Isolate matching product | One match for each. No physical scan | PASS | — | [PC_cart](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PC/PC_cart.png) |
| P03 | 01 · VIS | Switch through UPI, Card, Bank, Other, Khata and Cash | One selected tender | Every requested button reported pressed when selected | PASS | — | [PK_customer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PK/PK_customer.png) |
| P04 | 01 · VIS | Change transaction type from counter to delivery to export and back | Conditional controls | Delivery showed two state lists, export showed document type and declaration options. Restored counter | PASS | — | None |
| PR | 01 · VIS | Open Verify Reservation, inspect Scan and Manual | Input options and fallback | Scan and paste interface plus manual reservation ID and six-digit OTP. Camera disabled where BarcodeDetector absent | PASS | — | [PR_scan](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PR/PR_scan.png) [PR_manual](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PR/PR_manual.png) |
| P05 | 02 · FORM | Enter mixed characters and more than six digits in OTP with blank ID | Strip letters, limit digits, block incomplete verification | Six digits retained. Form invalid and submit disabled | PASS | — | [PR_manual](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PR/PR_manual.png) |
| PC | 02 · FORM | Select stocked SKU, increment to two and apply 0.13 order discount | Subtotal 2p and total 2p minus 0.13 | Both matched in paise, taxable value matched net and CGST and SGST were zero | PASS | — | [PC_cart](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PC/PC_cart.png) |
| PD | 02 · FORM | Try negative then excessive fixed discount | Reject negative and warn on excess | Negative edit retained 0.13 and excessive value produced warning | PASS | — | [PD_limit](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PD/PD_limit.png) |
| PK | 02 · FORM | Choose Khata with walk-in then enter negative partial amount and select registered customer | Require customer, reject negative by validity and retrieve account | Instruction shown, negative input invalid, customer selected and account GET 200. Restored walk-in and cash | PASS | — | [PK_customer](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PK/PK_customer.png) |
| P06 | 02 · FORM | Decrement two units twice | Remove line at zero and disable checkout | Line removed, Hold and Complete disabled | PASS | — | None |
| P07 | 02 · DB | Request server quote with quantity two, 0.12 item and 0.13 order discounts | Compute from product price | 200, both discounts, subtotal, taxable, zero tax and net matched paise calculations | PASS | — | None |
| P08 | 02 · LOCAL | Run local GST vectors in calculation section | Reconcile components and rounding | Five arithmetic vectors agreed. No live positive-rate item | PASS | — | None |
| P09 | 02 · FORM | Exercise user-editable price, percentage, split and separate cash change fields | Use available fields | No such controls in this POS | N/A | — | None |
| P10 | 03 · SEC | Open POS without session and call quote without credentials | Protect page and quote | HTTP 307 to login and quote 401 UNAUTHORIZED | PASS | — | [PU_login](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PU/PU_login.png) |
| P11 | 03 · SOURCE | Trace server pricing, stock checks and authorization | Server derives totals and checks branch and stock | Source uses catalog price, validates inputs and rechecks available units. Real write enforcement untested | NOT TESTED | — | None |
| P12 | 03 · SEC | Compare stock map branch keys with returned branch list | Keep branch context clear | Other branch keys present for business-wide owner. No restricted-role fixture for isolation conclusion | BLOCKED | — | None |
| P13 | 03 · SEC | Test revoked or expired and non-seller contexts | Deny billing | No safe account or expired-session fixture | BLOCKED | — | None |
| PQ | 04 · NEG | Search VV_QA_TEST_EMPTY | No matching cards | Zero cards and no unintended selection | PASS | — | [PQ_empty](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PQ/PQ_empty.png) |
| PO | 04 · NEG | Click zero-availability SKU | Reject and keep cart empty | Out-of-stock message and no line | PASS | — | [PO_stock](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PO/PO_stock.png) |
| P14 | 04 · NEG | Inspect empty cart buttons and quote empty items | No checkout or quote | Both actions disabled and quote 422 | PASS | — | None |
| P15 | 04 · NEG | Quote quantities minus one, zero and 1.5 | Positive integers only | All three returned 422 VALIDATION_ERROR | PASS | — | None |
| P16 | 04 · NEG | Quote malformed product and customer IDs independently | Reject invalid references | Both 422 VALIDATION_ERROR | PASS | — | None |
| P17 | 04 · NEG | Quote negative discount and negative paid amount separately | Reject negatives | Both 422 VALIDATION_ERROR | PASS | — | None |
| P18 | 04 · NEG | Quote excessive line and order discounts separately | Reject amount above eligible value | Both 422 VALIDATION_ERROR | PASS | — | None |
| PF503 | 04 · NEG | Reload POS with sales bootstrap 503 | Show load error and prevent sale | Alert with simulated failure and zero product cards | PASS | — | [PF503_load](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PF503/PF503_load.png) |
| PFoffline | 04 · NEG | Disconnect bootstrap then restore and reload | Explain error and recover | Failed to fetch alert, then live catalog returned | PASS | — | [PFoffline_load](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PFoffline/PFoffline_load.png) |
| P19 | 04 · NEG | Submit excessive stock, invalid tender, price, tax, mismatched payment or duplicate sale | Prevent unsafe transaction | No isolated sale-writing mechanism. No checkout requests | BLOCKED | — | None |
| P20 | 02 · FORM | Confirm live nonzero GST, partial balance settlement and loyalty posting | Compare actual amounts | Catalog rates zero and posting would change financial records | BLOCKED | — | None |
| V1920 | 05 · VP | Inspect 1920 × 1080 catalog and populated cart | Controls reachable and content fits or scrolls | Card 327px, no page overflow. No input extended past viewport | PASS | — | [P1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/P1920/P1920_view.png) [C1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/C1920/C1920_view.png) |
| V1366 | 05 · VP | Inspect 1366 × 768 catalog and populated cart | Controls reachable and content fits or scrolls | Card 201px, no page overflow. No input extended past viewport | PASS | — | [P1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/P1366/P1366_view.png) [C1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/C1366/C1366_view.png) |
| V768 | 05 · VP | Inspect 768 × 1024 catalog and populated cart | Controls reachable and content fits or scrolls | Card 359px, no page overflow. No input extended past viewport | PASS | — | [P768_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/P768/P768_view.png) [C768_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/C768/C768_view.png) |
| V390 | 05 · VP | Inspect 390 × 844 catalog and populated cart | Controls reachable and content fits or scrolls | Card 358px, no page overflow. Assistant intercepted customer selector arrow | FAIL | B04 | [P390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/P390/P390_view.png) [C390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/C390/C390_view.png) [PA_overlap](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/PA/PA_overlap.png) |
| V360 | 05 · VP | Inspect 360 × 800 catalog and populated cart | Controls reachable and content fits or scrolls | Card 328px, no page overflow. No input extended past viewport | PASS | — | [P360_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/P360/P360_view.png) [C360_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-004/C360/C360_view.png) |

#### SUB-005 · Sales Management & Transactions

22 cases with 14 PASS, 3 FAIL, 3 BLOCKED, 1 NOT TESTED and 1 N/A. Sales & Invoices uses local tab state. The list has sale and invoice numbers, customer and branch, total and paid, transaction status, Receipt and eligible Return actions. Status is the sale status. No separate payment-status column, date range, sales KPI panel or dedicated nested reports page appeared. Pending Complete and Cancel controls are conditional. The receipt is PosGstInvoiceView, a modal with seller and buyer information, item quantities, prices, discounts, taxes, totals, payment details, print and PDF controls. Return has bounded quantities, four refund choices and a reason. Only Cancel on the return form was used.

| ID | TC · method | Scenario and reproduction | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| S01 | 01 · DB | Open Sales and Invoices tab and compare visible rows to GET sales | Row identity and figures match | All six sale numbers, totals and paid amounts matched the ordered API list | PASS | — | [S1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/S1920/S1920_view.png) |
| S02 | 01 · VIS | Open first Receipt and inspect tax invoice | Invoice with detail and print controls | Preview, tax and discount sections, payment details, Print A4, PDF and Close present | PASS | — | [I1366_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I1366/I1366_preview.png) |
| S03 | 02 · DB | Compare receipt to detail response using integer paise | Lines, totals and payment reconcile | All sampled equalities below passed | PASS | — | [I1920_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I1920/I1920_preview.png) |
| S04 | 02 · FORM | Search exact first invoice number within Edge and wait for HTTP 200 | One matching record | One matching row. Cleared by reload | PASS | — | None |
| SF | 02 · FORM | Cycle Completed, Pending, Partially Returned, Returned, Cancelled, All | Only matching rows | Six completed, no rows in other statuses, six restored | PASS | — | [SF_restored](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/SF/SF_restored.png) |
| SR | 02 · FORM | Open Return, enter minus one, 0.5, 999999 and zero then Cancel | Native min, max and integer checks | First three invalid, zero valid per field. No submit | PASS | — | [SR_form](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/SR/SR_form.png) |
| S05 | 02 · FORM | Look for date, payment and separate customer filters | Test present fields | Text search covers customer, no separate date or tender filter | N/A | — | None |
| S06 | 03 · SEC | Request list, detail and invoice in sessionless Edge | Deny before data access | All 401, also confirmed by isolated HTTP requests | PASS | — | None |
| S07 | 03 · SEC | Read authorized invoice and request invalid branch on sales list | Permit owner invoice, reject invalid scope | Receipt loaded and invalid branch returned 403 FORBIDDEN | PASS | — | [I1366_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I1366/I1366_preview.png) |
| S08 | 03 · SEC | Test alternate business and restricted role | Reject unrelated invoices | Only existing owner context available | BLOCKED | — | None |
| S09 | 03 · SEC | Test real expiration or revocation | Invalidate data access | No expired fixture, no change to active session | BLOCKED | — | None |
| S10 | 04 · NEG | GET malformed sale and invoice IDs | Reject invalid format | Both 422 VALIDATION_ERROR | PASS | — | None |
| SQ | 04 · NEG | Search unique absent string and wait for settled response | Explicit no-match message | Only headers remain, no explanation in results area | FAIL | B07 | [SQ_final](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/SQ/SQ_final.png) |
| SE503 | 04 · NEG | Intercept receipt GET with 503 and click Receipt twice in separate runs | Show error with retry guidance | No receipt, alert or explanation on either run | FAIL | B06 | [SE503_error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/SE503/SE503_error.png) |
| SEoffline | 04 · NEG | Disconnect receipt GET only | Show error | Unable to load receipt alert appeared | PASS | — | [SEoffline_error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/SEoffline/SEoffline_error.png) |
| S11 | 04 · NEG | Exercise pending completion and cancellation, restore or refund | No real mutation | No safe pending fixture and production transaction changes forbidden | BLOCKED | — | None |
| S12 | 01 · VIS | Test actual printing and PDF file contents | Output matches preview | Controls inspected only. No physical print or confidential file retained | NOT TESTED | — | None |
| T1920 | 05 · VP | Inspect 1920 × 1080 sales table and receipt | Controls reachable and content fits or scrolls | Table container 1566px, invoice body 894px. Local horizontal scrolling available | PASS | — | [S1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/S1920/S1920_view.png) [I1920_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I1920/I1920_preview.png) |
| T1366 | 05 · VP | Inspect 1366 × 768 sales table and receipt | Controls reachable and content fits or scrolls | Table container 1012px, invoice body 894px. Return center intercepted by assistant | FAIL | B04 | [S1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/S1366/S1366_view.png) [I1366_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I1366/I1366_preview.png) [SA_overlap](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/SA/SA_overlap.png) |
| T768 | 05 · VP | Inspect 768 × 1024 sales table and receipt | Controls reachable and content fits or scrolls | Table container 728px, invoice body 726px. Local horizontal scrolling available | PASS | — | [S768_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/S768/S768_view.png) [I768_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I768/I768_preview.png) |
| T390 | 05 · VP | Inspect 390 × 844 sales table and receipt | Controls reachable and content fits or scrolls | Table container 356px, invoice body 364px. Local horizontal scrolling available | PASS | — | [S390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/S390/S390_view.png) [I390_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I390/I390_preview.png) |
| T360 | 05 · VP | Inspect 360 × 800 sales table and receipt | Controls reachable and content fits or scrolls | Table container 326px, invoice body 334px. Local horizontal scrolling available | PASS | — | [S360_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/S360/S360_view.png) [I360_preview](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-03/SUB-005/I360/I360_preview.png) |

#### Calculation evidence

- PC used the first available SKU with stock of at least two and price above one. With p as displayed unit price in paise, quantity 2 and a 13-paise order discount, the UI matched 2p subtotal and 2p − 13 taxable and grand total, with zero CGST and SGST. P07 used POST /api/v1/pos/quote only. The separate quote compared catalog price × 2 minus 12 paise line discount and 13 paise order discount. The server returned matching 2p, 12, 13 and 2p − 25 values with zero component tax. Ten invalid quote variants returned 422. No sale POST was sent.
- P08 used the existing calculateGstLine in src/lib/gst/gst-calculator.js with synthetic arithmetic inputs in memory, no database or checkout. The live catalog contained no positive tax rate. These are arithmetic checks only. At an assumed 18%, exclusive 100 yielded taxable 100 and total 118 with 9 + 9 intrastate or 18 IGST interstate. Inclusive 118 yielded taxable 100 and 9 + 9. Exclusive 99.99 yielded tax 18.00 and total 117.99. Exclusive 100.05 yielded 18.009 rounded to 18.01, split 9.01 + 9.00 and total 118.06. These checks do not establish live GST classification or filing compliance.
- S01 compared every rendered list row against the same-order sales response. S03 reconciled the first receipt in integer paise. The sum of quantity × unit price matched subtotal. Item totals summed to grand total, item tax summed to order tax, CGST + SGST + IGST matched tax, taxable plus tax matched total, payment amounts summed to paid and the rendered subtotal and total matched the detail GET. This also reconciles the derived outstanding balance as total minus payments. There was no independent balance field or split tender input. No raw business amounts or identifiers are reproduced.

#### Defect register update

| Bug | Severity and cases | Reproduction and finding | Cause and recommendation |
|---|---|---|---|
| B04 | Medium · V390 and T1366 | Filter to one stocked product, add two units and inspect Customer at 390 × 844. At 16 px inside its right edge, the assistant took the hit. On Sales at 1366 × 768 the assistant also took the center hit of the fifth row's Return button. | Existing floating launcher overlap. Reserve space or reposition it away from interactive controls. Verify click targets at each width. |
| B06 | Medium · SE503 | Open Sales, simulate a 503 for the detail GET and click Receipt. Reproduced twice with no modal or error, although disconnection displayed an error. | PosTerminalClient.jsx openSaleReceipt only handles successful responses and thrown errors. Handle non-OK responses and unsuccessful JSON with a visible retry option. |
| B07 | Low · SQ | Search for an absent invoice or choose an empty status. The settled table shows only headers without a no-results explanation. | PosTerminalClient.jsx maps sales directly into tbody without an empty row. Show an explicit no-match message and clear-filter action after loading. |

B04 is a further reproduction of the known launcher issue. B06 and B07 are new. No defect is marked fixed. Additional geometric overlaps at some widths are not counted as separate failures without confirmed interception.

#### Database, access and safety

- Page guard checks session and path. GET /api/v1/sales checks business, pos:write and effective branch scope. GetPosBootstrapData reads products, inventory_items, customers, businesses, branches, GST registrations and sale_orders with offer and loyalty lookups. Effective stock is max(0, on hand − reserved). The branch list and sales were narrowed, while the stock map included keys outside the one returned branch. The owner has business-wide rights. This is a scope-minimization concern, not proof of access by restricted staff. Restriction tests need a permitted lower-role fixture. GET customer credit returned 200 after customer selection.
- GET /api/v1/sales/[saleId] uses GetSaleDetail with sale_orders, sale_items, sale_payments and sale_returns. The invoice route also checks access, and uses GetPosInvoiceBusinessProfile for PDF output. Sale detail checks business ownership and branch assignment for non-business-wide roles. The invoice snapshot is on the order. No standalone POS invoice table was needed for this path.
- Data Connect schema links order to business, branch, optional customer and cashier. Items reference order and product. Payments and returns reference order and recording user. Business plus sale number, invoice number and idempotency key have separate unique constraints. Inventory is unique by business, branch and product. Order indexes include business with branch, status, customer or transaction type. Children have order indexes. Return keys are unique per order. These are schema observations, not independent inspection of live PostgreSQL triggers, cascades or query plans.
- Source inspection of src/lib/pos/service.js and src/lib/loyalty/discountEngine.js shows payload allowlisting, positive integer quantities, catalog-derived selling prices, nonnegative bounded discounts, billing recomputation, supported completed-sale methods, underpayment checks and Khata validation. Quote uses pending semantics and cannot establish completed-payment enforcement. Stock is reread under process-local locks. FindSaleByKey and FindReturnByKey support duplicate handling. CreateSaleOrder, CreateSaleItem, CreateSalePayment, stock movement, customer, credit, loyalty and notification operations are separate calls. Pending sales reserve inventory. Returns use ProcessSaleReturn and RestoreItemAndLog. End-to-end rollback, cross-process concurrency and duplicate submissions were not exercised. No transaction-integrity failure is asserted.
- READ passed for catalog, availability, list and sampled invoice. CREATE, UPDATE and DELETE are BLOCKED for both sub-modules. No safe isolated production write path was provided. No sale, reservation, invoice, refund, payment, cancellation, stock change, account change or notification was initiated. The read-only quote creates no order. No test records remain. The UI was restored to POS Counter with empty cart and disabled sale actions. No configuration, schema or source edits.
- Remaining gaps include actual scanner hardware or camera capture, reservation submission, promotion redemption, credit approval, live positive-rate items, split tender, printer and PDF output, physical devices, expired sessions and alternate tenants or roles. No security exploitation or live financial fault injection was performed. Browser-local failure simulations affected reads only. No full security or financial certification is claimed.
- Evidence consists of privacy-masked Edge screenshots of catalog, cart, list, preview, forms and failures. Masks hide identifiers, values, input text, images and some labels. All five simulated viewports were exercised on both tabs. Mobile tables and invoice sheets use local horizontal scrolling. The initial SQ_empty capture was taken before the response settled. SQ_final is the cited evidence. MOD-03 remains open. MOD-04 has not started.


### MOD-04 · Customer CRM · /dashboard/customers

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

4 of 26 modules exercised, 0 closed, 22 awaiting prompts. Seven sub-modules registered so far. MOD-04 recorded 51 cases with 32 PASS, 11 FAIL, 6 BLOCKED and 2 N/A. Cycle totals are 214 cases with 155 PASS, 25 FAIL, 23 BLOCKED, 4 NOT TESTED and 7 N/A. Twelve distinct defects remain open across the cycle.

| Scope | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-006 Customer Management | FAIL B09 | FAIL B08 · M20 N/A | FAIL B10 · M14, M21 BLOCKED | FAIL B11 · M19 BLOCKED | FAIL B04 |
| SUB-007 Customer Details & Interaction History | FAIL B09 · D05 N/A, D19 BLOCKED | FAIL B08 · D09 BLOCKED | BLOCKED D13, other checks passed | FAIL B12 | FAIL B04 |

Each case ID combines MOD-04, its section's SUB number and the row key. All rows inherit Customer CRM and the section's sub-module name. TC numbers use the TC- prefix. VIS means visual test, FORM form validation, SEC security, NEG negative, VP viewport simulation, READ database read-only via application and CRUD application-backed create, update or duplicate testing. Browser observations were made in live Edge. M12 used independent sessionless HTTP. Redirects and GET denials were also checked in isolated Edge. Failed cases inherit severity, cause and fix from the register. No fixes applied. Retest status for failures is NOT TESTED. Other rows have no associated bug, cause, fix or retest. Counts treat grouped variants as one case and keep the worst applicable category status.

The 32 distinct linked PNGs are real Edge captures with privacy masks applied before capture to names, identifiers, contact details, inputs, selections, images and some labels. Masks can leave gray blocks or blank fields. Measurements and comparisons used the unmasked page without recording real contact values. A linked capture can illustrate the screen while HTTP status, comparisons and state changes are recorded in the observation. None means no separate image. Viewports were simulated, with additional touch-event checks on list search and profile email successfully focusing the fields. No physical devices were used.

#### SUB-006 · Customer Management

26 cases with 16 PASS, 6 FAIL, 3 BLOCKED and 1 N/A. The list page uses CustomerManagementClient, CustomerFormFields, PhoneInput and a native modal. The four cards show total customers, active customers, VIP and loyalty points. The grid lists customer identity and verification when available, contact, address, branch, segment, loyalty, status and actions. Customers are sorted alphabetically. Previous and Next use ten rows per page. Search supports name, phone, email, city and address. Online customers, segment, branch and status filters are independent. Profile and name links open the detail route.

Add and Edit include name, country code, phone, optional email, home branch, street, city, state, postal code, five segments, four loyalty tiers, points, notes and active state. Activate and Deactivate directly PATCH status in the implementation. There is no separate delete, archive or restore dialog. No real customer's edit or status action was submitted. No tag control, import, export, separate card-list mode or manual sort control was found.

| ID | TC · method | Scenario and reproduction | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| M01 | 01 · READ | Open CRM and compare rows and four cards with unfiltered GET | Names and totals match | All row names and recomputed total, active, VIP and points cards matched | PASS | — | [MU_updated](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MU/MU_updated.png) |
| M02 | 01 · VIS | Open Add customer and inspect phone field | One clear required label | Phone and required marker rendered twice | FAIL | B09 | [F390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/F390/F390_view.png) |
| M03 | 01 · READ | Inspect table paging and request pageSize=1 pages 1, 2, 999 | Correct bounds and order | Previous and Next disabled on one UI page. API pages distinct, alphabetic, page 999 clamped to 2 | PASS | — | [M1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/M1366/M1366_view.png) |
| M04 | 02 · FORM | Check blank form, malformed email and Cancel then reopen | Required and email validation, clear unsaved data | Blank form invalid, bad email type mismatch. Name, phone and email cleared | PASS | — | [FV_invalid](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/FV/FV_invalid.png) |
| M05 | 02 · FORM | Select US and enter a ten-digit fictional number twice | Retain country and digits | Picker changed US to IN, phone display length became zero | FAIL | B08 | [FC_reset](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/FC/FC_reset.png) |
| M06 | 02 · CRUD | Create inactive QA customer with unused synthetic phone and email | Persist exactly one inactive New customer | 201, one exact match, refreshed row opened for edit | PASS | — | [MU_updated](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MU/MU_updated.png) |
| M07 | 02 · CRUD | Edit only QA row with padded Tamil name, ampersand, city, Wholesale and inert notes | Trim surrounding spaces and persist | List and fresh detail matched trimmed Unicode name, city, notes and segment | PASS | — | [MU_updated](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MU/MU_updated.png) |
| M08 | 02 · FORM | Search separately by prefix, phone, email and city, then clear | Find QA customer only and restore list | Each search returned exactly that row. Clear restored both | PASS | — | [MU_updated](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MU/MU_updated.png) |
| M09 | 02 · FORM | Apply Wholesale, first branch, Active, Inactive, online-only and clear each | Reflect current filters | Wholesale and Inactive isolated QA, Active excluded it. First branch and online-only returned none. Reset restored both | PASS | — | [MU_updated](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MU/MU_updated.png) |
| M10 | 02 · FORM | POST invalid QA payload variants with whitespace or overlong name, short phone, bad email, negative points, unsupported segment and oversized notes | Reject each before insert | Seven 422 VALIDATION_ERROR responses. No extra QA row | PASS | — | None |
| M11 | 03 · SEC | Open list and GET list without credentials | Redirect and reject API | Edge login with matching next, GET 401 | PASS | — | [U6_login](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/U6/U6_login.png) |
| M12 | 03 · SEC | Send empty anonymous POST, PATCH and DELETE using invalid target where applicable | No unauthorized writes | POST and PATCH 401, DELETE 405. No valid record targeted | PASS | — | None |
| M13 | 03 · SEC | Search by fictional phone and inspect resource parameters | Keep contact values out of request URLs | Exact test phone appeared in q. Email uses same search path. No log disclosure established | FAIL | B10 | None |
| M14 | 03 · SEC | Check restricted-role and cross-business visibility | Only authorized records | No separate business or restricted login available | BLOCKED | — | None |
| M15 | 04 · CRUD | Attempt duplicate with QA phone and email through Add | Reject duplicate and keep original | 409 conflict, visible duplicate error and one matching row | PASS | — | [MD_duplicate](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MD/MD_duplicate.png) |
| M16 | 04 · NEG | Search unique absent string | Explicit empty state | No rows and search adjustment guidance | PASS | — | [ME_empty](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/ME/ME_empty.png) |
| M17 | 04 · NEG | Simulate list 503 then reload | Explain unavailable data without claiming a new account | Error alert plus Add your first customer despite existing records | FAIL | B11 | [ME503_error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/ME503/ME503_error.png) |
| M18 | 04 · NEG | Disconnect list GET only and restore | Recoverable error distinct from genuine empty state | Failed to fetch plus first-customer prompt. Real reload restored list | FAIL | B11 | [MEoffline_error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MEoffline/MEoffline_error.png) |
| M19 | 04 · NEG | Inspect removal or archive action and cleanup safety | Remove only verified isolated QA row when safe | No supported DELETE or archive confirmation. Inactive QA record retained | BLOCKED | — | None |
| M20 | 02 · FORM | Inspect tag, import, export and manual sort controls | Exercise available fields | None present. Segment and tier are separate selectors | N/A | — | None |
| M21 | 03 · SEC | Verify expired session and actual URL logging policy | Reject expiry and avoid PII retention | No expired session or authorized server log fixture | BLOCKED | — | None |
| MV1920 | 05 · VP | Inspect 1920 × 1080 list and modal | Reach controls without page overflow | Table viewport 1378px, modal 670px. No page overflow | PASS | — | [M1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/M1920/M1920_view.png) [F1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/F1920/F1920_view.png) |
| MV1366 | 05 · VP | Inspect 1366 × 768 list and modal | Reach controls without page overflow | Table viewport 1012px, modal 670px. No page overflow | PASS | — | [M1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/M1366/M1366_view.png) [F1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/F1366/F1366_view.png) |
| MV768 | 05 · VP | Inspect 768 × 1024 list and modal | Reach controls without page overflow | Table viewport 728px, modal 670px. No page overflow | PASS | — | [M768_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/M768/M768_view.png) [F768_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/F768/F768_view.png) |
| MV390 | 05 · VP | Inspect 390 × 844 list and modal | Reach controls without page overflow | Table viewport 356px, modal 365px. No page overflow | PASS | — | [M390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/M390/M390_view.png) [F390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/F390/F390_view.png) |
| MV360 | 05 · VP | Inspect 360 × 800 list and modal | Reach controls without page overflow | Table viewport 326px, modal 336px. Assistant intercepted search | FAIL | B04 | [M360_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/M360/M360_view.png) [F360_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/F360/F360_view.png) [MO_overlap](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-006/MO/MO_overlap.png) |

#### SUB-007 · Customer Details & Interaction History

25 cases with 16 PASS, 5 FAIL, 3 BLOCKED and 1 N/A. The only nested page found was /dashboard/customers/[customerId]. CustomerDetailClient shows profile name, ID, phone, status, loyalty and segment, total orders, total spent, first and last purchase, editable profile and CRM notes, Reset, Save Changes, saved addresses and communication preferences for order updates, marketing email and SMS. Purchase history shows online value and an online-only checkbox, invoice, purchase channel, amount, branch, fulfillment and payment status. Delivery and gift details are conditional. The activity list is generated from profile creation only. The observed QA edits did not add activity entries. No dedicated interaction recording, balance or Khata workflow was found on this page.

| ID | TC · method | Scenario and reproduction | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| D01 | 01 · READ | Open original profile from list and reload | Identity and fields consistent | Nine list and API fields agreed, heading, notes and summary matched on refresh | PASS | — | [D1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D1366/D1366_view.png) |
| D02 | 01 · READ | Compare history and summary against scoped orders | Ordered purchases, dates and spending reconcile | Noncancelled count and net spend agreed. First date matched oldest returned entry, invoice identifiers present | PASS | — | [D1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D1920/D1920_view.png) |
| D03 | 01 · READ | Open QA profile with no purchases | Empty history and no unrelated transactions | Zero totals, no purchases, explicit empty state and one created event | PASS | — | [DQ_empty](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DQ/DQ_empty.png) |
| D04 | 01 · VIS | Inspect saved addresses, preferences, notes and activity | Display available profile sections | Address area, CRM Notes, preference form, purchase and activity sections rendered. Only profile-created activity returned | PASS | — | [DU_saved](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DU/DU_saved.png) |
| D05 | 01 · VIS | Inspect outstanding, Khata and interaction tools | Exercise existing tools | No dedicated outstanding balance, Khata link, interaction composer or separate notes timeline here | N/A | — | None |
| D06 | 02 · FORM | Clear QA name, enter malformed email, Reset | Prevent invalid save and restore model | Form invalid, email type mismatch and saved name and email restored | PASS | — | [DQ_empty](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DQ/DQ_empty.png) |
| D07 | 02 · FORM | On QA profile choose US and enter test digits | Keep selected dial code | Selector reverted to IN. Reset before saving | FAIL | B08 | [DC_phone](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DC/DC_phone.png) |
| D08 | 02 · CRUD | Edit QA State only and save profile | Persist after refresh without changing status or notes | Confirmed QA State in reloaded profile and list read, notes and inactive state intact | PASS | — | [DU_saved](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DU/DU_saved.png) |
| D09 | 02 · FORM | Change communication subscriptions | Avoid notification or settings changes | Preference controls inspected only. No opt-in or preference write | BLOCKED | — | None |
| D10 | 03 · SEC | Open QA profile and GET detail without session | Block profile and API | Login retained exact next path and API returned 401 | PASS | — | [U7_login](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/U7/U7_login.png) |
| D11 | 03 · READ | Open both authorized profiles and compare IDs, notes and orders | No profile crossover | List and profile fields matched by ID. Existing history absent on QA profile before and after refresh | PASS | — | [DQ_empty](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DQ/DQ_empty.png) [D1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D1920/D1920_view.png) |
| D12 | 03 · SEC | Load inert angle-bracket text and ampersand from QA notes | Keep text literal | Textarea matched saved note and no corresponding custom element appeared. Limited rendering test | PASS | — | [DU_saved](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DU/DU_saved.png) |
| D13 | 03 · SEC | Test inaccessible tenant, restricted user and expired session | Refuse unauthorized access | No such authorized test context. No session manipulation | BLOCKED | — | None |
| D14 | 04 · NEG | Open malformed ID and GET malformed and nonexistent UUID | Reject invalid and missing references safely | Customer Unavailable and back link. API 422 and 404 without record or stack detail | PASS | — | [DI_invalid](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DI/DI_invalid.png) |
| D15 | 04 · NEG | Toggle Online orders only on history containing only in-store purchases | Explain no online matches | Empty purchase list with no filtered-empty message. Activity still present | FAIL | B12 | [DH_online](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DH/DH_online.png) |
| D16 | 04 · NEG | Simulate detail 503 on QA ID | Hide unavailable profile and offer return | Customer Unavailable, no form and list link available | PASS | — | [DE503_error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DE503/DE503_error.png) |
| D17 | 04 · NEG | Simulate disconnected detail GET then restore | Recover without stale profile | Unavailable state, no form, return link. Later QA detail GET 200 | PASS | — | [DEoffline_error](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DEoffline/DEoffline_error.png) |
| D18 | 04 · NEG | Navigate List to QA profile, Back then Forward | Restore expected screen and ID | List contained QA row, Forward restored same QA ID | PASS | — | [DU_saved](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/DU/DU_saved.png) |
| D19 | 01 · VIS | Verify nonempty online orders, delivery and gift snapshots | Compare linked records | No eligible online history. No artificial transactions created | BLOCKED | — | None |
| D20 | 01 · VIS | Inspect phone label in profile form | Single required label | Shared form repeated Phone label | FAIL | B09 | [D390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D390/D390_view.png) |
| DV1920 | 05 · VP | Inspect 1920 × 1080 profile, forms and history | Reach controls without page overflow | Profile height 1943px. No page overflow | PASS | — | [D1920_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D1920/D1920_view.png) |
| DV1366 | 05 · VP | Inspect 1366 × 768 profile, forms and history | Reach controls without page overflow | Profile height 2000px. Assistant intercepted Home Branch | FAIL | B04 | [D1366_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D1366/D1366_view.png) |
| DV768 | 05 · VP | Inspect 768 × 1024 profile, forms and history | Reach controls without page overflow | Profile height 2127px. Assistant intercepted State | FAIL | B04 | [D768_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D768/D768_view.png) |
| DV390 | 05 · VP | Inspect 390 × 844 profile, forms and history | Reach controls without page overflow | Profile height 3083px. No page overflow | PASS | — | [D390_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D390/D390_view.png) |
| DV360 | 05 · VP | Inspect 360 × 800 profile, forms and history | Reach controls without page overflow | Profile height 3115px. No page overflow | PASS | — | [D360_view](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-04/SUB-007/D360/D360_view.png) |

#### Defect register update

Six unique issues affected this module. Three Medium and three Low. B04 is a repeat of the existing launcher issue. B08 through B12 are new. Reproduction starts on the named case screen.

| Bug | Severity and cases | Evidence and cause | Recommended fix |
|---|---|---|---|
| B04 | Medium · MV360, DV1366, DV768 | At scroll top the assistant received a hit inside Search at 360, Home Branch at 1366 and State at 768. The test checked the center and 16 px from the right edge. | Keep the floating control clear of fields and reserve space at narrow breakpoints. |
| B08 | Medium · M05, D07 | Selecting US and entering digits reverts to India, also clearing the new phone display. On the profile, a country change reverted with existing digits. src/lib/phone.js extractDialCode captures every digit. Exact country lookup falls back to IN and PhoneInput synchronizes to that fallback. | Parse the longest supported calling prefix, preserve the selected country during entry and regression-test all five choices. |
| B09 | Low · M02, D20 | CustomerFormFields renders a required Phone label and PhoneInput renders its own. Two labels also counted in the profile DOM. | Keep a single associated label and required marker. |
| B10 | Medium · M13 | CustomerManagementClient puts the search text into the GET q parameter. Edge confirmed the exact synthetic phone in the resource URL. URLs may be retained by logging systems. No third-party disclosure or log retention was verified. | Move contact searches to a read-only request body and redact search terms from request telemetry. |
| B11 | Low · M17, M18 | With the list unavailable, an error toast coexists with first-customer guidance. CustomerManagementClient tests for an empty array without first separating error from a successful empty result. | Give failed loads an explicit retry state and show onboarding only after a successful empty read. |
| B12 | Low · D15 | A profile with only in-store purchases shows a blank purchase list after selecting Online orders only. CustomerDetailClient checks the unfiltered array before filtering during map. | Compute the visible list first and show a filtered-empty message with a clear-filter action. |

#### Database verification and cleanup

**One intentionally retained inactive QA customer.** ID `653fc0eb07f4466d8d8407cd5cbb9c47`. Initial name `VV_QA_TEST_CRM_261224_784613`. Final name `VV_QA_TEST_CRM_261224_784613 தமிழ் & QA`. No real customer contact values are included.

| Operation | Status | Verification |
|---|---|---|
| CREATE | PASS | Checked the available list for matching QA prefix, synthetic phone and example.invalid email. Created one inactive, unassigned New customer with Bronze tier and zero points through Add. HTTP 201. Initial city, state and notes blank. |
| READ | PASS | Reload and separate list and detail GETs agreed. The QA record remained distinct from the existing record. Duplicate retry returned 409 and no second QA row. |
| UPDATE | PASS | Edit changed name as above, segment New to Wholesale, city blank to QA City and notes blank to the literal text `VV_QA_TEST_784613 <note> & QA`. Profile Save Changes then changed state from blank to QA State. Both edits were restricted to the verified QA ID and checked after reload. |
| DELETE and cleanup | BLOCKED | No supported CRM delete endpoint or safe hard-delete workflow found. The unsupported method returned 405 on an invalid ID. No direct database deletion attempted. Final reads confirmed exactly one matching QA row, inactive, no branch, no linked auth user, zero orders, zero spend, zero points and no purchase history. The row remains visible in All and Inactive and contributes to total customer count. |

Source trace and scope of verification

- src/app/api/v1/customers and its [customerId] route use session checks, CRM read/write permissions and business context, with branch checks where applicable. Data Connect operations include ListCustomersByBusiness, GetCustomerById, GetBranchForCustomer, FindDuplicateCustomer, CreateCustomer, UpdateCustomer, OnlineCustomerIds and CustomerPurchases. The detail view also requests the first list page for branch options. List and detail reads were verified through the configured application. There was no direct production SQL inspection.
- dataconnect/schema/schema.gql defines customers with required business, optional branch and optional auth user references. A unique business and phone pair prevents duplicate phone records. Email duplication is checked in the service. Indexes include business with status, segment and branch. sale_orders and loyalty transactions reference customers. Reservation and credit references were considered. No cascade or trigger was identified in available CRM definitions. Live PostgreSQL trigger metadata and complete dependency absence were not independently verified. Create and update paths showed no messaging, payment or stock action. No delete was inferred safe from missing source declarations.
- The existing profile's nine list/detail fields matched across name, phone, email, segment, tier, points, order count, total spent and active status. In-memory reconciliation excluded cancelled orders and cancelled fulfillment, summed nonnegative order amount less refunds in integer paise, and compared against the stored customer total and rendered cards. The first purchase timestamp matched the oldest returned order. No customer amount or invoice identifier was written to the report.
- Remaining gaps include alternate business or staff accounts, true expiry, server log retention, communication preference changes, nonempty online history, physical-device behavior and live database trigger metadata. The duplicate attempt tested phone and email together. Email-only uniqueness was not independently proven. Input checks used ordinary malformed values, Tamil and inert punctuation with parameterized query inspection. No exploitation or exhaustive security assessment is claimed.
- No real customer, transaction, financial account, loyalty balance or business setting was changed. No communications were sent by QA. No source, schema or configuration changes. Temporary browser fault simulation and masks were removed. Edge was returned to the unfiltered CRM list. MOD-04 remains open. MOD-05 has not started.



### MOD-05 · Digital Khata · /dashboard/khata

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open (QA continuation completed)**

5 of 26 modules exercised, 0 closed, 21 awaiting prompts. Eight sub-modules registered so far. MOD-05 recorded 35 cases with 26 PASS, 4 FAIL, 4 BLOCKED and 1 N/A. Cumulative cycle totals are 249 cases with 181 PASS, 29 FAIL, 27 BLOCKED, 4 NOT TESTED and 8 N/A. Fifteen distinct defects remain open across the cycle.

| Scope | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-008 Digital Khata & Credit Ledger | PASS for inspected UI & math | FAIL B13 · F05 BLOCKED, F06 N/A | FAIL B14, B15 · S06 BLOCKED | PASS read/API checks · N09, N10 BLOCKED | FAIL B04 (1366 × 768) |

Each case ID combines `MOD-05-SUB-008-` and the row key. All rows inherit `MOD-05 Digital Khata` and `SUB-008 Digital Khata & Credit Ledger`. TC numbers use the `TC-` prefix. `VIS` means visual test, `FORM` form validation, `SEC` security, `NEG` negative, `VP` viewport simulation, `READ` database read-only via application, `HTTP` unauthenticated HTTP check, `LOCAL` pure in-memory math check and `SOURCE` source/schema inspection. Browser checks used the existing authenticated Microsoft Edge 159 InPrivate session on `http://localhost:8080/dashboard/khata`. Failed cases inherit severity, cause and fix from the bug register. Retest status for all failures is `NOT TESTED`. No fixes applied.

All 16 linked PNGs under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/` are preserved genuine privacy-masked Edge captures from the initial MOD-05 run (interrupted prior to functional, security, negative, reconciliation and reporting completion). An unmasked temporary fault-simulation capture taken during continuation was removed immediately after confirming the simulated 503 error state so no business or account identifier remained in evidence.

#### SUB-008 · Digital Khata & Credit Ledger · /dashboard/khata

The route `src/app/dashboard/khata/page.jsx` wraps `KhataDashboardClient` in `ProtectedShell`. Observed UI includes 4 KPI cards (`Total Credit Exposure`, `Total Overdue`, `Advance Credits`, `Immutable Ledger Entries`), the `Receivables Aging Report` strip (`0–30`, `31–60`, `61–90`, `90+ Days`), two tabs (`Customer Accounts` and `Rules & Reminders`), `Send Overdue Reminders`, `Refresh`, search input, status filter (`All Customers`, `With Outstanding Balance`, `Overdue Only`, `Credit Enabled`), accounts table with `Open Ledger` (and conditional `Remind`), and the slide-over Customer Ledger drawer with PDF/CSV statement links, payment/advance form, credit limit form, manual debit/credit adjustment form, reversal controls and immutable ledger table. Two customers exist in the current business: one real customer and the retained inactive MOD-04 QA customer (`653fc0eb07f4466d8d8407cd5cbb9c47`, `VV_QA_TEST_CRM_261224_784613 தமிழ் & QA`). Both currently have `0` Khata entries, `0` outstanding, `0` advance and credit disabled.

| ID | TC · method | Scenario and reproduction | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| K01 | 01 · VIS | Open `/dashboard/khata` as Business Owner and inspect Customer Accounts tab | Header, 4 KPIs, aging strip, tabs, controls and customer table render cleanly | All sections rendered with `GOLD` plan entitlement active (`entitlementAllowed: true`, no plan restriction notice) and zero horizontal page overflow | PASS | — | [A1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/A1920/A1920_view.png) [A1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/A1366/A1366_view.png) |
| K02 | 01 · VIS | Switch to `Rules & Reminders` tab | Business credit and reminder schedule settings render cleanly | All checkboxes, 4 numeric inputs and Save Settings button rendered cleanly | PASS | — | [R1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R1920/R1920_view.png) [R1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R1366/R1366_view.png) |
| K03 | 01 · VIS | Open Customer Ledger drawer and inspect loading skeleton | Skeleton feedback while fetching ledger | Table skeleton, PDF/CSV buttons and close button rendered cleanly while loading | PASS | — | [KL_loading](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/KL/KL_loading.png) |
| K04 | 01 · VIS | Inspect loaded Customer Ledger drawer layout | KPI summary, payment/limit/adjustment forms, export links and ledger table visible | All drawer sections rendered consistently with no horizontal page overflow | PASS | — | [L1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/L1920/L1920_view.png) [L1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/L1366/L1366_view.png) |
| K05 | 01 · VIS | Request CSV and PDF statements on QA customer only (`?format=csv`, `?format=pdf`) | Valid downloadable CSV and PDF headers/content | CSV: `200`, `text/csv; charset=utf-8`, attachment filename, header present, 9 lines. PDF: `200`, `application/pdf`, `1198` bytes, `%PDF-` magic confirmed | PASS | — | None |
| M01 | 01 · LOCAL | Run pure in-memory math vectors for `round2` and `computeCustomerLedgerSummary` | FIFO aging, partial payment, overpayment advance, debit reversal, `0.1+0.2` rounding and over-limit checks exact | V1 FIFO+partial (`600.55` out, `300` overdue in `31–60`, `300.55` in `0–30`), V2 advance (`150.5`), V3 reversal (`0`), V4 `0.1+0.2` (`0.3`), V7 over-limit (`1100 > 1000`), V8 available with advance (`1150.5`) all exact | PASS | — | None |
| M02 | 01 · DB | Reconcile `GET /api/v1/khata` overview stats against customer rows | All KPIs, aging buckets, counts and entry sums match | All 10 assertions true (`exposure`, `advance`, `overdue`, `activeAccounts`, `overdueCount`, all 4 aging buckets, `totalEntries`). `0` entries, `0` active accounts | PASS | — | None |
| F01 | 02 · FORM | Search `VV_QA_TEST_CRM` and padded `"  VV_QA_TEST_CRM  "`, then clear | Trim spaces, isolate matching QA row and restore list | Matched 1 row for both trimmed and padded search; clear restored full list | PASS | — | None |
| F02 | 02 · FORM | Cycle filter dropdown (`ALL`, `OUTSTANDING`, `OVERDUE`, `ENABLED`) and restore `ALL` | Filter accepts options cleanly and returns consistent row counts | Options applied without error and restored cleanly (`ALL` baseline restored) | PASS | — | None |
| F03 | 02 · FORM | Test Rules & Reminders numeric HTML5 bounds without submitting | Enforce `min`/`max` constraints on all 4 inputs | Limit (`min=0`: `-1` invalid, `0+` valid), Due Days (`1–365`: `0/-1/366` invalid), Days Before Due (`0–60`: `-1/61/91/366` invalid), Repeat Days (`1–90`: `-1/0/91/366` invalid) | PASS | — | [R1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R1366/R1366_view.png) |
| F04 | 02 · LOCAL | Check `updateKhataSettings` server clamping formula with non-numeric strings (`"abc"`) | Reject invalid non-numeric values or fall back safely to finite defaults | `Math.max(0, round2("abc"))`, `daysBeforeDue`, and `overdueRepeatDays` all evaluate to `NaN` with no finite-number guard | FAIL | B13 | None |
| F05 | 02 · FORM | Submit payment, advance, limit update, adjustment and reversal forms | Exercise live write validation | Excluded on shared Cloud DB because ledger writes insert irreversible `platform_audit_logs` rows and no safe isolated delete/reset exists | BLOCKED | — | None |
| F06 | 02 · FORM | Check for standalone customer creation form on Khata page | Test only present forms | No customer creation form exists on `/dashboard/khata` (managed in MOD-04) | N/A | — | None |
| S01 | 03 · HTTP | Request `/dashboard/khata` and `/dashboard/khata/vv-qa-unknown` without credentials | Redirect to login without exposing business data | Both returned `307` redirecting to `/login?reason=unauthenticated&next=...` preserving exact path | PASS | — | None |
| S02 | 03 · HTTP | Request all Khata APIs (`GET`/`PATCH` `/api/v1/khata`, `GET`/`PATCH` `/accounts/[id]`, `GET` `/statement`, `POST` `/transactions`) without credentials | Reject every unauthenticated call with `401` | All 6 endpoints returned `401` | PASS | — | None |
| S03 | 03 · HTTP | Send `DELETE` to `/api/v1/khata`, `/accounts/[id]`, and `/transactions` | Reject unsupported destructive methods | All 3 returned `405` (append-only / immutable ledger enforced at route layer) | PASS | — | None |
| S04 | 03 · SEC | Inspect `localStorage` and `sessionStorage` key names only | No obvious credential/token/secret/session keys stored | `0` sensitive keys in `localStorage` (`0` total) and `0` in `sessionStorage` (`1` total); values not read | PASS | — | None |
| S05 | 03 · LOCAL | Test `csvCell` formula neutralization with `=SUM(1,2)`, `+1+1`, `-2+3`, `@cmd` | Prefix/neutralize leading spreadsheet formula characters | `src/lib/khata/statement.js` only quotes values (`"=SUM(1,2)"`, `"+1+1"`, `"-2+3"`, `"@cmd"`) with no formula-injection neutralization | FAIL | B14 | None |
| S06 | 03 · SEC | Verify cross-tenant, restricted-staff and expired-session isolation | Deny unauthorized access across tenants and roles | Only active Business Owner session available; no alternate tenant, lower-role or expired-session fixture | BLOCKED | — | None |
| S07 | 03 · SOURCE | Inspect multi-tenant query scoping, limits and concurrency locks in `src/lib/khata/service.js` & `schema.gql` | Tenant-scoped indexed query, no silent truncation, durable DB idempotency | `listAllBusinessKhataEntries` queries `platform_audit_logs` across all businesses (capped at `2000`/`1000`), filters `businessId` in JS, and relies on process-local `Map` lock with no unique DB constraint on idempotency key | FAIL | B15 | None |
| N01 | 04 · NEG | Search unique absent string `VV_QA_TEST_NO_MATCH_999` | Explicit empty-results state | Rendered `"No customers match this filter."` | PASS | — | None |
| N02 | 04 · NEG | `GET /api/v1/khata/accounts/not-a-uuid` and `/statement?format=pdf` | Reject malformed UUIDs | Both returned `422 VALIDATION_ERROR` | PASS | — | None |
| N03 | 04 · NEG | `GET /api/v1/khata/accounts/00000000-0000-0000-0000-000000000000` | Reject nonexistent valid UUID safely | Returned `404 NOT_FOUND` | PASS | — | None |
| N04 | 04 · NEG | `PATCH /api/v1/khata` and `POST /api/v1/khata/transactions` with malformed JSON `{bad` | Return JSON parse error | Both returned `400 INVALID_JSON` | PASS | — | None |
| N05 | 04 · NEG | `POST /api/v1/khata/transactions` invalid action/payment/adjustment/reversal variants (9 payloads) | Reject every invalid payload before DB write | Unsupported action, bad customerId, amount `0`, amount `-10`, method `CRYPTO`, direction `SIDEWAYS`, short note `"x"`, bad entryId and short reason `"no"` all returned `422 VALIDATION_ERROR` | PASS | — | None |
| N06 | 04 · NEG | `PATCH /api/v1/khata/accounts/[QA_ID]` with `{ creditLimit: -50 }` | Reject negative credit limit | Returned `422 VALIDATION_ERROR` (no write performed) | PASS | — | None |
| N07 | 04 · NEG | Simulate `503` on `GET /api/v1/khata` via CDP Fetch interception | Show unavailable error state with Retry | Rendered `Digital Khata Unavailable`, simulated outage message and `Retry` button | PASS | — | None |
| N08 | 04 · NEG | Restore live API and click `Retry` | Recover full customer accounts table | Recovered cleanly (`2` rows, error cleared) | PASS | — | None |
| N09 | 04 · NEG | Trigger duplicate payment, over-limit approval, reversal of reversal and sales-return credit | Verify server enforcement end-to-end | Would insert irreversible `platform_audit_logs` financial entries on shared Cloud DB; not executed | BLOCKED | — | None |
| N10 | 04 · NEG | Trigger `Send Overdue Reminders` or single `Remind` button | Avoid real external notifications | Excluded to prevent SMS/WhatsApp/notification side effects | BLOCKED | — | None |
| V1920 | 05 · VP | Inspect `1920 × 1080` across Accounts, Rules & Reminders and Ledger drawer | Fit width, controls reachable, no overflow | No page overflow; table `1378/1378`; `0` button interceptions | PASS | — | [A1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/A1920/A1920_view.png) [R1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R1920/R1920_view.png) [L1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/L1920/L1920_view.png) |
| V1366 | 05 · VP | Inspect `1366 × 768` across Accounts, Rules & Reminders and Ledger drawer | Fit width, controls reachable, no overflow | No page overflow; table `1012/1012`; `Open Ledger` (`right-8`) on row 1 intercepted by `Open Business AI Assistant` | FAIL | B04 | [A1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/A1366/A1366_view.png) [R1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R1366/R1366_view.png) [L1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/L1366/L1366_view.png) |
| V768 | 05 · VP | Inspect `768 × 1024` across Accounts, Rules & Reminders and Ledger drawer | Fit width, controls reachable, no overflow | No page overflow; table `728/774` (local scroll); `0` button interceptions | PASS | — | [A768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/A768/A768_view.png) [R768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R768/R768_view.png) [L768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/L768/L768_view.png) |
| V390 | 05 · VP | Inspect `390 × 844` across Accounts, Rules & Reminders and Ledger drawer | Fit width, controls reachable, no overflow | No page overflow; table `356/774` (local scroll); `0` button interceptions | PASS | — | [A390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/A390/A390_view.png) [R390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R390/R390_view.png) [L390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/L390/L390_view.png) |
| V360 | 05 · VP | Inspect `360 × 800` across Accounts, Rules & Reminders and Ledger drawer | Fit width, controls reachable, no overflow | No page overflow; table `326/774` (local scroll); `0` button interceptions | PASS | — | [A360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/A360/A360_view.png) [R360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/R360/R360_view.png) [L360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-05/SUB-008/L360/L360_view.png) |

#### Defect register update

Four unique issues affected MOD-05: B04 (existing repeat) and B13–B15 (new). Two High/Medium architectural/security defects and two Medium defects. No fixes applied. Retest status for all defects is `NOT TESTED`.

| Bug | Severity and cases | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B04 | Medium · V1366 | At `1366 × 768` on Customer Accounts, the floating `Open Business AI Assistant` button visually overlaps and intercepts pointer hits (`right-8`) on row 1's `Open Ledger` button (also visible in `A1366_view.png`). | Reposition or reserve space for the floating assistant launcher so it never overlaps table row action buttons or form controls. |
| B13 | Medium · F04 | `updateKhataSettings` in `src/lib/khata/service.js` (lines 169–196) computes `Math.max(0, round2(val))`, `daysBeforeDue` and `overdueRepeatDays` without finite-number validation. Passing non-numeric strings produces `NaN`. | Validate all numeric fields with `Number.isFinite(...)` and return `422 VALIDATION_ERROR` before saving to `platform_configs`. |
| B14 | Medium · S05 | `csvCell` in `src/lib/khata/statement.js` (lines 3–6) quotes values without neutralizing leading spreadsheet formula triggers (`=`, `+`, `-`, `@`). Customer names or notes starting with those characters export verbatim into CSV statements. | Prefix any cell value starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`) before CSV escaping. |
| B15 | High · S07 | `platform_configs` (`KHATA_SETTINGS:*`, `KHATA_ACC:*`) has no foreign keys to `businesses`/`customers` and no index on `category`. `listAllBusinessKhataEntries` queries `platform_audit_logs` (`targetType = "KHATA_ENTRY"`) across **all** businesses with a hard `limit: 2000` (and `1000` per customer) before filtering `businessId` in JS, risking silent balance/aging truncation as volume grows. Idempotency relies on a process-local `Map` lock (`globalThis.__vvKhataLocks`) with no unique DB constraint on `(target_type, reason)`. Note also UI `idempotencyKey` uses `Date.now()`, so rapid retries with new timestamps are not deduplicated. | Introduce dedicated `khata_accounts` and `khata_entries` tables with `business_id`/`customer_id` foreign keys, proper indexes, and a unique `(business_id, idempotency_key)` constraint; reuse a stable client-side idempotency token per form submission. |

#### Database safety, storage mapping and cleanup

- **Storage mapping (`dataconnect/schema/schema.gql`)**:
  - `KHATA_SETTINGS:<businessId>` and `KHATA_ACC:<customerId>` → `platform_configs` (`config_key varchar(80)` unique, `category varchar(40)`, `value_json text`).
  - Ledger entries → `platform_audit_logs` (`target_type = "KHATA_ENTRY"`, `target_id = <customerId>`, `reason = <idempotencyKey>`, `metadata_json text`). Indexed on `actorUserId` and `(targetType, targetId)`.
  - Entitlement lookup → `subscriptions` (`businessId`, `status`, `planCode`).
- **CRUD summary**:
  - **READ**: **PASS** (overview reconciliation across 2 customers, QA statement CSV & PDF exports).
  - **CREATE / UPDATE / DELETE (Khata accounts & ledger entries)**: **BLOCKED** — append-only `platform_audit_logs` has no supported delete endpoint (`DELETE` returns `405` on all 3 routes). Writing test credit/debit/payment/adjustment/reversal rows to the shared Cloud Database would leave permanent audit/financial records.
- **Cleanup status**: **Clean — 0 MOD-05 QA records created.** Verified live via `GET /api/v1/khata`: `totalEntries: 0`, `activeAccounts: 0`, and retained inactive MOD-04 QA customer (`653fc0eb07f4466d8d8407cd5cbb9c47`) has `hasAccount: false`, `isEnabled: false`, `entryCount: 0`, `outstandingBalance: 0`, `advanceBalance: 0`. No real customer accounts, balances, settings or notifications were touched. No source, schema or configuration edits were made.
- **Remaining gaps**: End-to-end live credit/debit/payment/reversal persistence, POS-to-Khata credit checkout integration, cross-tenant/restricted-role access, expired-session handling, physical mobile devices and reminder dispatch remain `BLOCKED` pending an isolated staging/test database or separate approval.

#### MOD-05 Completion Summary

All five mandatory testing categories (`TC-01` to `TC-05`) have recorded results for `SUB-008 Digital Khata & Credit Ledger`. All 35 test cases have valid statuses (`26 PASS`, `4 FAIL`, `4 BLOCKED`, `1 N/A`), all 16 preserved privacy-masked screenshots are linked, all defects (`B04`, `B13`–`B15`) are documented with root cause and recommended fixes, and database safety/cleanup is verified (`0` MOD-05 records created). **MOD-05 is closed for this safe production QA phase (with documented `BLOCKED` live-write items). MOD-06 has not started.**


### MOD-06 · Store Pickup & Reservations · /dashboard/pickup

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

6 of 26 modules exercised, 0 closed, 20 awaiting prompts. Nine sub-modules registered so far. MOD-06 recorded 35 cases with 24 PASS, 6 FAIL, 3 BLOCKED and 2 N/A. Cumulative cycle totals are 284 cases with 205 PASS, 35 FAIL, 30 BLOCKED, 4 NOT TESTED and 10 N/A. Twenty-one distinct defects remain open across the cycle.

| Scope | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-009 Store Pickup & Reservations Management | PASS (`P06` N/A) | FAIL `B21` · `F05` N/A, `F06` BLOCKED | FAIL `B17`, `B18`, `B20` · `S07` BLOCKED | FAIL `B16`, `B19` · `N11` BLOCKED | PASS (`B04` visual overlap noted on `R1366`) |

Each case ID combines `MOD-06-SUB-009-` and the row key. All rows inherit `MOD-06 Store Pickup & Reservations` and `SUB-009 Store Pickup & Reservations Management`. `VIS` means visual test, `FORM` form validation, `SEC` security, `NEG` negative, `VP` viewport simulation, `READ` database read-only via application, `HTTP` unauthenticated HTTP check, `LOCAL` pure in-memory logic check and `SOURCE` source/schema inspection. Browser checks used the existing authenticated Microsoft Edge 159 InPrivate session on `http://localhost:8080/dashboard/pickup`. Failed cases inherit severity, cause and fix from the bug register. Retest status for all failures is `NOT TESTED`. No source, schema or configuration edits made.

The 7 linked PNGs under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/` are genuine privacy-masked Edge captures (`Q1920`, `Q1366`, `Q768`, `Q390`, `Q360`, `B1366`, `R1366`) masking the sidebar identity, customer name/phone cells, active-hold column and textarea. No real customer phone numbers or names are retained in the report.

#### Live module inventory (actual discovered UI)

`src/app/dashboard/pickup/page.jsx` wraps `PickupDashboardClient` in `ProtectedShell`. Observed features:
- **In-Store Pickup Only** policy banner (home delivery, courier shipping, AWB and delivery partners explicitly disabled).
- **6 KPI summary cards**: `Pending`, `Confirmed`, `Ready for Visit`, `Completed`, `Cancelled`, `Expired`.
- **3 tabs**:
  1. `Reservations` (queue): search input (reservation ID, customer, product, branch), status filter (`ALL`, `PENDING`, `CONFIRMED`, `READY_FOR_VISIT`, `COMPLETED`, `CANCELLED`, `EXPIRED`), table columns (`Reservation`, `Customer`, `Branch`, `Items`, `Status / Expiry`, `Actions`), conditional row actions (`Approve`, `Ready`, `Complete POS`, `Cancel`) and `Verify OTP & Bill at POS` modal.
  2. `Branch Reports`: table showing `Branch`, `Active Holds`, `Completed`, `Cancelled`, `Expired`.
  3. `Rules`: checkboxes (`Enable Store Pickup Reservations`, `Require manual approval before confirming`, `Allow customer self-cancellation`), numeric inputs (`Reservation Duration (hours)`, `Max Active Reservations / Customer`), `Pickup Instructions` textarea and `Save Rules`.
- **Header action buttons**: `Release Expired` and `Refresh`.
- **Not present on `/dashboard/pickup`**: New reservation creation form, customer/product selector dialog, pickup date/time picker, calendar/schedule view, edit-reservation form or separate detail route (reservations are created upstream via storefront customer flow, excluded from Business Owner scope).

#### SUB-009 · Store Pickup & Reservations Management

| ID | TC · method | Scenario and reproduction | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| P01 | 01 · VIS | Open `/dashboard/pickup` as Business Owner and inspect Queue tab | Banner, 6 KPIs, 3 tabs, search/filter, actions and table render cleanly | All sections rendered with `GOLD` plan entitlement active (`entitlementAllowed: true`) and 7 existing reservations (`3 COMPLETED`, `4 CANCELLED`) | PASS | — | [Q1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q1920/Q1920_view.png) [Q1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q1366/Q1366_view.png) |
| P02 | 01 · READ | Reconcile `GET /api/v1/pickup` counts against returned `reservations` array | All 7 status/total counts match | `total: 7`, `PENDING: 0`, `CONFIRMED: 0`, `READY_FOR_VISIT: 0`, `COMPLETED: 3`, `CANCELLED: 4`, `EXPIRED: 0` (`countsMatch: true`) | PASS | — | [Q1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q1366/Q1366_view.png) |
| P03 | 01 · VIS | Open `Branch Reports` tab and reconcile totals | Branch rows sum to KPI totals | 3 branches (`0/3/2/0`, `0/0/1/0`, `0/0/1/0`) summing to `0` active, `3` completed, `4` cancelled, `0` expired | PASS | — | [B1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/B1366/B1366_view.png) |
| P04 | 01 · VIS | Open `Rules` tab and inspect controls | Checkboxes, numeric fields, textarea and Save button render | 3 checkboxes, 2 numeric inputs, 1 textarea and Save Rules rendered cleanly | PASS | — | [R1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/R1366/R1366_view.png) |
| P05 | 01 · VIS | Inspect action buttons for `COMPLETED` and `CANCELLED` reservations | Terminal reservations offer no mutation buttons | Terminal rows show badges, expiry and linked POS sale number with no Approve/Ready/Complete/Cancel buttons | PASS | — | [Q1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q1366/Q1366_view.png) |
| P06 | 01 · VIS | Check for reservation creation form, calendar/schedule view, date/time picker and detail page | Test only present UI | None exist on `/dashboard/pickup`; reservations originate from storefront flow | N/A | — | None |
| F01 | 02 · FORM | Search `VV_QA_TEST_NO_MATCH_999` then clear | Explicit empty state and full list restore | Rendered `"No reservations found."`; clearing restored all 7 rows | PASS | — | None |
| F02 | 02 · FORM | Cycle `main select` status filter across all 7 statuses and restore `ALL` | Filter accurately isolates matching rows | `ALL: 7`, `COMPLETED: 3`, `CANCELLED: 4`; `PENDING`, `CONFIRMED`, `READY_FOR_VISIT`, `EXPIRED` showed empty row; `ALL` restored 7 | PASS | — | None |
| F03 | 02 · FORM | Test `Rules` numeric HTML5 bounds without submitting | UI limits match server policy limits | Duration `min=1, max=168` (`-1/0/169` invalid) and Max Active `min=1, max=20` (`-1/0/21` invalid), exceeding default global policy clamps (`72h` and `5`) without warning | FAIL | B21 | [R1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/R1366/R1366_view.png) |
| F04 | 02 · LOCAL | Check `updateBusinessPickupSettings` clamping with `"abc"`, `-5`, `999` | Safe finite fallback and clamping | `"abc"` → `24`, `-5` → `1`, `999` → `72` (global max) | PASS | — | None |
| F05 | 02 · FORM | Test customer/product/quantity/date/time reservation creation form | Validate inputs on creation form | No creation form exists on `/dashboard/pickup` | N/A | — | None |
| F06 | 02 · FORM | Submit `Rules` save or OTP conversion modal on real reservations | Verify live write validation | Excluded to avoid altering business pickup settings or real customer/inventory state | BLOCKED | — | None |
| S01 | 03 · HTTP | Request `/dashboard/pickup` and `/dashboard/pickup/vv-qa-unknown` without credentials | Redirect to login preserving `next` | Both returned `307` redirecting to `/login?reason=unauthenticated&next=...` | PASS | — | None |
| S02 | 03 · HTTP | Request `GET`/`PATCH` `/api/v1/pickup` and `POST /api/v1/pickup/actions` without credentials | Reject with `401` | All 3 returned `401` | PASS | — | None |
| S03 | 03 · HTTP | Send `DELETE` to `/api/v1/pickup` and `/api/v1/pickup/actions` | Reject unsupported destructive methods | Both returned `405` | PASS | — | None |
| S04 | 03 · READ | Inspect `GET /api/v1/pickup` response and source scoping | No unnecessary OTP exposure; branch-scoped reads; tenant-indexed queries | Live response returned `hasPlaintextOtpField: true`; `listReservations` queries across all businesses (`limit: 500`) before JS filtering; `canAccessBranchForPickup` is not applied in overview, transition or cancel | FAIL | B18 | None |
| S05 | 03 · SOURCE | Inspect `getReservationById` in `src/lib/pickup/service.js` | Enforce `targetType === "STORE_RESERVATION"` | Query omits `targetType` and checks `=== "WRONG"` instead of `!== PICKUP_TARGET_TYPE` | FAIL | B17 | None |
| S06 | 03 · SOURCE | Inspect `verifyReservationByCodeOrOtp` OTP verification | Rate-limit or lock out repeated OTP attempts | Plain string equality check on 6-digit OTP with no attempt counter, lockout or rate limiting | FAIL | B20 | None |
| S07 | 03 · SEC | Test cross-tenant, restricted-branch staff and real session expiry | Enforce tenant and branch isolation | Only active Business Owner session available; no alternate tenant, staff or expired-session fixture | BLOCKED | — | None |
| N01 | 04 · NEG | Search unique absent string `VV_QA_TEST_NO_MATCH_999` | Explicit empty-state message | Rendered `"No reservations found."` | PASS | — | None |
| N02 | 04 · NEG | Send malformed JSON `{bad` to `PATCH /api/v1/pickup` and `POST /api/v1/pickup/actions` | Reject invalid JSON | Both returned `400 INVALID_JSON` | PASS | — | None |
| N03 | 04 · NEG | Send unsupported action `VV_QA_UNKNOWN` to `POST /api/v1/pickup/actions` | Reject unsupported action | Returned `422 VALIDATION_ERROR` | PASS | — | None |
| N04 | 04 · NEG | Send `APPROVE`, `CANCEL` and `CONVERT_TO_SALE` with nonexistent UUID `00000000-0000-0000-0000-000000000000` | Reject safely | All 3 returned `404 NOT_FOUND` | PASS | — | None |
| N05 | 04 · NEG | Send `APPROVE` with malformed UUID `"not-a-uuid"` | Reject malformed identifier safely | Returned `404 NOT_FOUND` (no error leak; minor status inconsistency vs `422` in other modules) | PASS | — | None |
| N06 | 04 · NEG | Send `VERIFY_OTP` with empty code, missing OTP and nonexistent code | Reject safely with accurate codes | Returned `422 VALIDATION_ERROR`, `422 OTP_REQUIRED` and `404 NOT_FOUND` respectively | PASS | — | None |
| N07 | 04 · NEG | Simulate `503` on `GET /api/v1/pickup` then restore live API and click `Retry` | Display error state with Retry and recover | Rendered `Reservations Unavailable` + simulated outage message + `Retry`; clicking `Retry` restored all 7 rows | PASS | — | None |
| N08 | 04 · LOCAL | Verify `transitionStoreReservation` transition matrix | Allow only valid forward steps | Only `PENDING → CONFIRMED` and `CONFIRMED → READY_FOR_VISIT` permitted; `PENDING → READY_FOR_VISIT`, `COMPLETED → CONFIRMED`, `CANCELLED → READY_FOR_VISIT`, `EXPIRED → CONFIRMED` rejected | PASS | — | None |
| N09 | 04 · SOURCE | Inspect `convertReservationToPosSale` failure path | Restore reserved stock if POS billing fails | Releases `reservedQuantity` before `createSaleOrder`; on failure (`!saleRes.ok`) returns error with comment only and **no re-reservation code** | FAIL | B16 | None |
| N10 | 04 · SOURCE | Inspect `GET /api/v1/pickup` read handler | `GET` remains idempotent and side-effect free | Calls `releaseExpiredReservations(businessId)` on every `GET`, mutating inventory/audit rows and triggering expiry notifications during reads | FAIL | B19 | None |
| N11 | 04 · NEG | Trigger live approve, ready, cancel, complete, duplicate reservation or expire sweep | Verify end-to-end mutations safely | Excluded because no isolated reservation/inventory fixtures exist on shared Cloud DB | BLOCKED | — | None |
| V1920 | 05 · VP | Inspect `1920 × 1080` Queue tab | Fit width, controls reachable | No page overflow; table `1378/1378`; `0` button interceptions | PASS | — | [Q1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q1920/Q1920_view.png) |
| V1366 | 05 · VP | Inspect `1366 × 768` Queue tab (and visual check of `R1366`) | Fit width, controls reachable | Queue: no overflow, table `1012/1012`, `0` button interceptions. Visual overlap of `AI Help` over right edge of `Rules` input area noted under `B04` | PASS | — | [Q1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q1366/Q1366_view.png) [R1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/R1366/R1366_view.png) |
| V768 | 05 · VP | Inspect `768 × 1024` Queue tab | Fit width, controls reachable | No page overflow; table `728/728`; `0` button interceptions | PASS | — | [Q768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q768/Q768_view.png) |
| V390 | 05 · VP | Inspect `390 × 844` Queue tab | Fit width, controls reachable | No page overflow; table `356/619` (local horizontal scroll); `0` button interceptions | PASS | — | [Q390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q390/Q390_view.png) |
| V360 | 05 · VP | Inspect `360 × 800` Queue tab | Fit width, controls reachable | No page overflow; table `326/619` (local horizontal scroll); `0` button interceptions | PASS | — | [Q360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/Q360/Q360_view.png) |

#### Defect register update

Six new defects (`B16`–`B21`) recorded in MOD-06 (3 High, 2 Medium, 1 Low), plus repeat visual note of `B04` on `R1366`. No fixes applied. Retest status for all defects is `NOT TESTED`.

| Bug | Severity and cases | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B16 | High · N09 | `convertReservationToPosSale` (`src/lib/pickup/service.js` lines 889–921) releases branch `reservedQuantity` before calling `createSaleOrder`. When `createSaleOrder` returns `!saleRes.ok`, it leaves a comment `// Re-reserve if POS billing failed` with no re-reservation logic, leaving inventory unprotected while the reservation stays active. | Perform release and POS sale atomically or explicitly re-reserve the released quantities (and log movement) whenever `createSaleOrder` fails. |
| B17 | High · S05 | `getReservationById` (`src/lib/pickup/service.js` line 264) does not fetch `targetType` in `GetStoreReservation` and checks `data.platformAuditLog.targetType === "WRONG"` instead of `!== "STORE_RESERVATION"`. | Select `targetType` in GraphQL and reject any record whose `targetType !== PICKUP_TARGET_TYPE`. |
| B18 | High · S04 | `GET /api/v1/pickup` returns plaintext 6-digit `otp` and `qrPayload` (confirmed live: `hasPlaintextOtpField: true`). `listReservations` queries `platform_audit_logs` across all businesses (`limit: 500`) before JS filtering. `canAccessBranchForPickup` is not enforced in overview, transition or cancel paths. | Strip `otp` and `qrPayload` via `sanitizeReservationForPos` in business API responses, move reservations to a dedicated indexed `store_reservations` table scoped by `business_id`/`branch_id`, and enforce branch access on all staff actions. |
| B19 | Medium · N10 | `GET /api/v1/pickup` invokes `releaseExpiredReservations(businessId)` on every read, causing DB writes (`inventoryItems`, `stockMovements`, `platformAuditLogs`) and potential expiry notifications inside an HTTP `GET` handler. | Move expiry sweeping to a scheduled background job or explicit `POST` action (`EXPIRE_SWEEP`), keeping `GET /api/v1/pickup` strictly read-only. |
| B20 | Medium · S06 | `verifyReservationByCodeOrOtp` checks the 6-digit OTP using plain equality with no rate limiting, attempt tracking or lockout. | Add per-reservation failed-attempt counter, temporary lockout and constant-time comparison (`crypto.timingSafeEqual`). |
| B21 | Low · F03 | `Rules` tab allows `max="168"` hours and `max="20"` active reservations, while the server clamps to global policy defaults (`72h` and `5`). | Pass the active global policy caps in the overview response and bind UI `max` attributes (and helper text) to those live limits. |

#### Database integration, safety and cleanup

- **Schema mapping (`dataconnect/schema/schema.gql`)**:
  - Dedicated `inventory_reservations` (`InventoryReservation`) table exists with `business_id`, `branch_id`, `product_id`, `sale_order_id`, `sale_item_id`, `quantity`, `status`, `expires_at` and unique `(saleOrderId, saleItemId)`.
  - However, `/dashboard/pickup` (`src/lib/pickup/service.js`) stores pickup reservations in `platform_audit_logs` (`target_type = "STORE_RESERVATION"`, `target_id = businessId`, `reason = reservationCode`, `result = status`, `metadata_json text`) and pickup settings in `platform_configs` (`PICKUP_SETTINGS:<businessId>`, `PICKUP_GLOBAL_POLICY`). Inventory holds mutate `inventory_items.reservedQuantity` and append `stock_movements` (`PICKUP_RESERVE`, `PICKUP_RELEASE`).
- **CRUD summary**:
  - **READ**: **PASS** (`GET /api/v1/pickup` reconciled `7` reservations and `3` branch reports).
  - **CREATE / UPDATE / DELETE**: **BLOCKED** — creating/modifying/cancelling/completing reservations would reserve or alter real branch inventory, insert `stock_movements` and `platform_audit_logs` rows, and potentially dispatch SMS/WhatsApp notifications. `DELETE` returns `405` on both routes.
- **Cleanup status**: **Clean — 0 MOD-06 QA records created.** No real reservations, inventory holds, customer records, settings or notifications were modified. Branch switcher restored to `All branches`. No source, schema or configuration edits were made.
- **Blocked items**: Live reservation write lifecycle (`F06`, `N11`), cross-tenant/restricted-role/expired-session isolation (`S07`), and physical-device checks require an isolated staging/test DB or separate fixtures.

#### MOD-06 Completion Summary

All five mandatory testing categories (`TC-01` to `TC-05`) have recorded results for `SUB-009 Store Pickup & Reservations Management`. All 35 test cases have valid statuses (`24 PASS`, `6 FAIL`, `3 BLOCKED`, `2 N/A`), 7 genuine privacy-masked Edge screenshots are linked under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-06/SUB-009/`, 6 new defects (`B16`–`B21`) are documented with root causes and fixes, and database safety/cleanup is verified (`0` MOD-06 records created). **MOD-06 is complete for this safe QA phase. MOD-07 has not started.**


### MOD-07 · Product Management · /dashboard/products

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

7 of 26 modules exercised, 0 closed, 19 awaiting prompts. Twelve sub-modules registered so far. MOD-07 recorded 48 cases with 33 PASS, 5 FAIL, 6 BLOCKED, 2 NOT TESTED and 2 N/A. Cumulative cycle totals are 332 cases with 238 PASS, 40 FAIL, 36 BLOCKED, 6 NOT TESTED and 12 N/A. Twenty-four distinct defects remain open across the cycle.

| Sub-module | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-010 Product Listing & Catalog | PASS (`L05` N/A) | PASS | PASS (`S04` BLOCKED) | PASS | PASS |
| SUB-011 Product Creation & Editing | FAIL `B22` | FAIL `B24` · `EF04` BLOCKED | PASS (`ES04` BLOCKED) | PASS (`EN05` BLOCKED) | PASS at `1366` · `EV_OTHER` NOT TESTED |
| SUB-012 Product Categories, Variants & Attributes | FAIL `B23` · `C03` N/A | PASS (`CF03` BLOCKED) | PASS (`CS02` BLOCKED) | FAIL `B24` | FAIL `B04` (`C1366`) · `CV_OTHER` NOT TESTED |

Each case ID combines `MOD-07-`, its section's `SUB-` number and row key. All rows inherit `MOD-07 Product Management`. Browser observations used the existing authenticated Microsoft Edge 159 InPrivate session on `http://localhost:8080/dashboard/products`. The 8 linked PNGs under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/` are genuine privacy-masked Edge captures masking sidebar identity details. No real products, categories, variants, inventory quantities, prices or settings were modified.

#### Live module inventory (actual discovered UI)

- **Summary KPIs**: `Total Products` (`50`), `Active Products` (`50`), `Variant Products` (`0`), `Categories` (`5`).
- **Tabs & actions**: `Products`, `Categories (5)`, `+ Add Category`, `+ Add Product`, Grid/List toggle, search input, Category filter, Product Type filter, Status chips (`All`, `Active`, `Inactive`), pagination (`pageSize=10`).
- **Product fields (`ProductFormFields.jsx`)**: Name, SKU, Barcode, Category, Branch Scope, Brand, Unit (`PCS/KG/G/L/ML/BOX/PACK/DOZEN/SET`), Product Type (`SIMPLE` / `VARIANT`), Image URL (no file upload), Cost Price, Selling Price, HSN/SAC Code, Tax Classification (`TAXABLE` / `EXEMPT` / `ZERO_RATED` / `NON_GST`), Tax Rate / GST slab, Tax Inclusive, Description, inline Variants array (name, SKU, barcode, cost/selling price) and Active status.
- **Not present**: Bulk selection/actions, import/export, barcode generator, product duplication, file/image upload, parent/child category hierarchy, category delete/archive UI, separate product attributes manager.

#### SUB-010 · Product Listing & Catalog (18 cases: 16 PASS, 1 BLOCKED, 1 N/A)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| L01 | 01 · VIS | Open `/dashboard/products` | Header, 4 KPIs, tabs, filters and product cards render | All sections rendered cleanly with 50 products across 5 pages | PASS | — | [P1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P1920/P1920_view.png) [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P1366/P1366_view.png) |
| L02 | 01 · VIS | Check catalog card display | Category, SKU, name, Active badge and image render | Card layout rendered cleanly with crisp hierarchy | PASS | — | [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P1366/P1366_view.png) |
| L03 | 01 · READ | Reconcile `GET /api/v1/products?pageSize=50` summary vs rows | All 4 KPI counts match | `total: 50`, `active: 50`, `variant: 0`, `categories: 5` (`calcMatch: true`) | PASS | — | None |
| L04 | 01 · READ | Check image URL presence and pricing sanity | Valid metadata across catalog | `50/50` have images, `0` with `costPrice > sellingPrice`, `0` with `sellingPrice = 0`, all `50` `EXEMPT` at `0%` GST | PASS | — | None |
| L05 | 01 · VIS | Inspect bulk actions, import/export, barcode generator | Test present tools | Not present on `/dashboard/products` | N/A | — | None |
| F01 | 02 · READ | Search by name (`Arai Keerai`), SKU (`VEG-002`), barcode (`8901058000021`), absent string | Isolate exact matches and return 0 for absent | `1`, `1`, `1`, `0` respectively | PASS | — | None |
| F02 | 02 · READ | Paginate `page=1`, `page=2`, `page=999` (`pageSize=10`) | Distinct pages, clamp out-of-range | `totalPages: 5`, `p1p2Overlap: 0`, `p999` clamped to `5` | PASS | — | None |
| S01 | 03 · HTTP | Request `/dashboard/products` and detail route unauthenticated | Redirect to login preserving `next` | Both returned `307` preserving exact `next` | PASS | — | None |
| S02 | 03 · HTTP | Request product/category APIs unauthenticated | Reject with `401` | All 7 `GET`/`POST`/`PATCH` routes returned `401` | PASS | — | None |
| S03 | 03 · HTTP | Send `DELETE` to product and category routes | Reject unsupported delete | Both returned `405` | PASS | — | None |
| S04 | 03 · SEC | Cross-tenant / restricted-role / expired-session isolation | Deny unauthorized access | Only active Business Owner session available | BLOCKED | — | None |
| N01 | 04 · READ | Query `VV_QA_TEST_NO_MATCH_999` | Empty result safely | Returned `0` rows | PASS | — | None |
| N02 | 04 · NEG | `GET /api/v1/products/not-a-uuid` and zero UUID | Reject invalid & missing IDs | `422 VALIDATION_ERROR` and `404 NOT_FOUND` | PASS | — | None |
| V1920 | 05 · VP | `1920 × 1080` catalog view | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P1920/P1920_view.png) |
| V1366 | 05 · VP | `1366 × 768` catalog view | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P1366/P1366_view.png) |
| V768 | 05 · VP | `768 × 1024` catalog view | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P768/P768_view.png) |
| V390 | 05 · VP | `390 × 844` catalog view | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P390/P390_view.png) |
| V360 | 05 · VP | `360 × 800` catalog view | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-010/P360/P360_view.png) |

#### SUB-011 · Product Creation & Editing (18 cases: 12 PASS, 2 FAIL, 3 BLOCKED, 1 NOT TESTED)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| E01 | 01 · VIS | Open `+ Add Product` modal and inspect layout | Clean modal with all form sections | Rendered cleanly with clear labels and required markers | PASS | — | [F1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-011/F1366/F1366_modal.png) |
| E02 | 01 · VIS | Open `/dashboard/products/[firstId]` detail page | Detail summary, form, Save and Reset | Rendered `Product Details`, `Save Changes`, `Reset` cleanly | PASS | — | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-011/D1366/D1366_view.png) |
| E03 | 01 · VIS | Inspect `Create Product` modal ARIA role | `role="dialog"` present | `roleDialog: false` (missing accessible dialog role) | FAIL | B22 | [F1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-011/F1366/F1366_modal.png) |
| EF01 | 02 · FORM | Inspect HTML5 constraints on Name and SKU | Required & length constraints set | `nameReq: true` (`2–160`), `skuReq: true` | PASS | — | [F1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-011/F1366/F1366_modal.png) |
| EF02 | 02 · NEG | `POST /api/v1/products` invalid name, SKU, negPrice, tax>100, exempt+tax, badHSN | Reject each with `422` | All 6 returned `422 VALIDATION_ERROR` before DB write | PASS | — | None |
| EF03 | 02 · SOURCE | Check `costPrice > sellingPrice` validation | Warn or reject inverted pricing | `validateNormalizedProductFields` allows `costPrice > sellingPrice` with no error or warning | FAIL | B24 | None |
| EF04 | 02 · FORM | Create/edit persistent `VV_QA_TEST_` product | Verify full CRUD lifecycle | Excluded: no `DELETE` route exists (`405`), would leave permanent row in production catalog | BLOCKED | — | None |
| ES01 | 03 · SEC | `POST /api/v1/products` with `imageUrl: "javascript:alert(1)"` | Reject non-http(s) URL | Returned `422 VALIDATION_ERROR` | PASS | — | None |
| ES02 | 03 · SEC | `POST /api/v1/products` with extra field `isPublished: true` | Reject mass assignment | Returned `422 VALIDATION_ERROR` | PASS | — | None |
| ES03 | 03 · HTTP | Anonymous `POST`/`PATCH` product endpoints | Reject with `401` | Both returned `401` | PASS | — | None |
| ES04 | 03 · SEC | Cross-tenant / restricted-role / expired-session | Deny unauthorized edits | Only active owner session available | BLOCKED | — | None |
| EN01 | 04 · NEG | `POST /api/v1/products` with malformed JSON `{bad` | Return `400` | Returned `400 INVALID_JSON` | PASS | — | None |
| EN02 | 04 · NEG | `POST /api/v1/products` with duplicate SKU (`VEG-002`) | Reject duplicate SKU | Returned `409 CONFLICT` | PASS | — | None |
| EN03 | 04 · NEG | `POST /api/v1/products` with `productType: "VARIANT", variants: []` | Reject empty variants | Returned `422 VALIDATION_ERROR` | PASS | — | None |
| EN04 | 04 · NEG | Open `/dashboard/products/not-a-uuid` | Show unavailable state | Rendered `Product Unavailable` cleanly | PASS | — | None |
| EN05 | 04 · NEG | Duplicate submit / refresh mid-form on live write | Safe recovery without duplicates | Requires live product write (no safe delete) | BLOCKED | — | None |
| EV1366 | 05 · VP | Inspect modal & detail page at `1366 × 768` | Clean fit and readable fields | Both rendered cleanly without clipping | PASS | — | [F1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-011/F1366/F1366_modal.png) [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-011/D1366/D1366_view.png) |
| EV_OTHER | 05 · VP | Modal & detail at `1920`, `768`, `390`, `360` | Full responsive matrix | Not separately captured in this run | NOT TESTED | — | None |

#### SUB-012 · Product Categories, Variants & Attributes (12 cases: 5 PASS, 3 FAIL, 2 BLOCKED, 1 NOT TESTED, 1 N/A)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| C01 | 01 · VIS | Open `Categories (5)` tab at `1366 × 768` | Balanced 4-column KPI strip & cards | KPI cards wrapped awkwardly to 3 + 1 orphan row (`CATEGORIES 5`) | FAIL | B23 | [C1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-012/C1366/C1366_view.png) |
| C02 | 01 · VIS | Open `+ Add Category` modal | Modal opens with validation attrs | Opened cleanly with `nameRequired: true`, `min=2`, `max=100` | PASS | — | None |
| C03 | 01 · VIS | Check category hierarchy, delete/archive UI, attributes manager | Test present features | None exist (flat categories, inline variants JSON only) | N/A | — | None |
| CF01 | 02 · NEG | `POST /api/v1/products/categories` with `{bad` and `{ name: "X" }` | Reject invalid payloads | Returned `400 INVALID_JSON` and `422 VALIDATION_ERROR` | PASS | — | None |
| CF02 | 02 · SOURCE | Inspect variant validation in `src/lib/product/service.js` | Require unique SKU & non-negative price | Validates `SKU_REGEX`, duplicate variant SKU and `costPrice/sellingPrice >= 0` | PASS | — | None |
| CF03 | 02 · FORM | Create/edit persistent `VV_QA_TEST_` category or variant | Verify CRUD persistence | Excluded: no `DELETE` route exists (`405`) | BLOCKED | — | None |
| CS01 | 03 · HTTP | Anonymous category APIs and `DELETE` | Reject `401` / `405` | All `GET`/`POST`/`PATCH` `401`; `DELETE` `405` | PASS | — | None |
| CS02 | 03 · SEC | Cross-tenant / restricted-role category edits | Deny unauthorized access | Only active owner session available | BLOCKED | — | None |
| CN01 | 04 · NEG | `PATCH /api/v1/products/categories/not-a-uuid` and zero UUID | Reject invalid & missing IDs | `422 VALIDATION_ERROR` and `404 NOT_FOUND` | PASS | — | None |
| CN02 | 04 · SOURCE | Inspect variant barcode uniqueness | Reject duplicate variant barcodes | `validateNormalizedProductFields` checks `seenSkus` but does not check duplicate `variants[].barcode` | FAIL | B24 | None |
| CV1366 | 05 · VP | Inspect `Categories` tab at `1366 × 768` | Filter controls unobstructed | `AI Help` floating button visually overlaps `Inactive` filter button | FAIL | B04 | [C1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/SUB-012/C1366/C1366_view.png) |
| CV_OTHER | 05 · VP | Categories tab at `1920`, `768`, `390`, `360` | Full responsive matrix | Not separately captured in this run | NOT TESTED | — | None |

#### Defect register update

Three new defects (`B22`–`B24`, all Low) plus repeat visual note of `B04` (Medium) on `C1366_view.png`. No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and cases | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B04 | Medium · CV1366 | Floating `AI Help` button visually overlaps the `Inactive` filter chip on the `Categories` tab at `1366 × 768` (`C1366_view.png`). | Reposition or reserve space for the floating assistant launcher so filter chips remain clear. |
| B22 | Low · E03 | `Create Product` modal overlay does not expose `role="dialog"` accessibility semantics. | Ensure `ModalDialog` renders `role="dialog"`, `aria-modal="true"` and an accessible label. |
| B23 | Low · C01 | On the `Categories` tab at `1366 × 768`, the 4 KPI cards wrap into a 3 + 1 orphan row instead of staying in a balanced 4-column grid. | Stabilize KPI grid columns at `lg:`/`xl:` breakpoints regardless of scrollbar width. |
| B24 | Low · EF03, CN02 | `validateNormalizedProductFields` (`src/lib/product/service.js`) does not warn/reject `costPrice > sellingPrice` or check duplicate barcodes inside `variants[]`. | Add explicit duplicate-barcode check across variants and optional warning/validation when `costPrice > sellingPrice`. |

#### Database safety, pricing verification and cleanup

- **Schema (`dataconnect/schema/schema.gql`)**: `product_categories` (unique `businessId, name`, indexed `businessId, isActive`) and `products` (unique `businessId, sku`, indexed `businessId` with `isActive`, `categoryId`, `branchId`, `barcode`, `isPublished`). Variants are stored as JSON text (`variants_json`), not a relational child table.
- **Pricing & GST verification**: Live catalog contains `50` `EXEMPT` products at `0%` GST with `0` inverted-cost items and `0` zero-price items. Server-side validation properly blocks `taxRate > 100`, `taxRate > 0` on `EXEMPT`/`ZERO_RATED`/`NON_GST`, negative prices and invalid HSN codes. Pure GST calculation vectors were independently verified in MOD-03 (`P08`).
- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (no `DELETE` route exists — `405` on both product and category routes).
- **Cleanup status**: **Clean — 0 MOD-07 QA records created.** `hasQaProduct: false`, `hasQaCategory: false`. No real products, categories, inventory, pricing, tax settings or storefront publication flags were modified.

#### MOD-07 Completion Summary

All three sub-modules (`SUB-010`, `SUB-011`, `SUB-012`) have recorded results across all five testing categories (`48` cases: `33 PASS`, `5 FAIL`, `6 BLOCKED`, `2 NOT TESTED`, `2 N/A`), 8 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-07/`, 3 new Low defects (`B22`–`B24`) plus `B04` repeat are documented, and database cleanup is verified (`0` MOD-07 records created). **MOD-07 is complete for this safe QA phase. MOD-08 has not started.**


### MOD-08 · Inventory Management · /dashboard/inventory

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

8 of 26 modules exercised, 0 closed, 18 awaiting prompts. Fifteen sub-modules registered so far. MOD-08 recorded 39 cases with 21 PASS, 8 FAIL, 6 BLOCKED, 2 NOT TESTED and 2 N/A. Cumulative cycle totals are 371 cases with 259 PASS, 48 FAIL, 42 BLOCKED, 8 NOT TESTED and 14 N/A. Twenty-six distinct defects remain open across the cycle.

| Sub-module | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-013 Stock Overview & Inventory Listing | FAIL `B26` · `O05` N/A | PASS | PASS (`OS04` BLOCKED) | PASS | FAIL `B04` (`360`) |
| SUB-014 Stock Adjustments & Stock Movements | FAIL `B23` | PASS (`AF02` BLOCKED) | PASS (`AS02` BLOCKED) | PASS (`AN03` BLOCKED) | FAIL `B04` (`H1366`) · `AV_OTHER` NOT TESTED |
| SUB-015 Low Stock Alerts & Warehouse Management | FAIL `B23` · `W03` N/A | PASS (`WF02` BLOCKED) | FAIL `B25` · `WS03` BLOCKED | PASS (`WN02` BLOCKED) | FAIL `B04` (`T1366`) · `WV_OTHER` NOT TESTED |

Each case ID combines `MOD-08-`, its section's `SUB-` number and row key. All rows inherit `MOD-08 Inventory Management`. Browser observations used the existing authenticated Microsoft Edge 159 InPrivate session on `http://localhost:8080/dashboard/inventory`. The 7 linked PNGs under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/` are genuine privacy-masked Edge captures masking sidebar identity details. No real stock quantities, movements, transfers, reorder levels or alerts were modified.

#### Live module inventory (actual discovered UI)

- **Summary KPIs**: `Stock On Hand` (`4199`), `Available Units` (`4199`), `Reserved Units` (`0`), `Low-Stock Alerts` (`5`).
- **Low-stock banner**: Shows count (`5 product-branch record(s) are at or below their reorder level`) with `View Low Stock Items`.
- **Tabs & actions**: `Stock Overview`, `Stock Transfers`, `Movement History`, `Transfer Stock`, `+ Adjust Stock`, search input, branch dropdown, `Low Stock Only` checkbox, inline per-row Quick-Add input + `+ Add` button and `Adjust` button.
- **Not present**: Standalone `Warehouse` table/management (locations are **Branches**), batch/expiry tracking, damaged-stock bucket, stock valuation, import/export options.

#### SUB-013 · Stock Overview & Inventory Listing (16 cases: 12 PASS, 2 FAIL, 1 BLOCKED, 1 N/A)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| O01 | 01 · VIS | Open `/dashboard/inventory` | Header, 4 KPIs, low-stock banner, tabs and table render | All sections rendered cleanly with 49 stock rows across active branch | PASS | — | [I1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I1920/I1920_view.png) [I1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I1366/I1366_view.png) |
| O02 | 01 · READ | Reconcile `GET /api/v1/inventory` summary vs rows | All 5 summary metrics match | `totalSkus: 49`, `onHand: 4199`, `reserved: 0`, `available: 4199`, `lowStock: 5` (`summaryMatches: true`) | PASS | — | None |
| O03 | 01 · READ | Verify `available = onHand - reserved` per item | Consistent on every row | `availConsistent: true`, `negativeOnHand: 0`, `negativeAvail: 0`, `zeroAvail: 2` (1 of 50 products has no inventory row yet) | PASS | — | None |
| O04 | 01 · VIS | Inspect inline quick-add input & `+ Add` button at `1366 × 768` | Unclipped placeholder and single-line button | Placeholder truncated to `"Quantit"` and `+ Add` wraps onto two lines | FAIL | B26 | [I1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I1366/I1366_view.png) |
| O05 | 01 · VIS | Check batch/expiry, damaged stock, valuation, import/export | Test present tools | Not present on `/dashboard/inventory` | N/A | — | None |
| OF01 | 02 · VIS | Inspect search, branch selector and `Low Stock Only` filter controls | Controls visible and interactive | All three controls rendered cleanly | PASS | — | [I1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I1366/I1366_view.png) |
| OS01 | 03 · HTTP | Request `/dashboard/inventory` unauthenticated | Redirect to login preserving `next` | Returned `307` preserving exact `next` | PASS | — | None |
| OS02 | 03 · HTTP | Request all 6 inventory APIs unauthenticated | Reject with `401` | All 6 returned `401` | PASS | — | None |
| OS03 | 03 · NEG | `GET /api/v1/inventory?branchId=VV_QA_TEST_INVALID` | Reject invalid scope | Returned `403 FORBIDDEN` | PASS | — | None |
| OS04 | 03 · SEC | Cross-tenant / restricted-role / expired-session isolation | Deny unauthorized access | Only active Business Owner session available | BLOCKED | — | None |
| ON01 | 04 · HTTP | Send `DELETE` to inventory, adjustments and transfer routes | Reject unsupported delete | All 3 returned `405` | PASS | — | None |
| OV1920 | 05 · VP | `1920 × 1080` Stock Overview | No overflow or interception | `overflow: false`, table `1378/1378`, `assistantIntercepts: []` | PASS | — | [I1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I1920/I1920_view.png) |
| OV1366 | 05 · VP | `1366 × 768` Stock Overview | No overflow or interception | `overflow: false`, table `1012/1012`, `assistantIntercepts: []` | PASS | — | [I1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I1366/I1366_view.png) |
| OV768 | 05 · VP | `768 × 1024` Stock Overview | Local scroll, no overflow | `overflow: false`, table `728/861`, `assistantIntercepts: []` | PASS | — | [I768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I768/I768_view.png) |
| OV390 | 05 · VP | `390 × 844` Stock Overview | Local scroll, no overflow | `overflow: false`, table `356/861`, `assistantIntercepts: []` | PASS | — | [I390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I390/I390_view.png) |
| OV360 | 05 · VP | `360 × 800` Stock Overview | Controls unobstructed | `overflow: false`; `View Low Stock Items` intercepted by `Open Business AI Assistant` | FAIL | B04 | [I360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I360/I360_view.png) |

#### SUB-014 · Stock Adjustments & Stock Movements (11 cases: 5 PASS, 2 FAIL, 3 BLOCKED, 1 NOT TESTED)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| A01 | 01 · VIS | Open `Movement History` tab | Movement type filter and history table render | Tab and `All Movement Types` selector rendered | PASS | — | [H1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-014/H1366/H1366_view.png) |
| A02 | 01 · VIS | Inspect KPI grid on `Movement History` at `1366 × 768` | Balanced 4-column KPI row | Wrapped to 3 + 1 orphan row (`LOW-STOCK ALERTS 5`) | FAIL | B23 | [H1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-014/H1366/H1366_view.png) |
| AF01 | 02 · NEG | `POST /api/v1/inventory/adjustments` invalid UUID, type, qty `0`/`-5`/`1.5`, empty reason, neg reorder, unknown `reservedQuantity` | Reject all with `422` | All 8 returned `422 VALIDATION_ERROR` before DB write | PASS | — | None |
| AF02 | 02 · FORM | Submit live stock adjustment (`ADD`/`REMOVE`/`REORDER_LEVEL`) | Persist adjustment and movement | Excluded: never adjust real inventory quantities or movements | BLOCKED | — | None |
| AS01 | 03 · HTTP | Anonymous `POST /api/v1/inventory/adjustments` and `DELETE` | Reject `401` / `405` | `401` and `405` returned | PASS | — | None |
| AS02 | 03 · SEC | Cross-tenant / restricted-role adjustment tests | Deny unauthorized writes | Only active owner session available | BLOCKED | — | None |
| AN01 | 04 · NEG | `adjBadJson` `{bad` and `histBadBranch` invalid sentinel | Reject safely | `400 INVALID_JSON` and `403 FORBIDDEN` | PASS | — | None |
| AN02 | 04 · READ | Verify `quantityBefore + quantityChange === quantityAfter` across all 48 movements | 100% arithmetic consistency | `movementsTotal: 48`, `movementsSampled: 48`, `movDeltaConsistent: true`, `hasQaMovement: false` | PASS | — | None |
| AN03 | 04 · NEG | Live duplicate/insufficient adjustment submissions | Block unsafe mutation | Excluded to protect real stock | BLOCKED | — | None |
| AV1366 | 05 · VP | Inspect `Movement History` tab at `1366 × 768` | Action buttons unobstructed | `AI Help` visually overlaps `+ Adjust Stock` button | FAIL | B04 | [H1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-014/H1366/H1366_view.png) |
| AV_OTHER | 05 · VP | `Movement History` at `1920`, `768`, `390`, `360` | Full responsive matrix | Not separately captured in this run | NOT TESTED | — | None |

#### SUB-015 · Low Stock Alerts & Warehouse / Transfer Management (12 cases: 4 PASS, 4 FAIL, 2 BLOCKED, 1 NOT TESTED, 1 N/A)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| W01 | 01 · VIS | Inspect low-stock alert banner & KPI count | Banner matches `summary.lowStockCount` | Banner and KPI both report `5` | PASS | — | [I1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-013/I1366/I1366_view.png) |
| W02 | 01 · VIS | Inspect `Stock Transfers` tab at `1366 × 768` | Empty state and balanced 4-column KPI strip | Empty state `"No stock transfers recorded yet."` shown; KPIs wrapped 3 + 1 | FAIL | B23 | [T1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-015/T1366/T1366_view.png) |
| W03 | 01 · VIS | Check standalone Warehouse management CRUD | Test present UI | No `Warehouse` table or CRUD; stock locations are **Branches** | N/A | — | None |
| WF01 | 02 · NEG | `POST /api/v1/inventory/transfers` bad JSON, same branch, decimal qty | Reject invalid transfers | `400 INVALID_JSON`, `422 VALIDATION_ERROR`, `422 VALIDATION_ERROR` | PASS | — | None |
| WF02 | 02 · FORM | Create live transfer or modify reorder level | Verify persistence | Excluded to protect real stock and alert settings | BLOCKED | — | None |
| WS01 | 03 · HTTP | Anonymous transfer APIs and `DELETE` | Reject `401` / `405` | All `GET`/`POST`/`PATCH` `401`; `DELETE` `405` | PASS | — | None |
| WS02 | 03 · SOURCE | Inspect `processStockTransferAction` (`src/lib/inventory/service.js`) | Enforce branch authorization for non-business-wide staff | Checks `transfer.businessId === businessId` but does **not** check `authorizedBranches` for `!perms.isBusinessWide` | FAIL | B25 | None |
| WS03 | 03 · SEC | Verify cross-branch staff restriction live | Deny other-branch action | Only active owner session available | BLOCKED | — | None |
| WN01 | 04 · NEG | `PATCH /api/v1/inventory/transfers` bad ID, invalid action `"DELETE"`, nonexistent UUID | Reject safely | `422 VALIDATION_ERROR`, `422 VALIDATION_ERROR`, `404 NOT_FOUND` | PASS | — | None |
| WN02 | 04 · NEG | Live transfer confirm/cancel/insufficient-stock checks | Verify total stock preservation | Excluded to avoid modifying real inventory | BLOCKED | — | None |
| WV1366 | 05 · VP | Inspect `Stock Transfers` tab at `1366 × 768` | Action buttons unobstructed | `AI Help` visually overlaps `+ Adjust Stock` button | FAIL | B04 | [T1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/SUB-015/T1366/T1366_view.png) |
| WV_OTHER | 05 · VP | `Stock Transfers` at `1920`, `768`, `390`, `360` | Full responsive matrix | Not separately captured in this run | NOT TESTED | — | None |

#### Defect register update

Two new defects (`B25` High, `B26` Low) plus repeats of `B04` (Medium) and `B23` (Low). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and cases | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B04 | Medium · OV360, AV1366, WV1366 | Floating `AI Help` button intercepts `View Low Stock Items` at `360 × 800` (`I360_view.png`) and visually overlaps `+ Adjust Stock` / row `Adjust` buttons at `1366 × 768`. | Reposition or collapse the launcher so table/banner/toolbar controls remain unobstructed. |
| B23 | Low · A02, W02 | On `Stock Transfers` and `Movement History` tabs at `1366 × 768`, the 4 KPI cards wrap into a 3 + 1 orphan row instead of remaining 4-across. | Stabilize KPI grid breakpoint columns regardless of scrollbar width. |
| B25 | High · WS02 | `processStockTransferAction` (`src/lib/inventory/service.js` lines 920–965) checks `transfer.businessId === businessId` but omits `authorizedBranches` enforcement for non-business-wide staff (`!perms.isBusinessWide`). A user in Branch A with `inventory:write` could confirm or cancel a transfer between Branch B and Branch C. | Require `allowed.has(transfer.sourceBranchId) || allowed.has(transfer.destinationBranchId)` (or destination-only for `CONFIRM`) when `!perms.isBusinessWide`. |
| B26 | Low · O04 | On `Stock Overview` at `1366 × 768` (`I1366_view.png`), the inline quick-add input truncates placeholder `"Quantity"` to `"Quantit"` and the `+ Add` button wraps onto 2 lines. | Give the quick-add input a `min-w` and apply `whitespace-nowrap` to the `+ Add` button. |

#### Database safety, calculations and cleanup

- **Schema (`dataconnect/schema/schema.gql`)**: `inventory_items` (unique `businessId, branchId, productId`), `stock_movements` (indexed by `businessId` + `createdAt`/`branchId`/`productId`), `stock_transfers` (indexed by `businessId` + `status`/`createdAt`). No standalone `Warehouse` table; locations are Branches.
- **Calculations**: `summaryMatches: true` (`4199` on hand, `0` reserved, `4199` available, `5` low stock), `availConsistent: true` across all `49` rows, `movDeltaConsistent: true` across all `48` movements. Deadlock-safe sorted dual locking (`[firstLock, secondLock].sort()`) confirmed in transfer completion code (process-local `Map` lock caveat applies under multi-instance scaling).
- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (strict inventory safety — never alter real stock quantities, movements, transfers or reorder levels; `DELETE` returns `405`).
- **Cleanup status**: **Clean — 0 MOD-08 QA records created.** `hasQaMovement: false`, `transfersTotal: 0`. No source, schema or configuration edits made.

#### MOD-08 Completion Summary

All three sub-modules (`SUB-013`, `SUB-014`, `SUB-015`) have recorded results across all five testing categories (`39` cases: `21 PASS`, `8 FAIL`, `6 BLOCKED`, `2 NOT TESTED`, `2 N/A`), 7 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-08/`, 2 new defects (`B25` High, `B26` Low) plus `B04`/`B23` repeats are documented, and database safety/cleanup is verified (`0` MOD-08 records created). **MOD-08 is complete for this safe QA phase. MOD-09 has not started.**


### MOD-09 · Supplier Management · /dashboard/suppliers

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

9 of 26 modules exercised, 0 closed, 17 awaiting prompts. Seventeen sub-modules registered so far. MOD-09 recorded 27 cases with 13 PASS, 6 FAIL, 5 BLOCKED, 1 NOT TESTED and 2 N/A. Cumulative cycle totals are 398 cases with 272 PASS, 54 FAIL, 47 BLOCKED, 9 NOT TESTED and 16 N/A. Twenty-eight distinct defects remain open across the cycle.

| Sub-module | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-016 Supplier Directory & Profiles | PASS (`S03` N/A) | FAIL `B28` · `SF03` BLOCKED | FAIL `B10` · `SS04` BLOCKED | PASS (`SN02` BLOCKED) | FAIL `B04` (`1366`, `390`, `360`) |
| SUB-017 Supplier Details, Contacts & Performance | FAIL `B27` · `D03` N/A | BLOCKED (`DF01`) | PASS (`DS02` BLOCKED) | PASS | PASS `1366` · `DV_OTHER` NOT TESTED |

Each case ID combines `MOD-09-`, its section's `SUB-` number and row key. All rows inherit `MOD-09 Supplier Management`. Browser observations used the existing authenticated Microsoft Edge 159 InPrivate session on `http://localhost:8080/dashboard/suppliers`. The 7 linked PNGs under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/` are genuine privacy-masked Edge captures masking sidebar identity details and supplier contact/address columns. No real suppliers, bank details, purchase orders, payable balances or notifications were modified.

#### Live module inventory (actual discovered UI)

- **Summary KPIs**: `Total Suppliers` (`10`), `Active Suppliers` (`10`), `Outstanding Payable` (`14,466.00`).
- **Controls & columns**: Search (company, contact, phone, GSTIN), Branch filter, Status chips (`All`, `Active`, `Inactive`), `+ Add Supplier`, table columns (`Supplier`, `Contact`, `Address & Tax ID`, `Status`, `Actions`: `Profile`, `Edit`, `Deactivate`).
- **Detail route (`/dashboard/suppliers/[supplierId]`)**: Company profile, contact, address, tax ID, outstanding payable, total purchases, notes and purchase history section.
- **Not present**: Multiple contacts, bank account details, document/attachment uploads, supplier category/type, payment terms/credit period, delivery performance metrics, supplier rating, archive/restore/delete buttons or import/export.

#### SUB-016 · Supplier Directory & Profiles (17 cases: 8 PASS, 5 FAIL, 3 BLOCKED, 1 N/A)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| S01 | 01 · VIS | Open `/dashboard/suppliers` | Header, 3 KPIs, filters and supplier table render | All sections rendered cleanly with 10 supplier rows | PASS | — | [S1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-016/S1920/S1920_view.png) [S1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-016/S1366/S1366_view.png) |
| S02 | 01 · READ | Reconcile `GET /api/v1/suppliers?pageSize=50` summary vs rows | All 3 KPI totals match | `totalSuppliers: 10`, `activeSuppliers: 10`, `totalOutstanding: 14466` (`summaryMatches: true`); `6` have purchases, `0` have tax ID, `hasQaSupplier: false` | PASS | — | None |
| S03 | 01 · VIS | Inspect bank details, documents, ratings, import/export, supplier category | Test present features | Not present on `/dashboard/suppliers` | N/A | — | None |
| SF01 | 02 · NEG | `POST /api/v1/suppliers` short name, bad phone, bad email, bad country, unknown `outstandingAmount` | Reject each with `422` | All 5 returned `422 VALIDATION_ERROR` before DB write | PASS | — | None |
| SF02 | 02 · SOURCE | Check `taxIdentifier` validation & uniqueness in `src/lib/supplier/service.js` | Validate GSTIN/PAN format and uniqueness | Only checks `length <= 60`; `findDuplicateSupplier` checks only `phone` and `email` (no GSTIN format or duplicate check) | FAIL | B28 | None |
| SF03 | 02 · FORM | Create/edit persistent `VV_QA_TEST_` supplier | Verify CRUD lifecycle | Excluded: no `DELETE` route exists (`405`), would leave permanent row in production directory | BLOCKED | — | None |
| SS01 | 03 · HTTP | Request `/dashboard/suppliers` and detail route unauthenticated | Redirect preserving `next` | Both returned `307` preserving exact `next` | PASS | — | None |
| SS02 | 03 · HTTP | Request all supplier APIs unauthenticated and `DELETE` | Reject `401` / `405` | All 4 `GET`/`POST`/`PATCH` returned `401`; `DELETE` returned `405` | PASS | — | None |
| SS03 | 03 · SOURCE | Inspect supplier search request (`GET /api/v1/suppliers?q=...`) | Keep contact/tax identifiers out of URL query strings | Search passes phone, email and taxIdentifier via URL query param `q` (same pattern as MOD-04 `B10`) | FAIL | B10 | None |
| SS04 | 03 · SEC | Cross-tenant / restricted-role / expired-session isolation | Deny unauthorized access | Only active Business Owner session available | BLOCKED | — | None |
| SN01 | 04 · NEG | `GET`/`PATCH` bad UUID & zero UUID, `POST` malformed JSON `{bad` | Reject safely | `422 VALIDATION_ERROR`, `404 NOT_FOUND`, `400 INVALID_JSON` | PASS | — | None |
| SN02 | 04 · NEG | Live duplicate submission / mid-form refresh persistence | Prevent duplicates | Requires live supplier write (no safe delete) | BLOCKED | — | None |
| SV1920 | 05 · VP | `1920 × 1080` directory | No overflow or interception | `overflow: false`, table `1378/1378`, `assistantIntercepts: []` | PASS | — | [S1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-016/S1920/S1920_view.png) |
| SV1366 | 05 · VP | `1366 × 768` directory | Controls unobstructed | `overflow: false`; `Edit` button intercepted by `Open Business AI Assistant` | FAIL | B04 | [S1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-016/S1366/S1366_view.png) |
| SV768 | 05 · VP | `768 × 1024` directory | No overflow or interception | `overflow: false`, table `728/728`, `assistantIntercepts: []` | PASS | — | [S768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-016/S768/S768_view.png) |
| SV390 | 05 · VP | `390 × 844` directory | Controls unobstructed | `overflow: false`, table `356/678`; `+ Add Supplier` intercepted by `Open Business AI Assistant` | FAIL | B04 | [S390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-016/S390/S390_view.png) |
| SV360 | 05 · VP | `360 × 800` directory | Controls unobstructed | `overflow: false`, table `326/678`; `Inactive` button intercepted by `Open Business AI Assistant` | FAIL | B04 | [S360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-016/S360/S360_view.png) |

#### SUB-017 · Supplier Details, Contacts & Performance (10 cases: 5 PASS, 1 FAIL, 2 BLOCKED, 1 NOT TESTED, 1 N/A)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| D01 | 01 · VIS | Open `/dashboard/suppliers/[firstId]` | Profile page loads cleanly | `GET` `200`, `Supplier Profile` shell loaded | PASS | — | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-017/D1366/D1366_view.png) |
| D02 | 01 · READ | Compare `totalPurchases` vs `purchaseHistory` on live supplier | Returned history reflects purchase count | Supplier has `totalPurchases: 1`, yet API returns `purchaseHistoryLen: 0` (`route.js` line 44 hardcodes `purchaseHistory: []`) | FAIL | B27 | None |
| D03 | 01 · VIS | Check multiple contacts, bank info, documents, ratings, delivery metrics, activity timeline | Test present sections | Not implemented on `/dashboard/suppliers/[supplierId]` | N/A | — | None |
| DF01 | 02 · FORM | Live supplier profile update | Persist changes cleanly | Excluded: no `DELETE` route exists (`405`) | BLOCKED | — | None |
| DS01 | 03 · HTTP | Anonymous detail page/API & `DELETE` | Reject `307` / `401` / `405` | Confirmed `307` preserving `next`, `401`, `405` | PASS | — | None |
| DS02 | 03 · SEC | Cross-tenant / restricted-role detail access | Deny unauthorized access | Only active owner session available | BLOCKED | — | None |
| DN01 | 04 · NEG | Open `/dashboard/suppliers/not-a-uuid` | Show unavailable state | Rendered `Supplier Unavailable` cleanly | PASS | — | None |
| DN02 | 04 · NEG | `GET /api/v1/suppliers/not-a-uuid` and zero UUID | Reject invalid & missing IDs | `422 VALIDATION_ERROR` and `404 NOT_FOUND` | PASS | — | None |
| DV1366 | 05 · VP | Profile layout at `1366 × 768` | Clean layout, no overflow | Rendered cleanly with no horizontal overflow | PASS | — | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/SUB-017/D1366/D1366_view.png) |
| DV_OTHER | 05 · VP | Profile at `1920`, `768`, `390`, `360` | Full responsive matrix | Not separately captured in this run | NOT TESTED | — | None |

#### Defect register update

Two new defects (`B27` High, `B28` Medium) plus repeats of `B04` (Medium) and `B10` (Medium). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and cases | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B04 | Medium · SV1366, SV390, SV360 | Floating `AI Help` button intercepts `Edit` at `1366 × 768`, `+ Add Supplier` at `390 × 844`, and `Inactive` at `360 × 800`. | Reposition or reserve space for the floating launcher at all breakpoints. |
| B10 | Medium · SS03 | Supplier search passes phone/email/taxIdentifier terms via GET query parameter `q`, exposing PII/tax IDs in URLs and potential request logs. | Switch contact/tax search to a read-only POST body and redact search terms from telemetry. |
| B27 | High · D02 | `GET /api/v1/suppliers/[supplierId]/route.js` (line 44) hardcodes `purchaseHistory: []`. Verified live on a supplier with `totalPurchases: 1` returning zero history entries. | Query `purchase_orders` scoped by `businessId` and `supplierId` (respecting branch scope) and return real purchase history. |
| B28 | Medium · SF02 | `validateNormalizedSupplierFields` (`src/lib/supplier/service.js` lines 273–278) accepts any `taxIdentifier` up to 60 characters with no GSTIN/PAN format validation and no duplicate GSTIN check. | Add optional GSTIN (15-char checksum/regex) / PAN validation when provided and enforce duplicate GSTIN checking within the business. |

#### Database safety and cleanup

- **Schema (`dataconnect/schema/schema.gql`)**: `suppliers` (unique `businessId, phone`, indexed `businessId, isActive` and `businessId, branchId`). Stores `outstandingAmount`, `totalPurchases`, `totalPurchasedAmount`, `taxIdentifier` and `notes`.
- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (no `DELETE` route exists — `405`).
- **Cleanup status**: **Clean — 0 MOD-09 QA records created.** `hasQaSupplier: false`. No real suppliers, bank details, purchase orders, payable balances or notifications were modified. No source, schema or configuration edits made.

#### MOD-09 Completion Summary

Both sub-modules (`SUB-016`, `SUB-017`) have recorded results across all five testing categories (`27` cases: `13 PASS`, `6 FAIL`, `5 BLOCKED`, `1 NOT TESTED`, `2 N/A`), 7 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-09/`, 2 new defects (`B27` High, `B28` Medium) plus `B04`/`B10` repeats are documented, and database safety/cleanup is verified (`0` MOD-09 records created). **MOD-09 is complete for this safe QA phase. MOD-10 has not started.**


### MOD-10 · Purchase Management · /dashboard/purchases

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

10 of 26 modules exercised, 0 closed, 16 awaiting prompts. Nineteen sub-modules registered so far. MOD-10 recorded 30 cases with 19 PASS, 3 FAIL, 6 BLOCKED, 1 NOT TESTED and 1 N/A. Cumulative cycle totals are 428 cases with 291 PASS, 57 FAIL, 53 BLOCKED, 10 NOT TESTED and 17 N/A. Thirty distinct defects remain open across the cycle.

| Sub-module | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-018 Purchase Orders & Procurement | PASS (`PO04` N/A) | FAIL `B30` · `POF03` BLOCKED | PASS (`POS04` BLOCKED) | PASS (`PON02` BLOCKED) | PASS |
| SUB-019 Purchase Bills, Goods Receipt & Purchase History | FAIL `B23` | PASS (`PRF02` BLOCKED) | PASS (`PRS02` BLOCKED) | FAIL `B29` · `PRN03` BLOCKED | PASS `1366` · `PRV_OTHER` NOT TESTED |

Each case ID combines `MOD-10-`, its section's `SUB-` number and row key. All rows inherit `MOD-10 Purchase Management`. Browser observations used the existing authenticated Microsoft Edge 159 InPrivate session on `http://localhost:8080/dashboard/purchases`. The 6 linked PNGs under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/` are genuine privacy-masked Edge captures masking sidebar identity details and supplier/item details. No real purchase orders, receipts, stock movements, supplier payments, payables or GST ITC records were modified.

#### Live module inventory (actual discovered UI)

- **Summary KPIs**: `Total Purchases` (`2`), `Pending Approval` (`0`), `Awaiting Receiving` (`1`), `Outstanding Payable` (`5,450.00`).
- **Controls**: Search (PO #, ref #, supplier), Status filter (`All Statuses`), Payment Status filter (`All Payment Statuses`), table listing POs with links to detail route.
- **Detail route (`/dashboard/purchases/[purchaseId]`)**: PO status & payment status badges, supplier & branch summary, `Receive Stock` and `Record Payment` actions, `Order Items` table (ordered, received, unit cost, tax, line total), receipts history and supplier payments history.
- **Not present**: Separate purchase returns module, PO draft-edit dialog after creation, import/export.

#### SUB-018 · Purchase Orders & Procurement (18 cases: 13 PASS, 1 FAIL, 3 BLOCKED, 1 N/A)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| PO01 | 01 · VIS | Open `/dashboard/purchases` | Header, 4 KPIs, filters and skeleton/list render | Rendered cleanly with 2 POs (`1 APPROVED`, `1 RECEIVED`) | PASS | — | [P1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-018/P1920/P1920_view.png) [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-018/P1366/P1366_view.png) |
| PO02 | 01 · READ | Reconcile `GET /api/v1/purchases` summary vs rows | All 4 KPI totals match | `totalOrders: 2`, `pendingApproval: 0`, `awaitingReceiving: 1`, `totalOutstanding: 5450` (`summaryMatches: true`) | PASS | — | None |
| PO03 | 01 · READ | Verify `subtotal - discount + tax === totalAmount` on every PO | Exact arithmetic consistency | `totalsConsistent: true`, `hasQaPo: false` | PASS | — | None |
| PO04 | 01 · VIS | Check purchase returns, import/export, draft-edit UI | Test present tools | Not implemented on `/dashboard/purchases` | N/A | — | None |
| POF01 | 02 · NEG | `POST /api/v1/purchases` empty items, qty `0`, dec qty `1.5`, neg cost, excess line discount, tax `>100`, unknown `totalAmount` | Reject all with `422` | All 7 returned `422 VALIDATION_ERROR` before DB write | PASS | — | None |
| POF02 | 02 · SOURCE | Inspect `createPurchaseOrder` GST/ITC logic (`src/lib/purchase/service.js`) | `taxableAmount` and `taxAmount` apply identical discount rules | `orderDiscount` is not deducted before computing line `taxAmount`, yet `recordPurchaseItcEntry` logs `taxableAmount = subtotal - totalDiscount`; also references stripped fields `supplierInvoiceNumber`/`orderedAt`/`purchaseDate` | FAIL | B30 | None |
| POF03 | 02 · FORM | Create/submit/approve/cancel live PO | Verify full procurement lifecycle | Excluded to avoid altering real supplier balances, payables or ITC records | BLOCKED | — | None |
| POS01 | 03 · HTTP | Request `/dashboard/purchases` and detail route unauthenticated | Redirect preserving `next` | Both returned `307` preserving exact `next` | PASS | — | None |
| POS02 | 03 · HTTP | Request all 6 purchase APIs unauthenticated and `DELETE` | Reject `401` / `405` | All 6 returned `401`; `DELETE` returned `405` | PASS | — | None |
| POS03 | 03 · NEG | `GET /api/v1/purchases?branchId=VV_QA_TEST_INVALID` | Reject invalid scope | Returned `403 FORBIDDEN` | PASS | — | None |
| POS04 | 03 · SEC | Cross-tenant / restricted-role / expired-session isolation | Deny unauthorized access | Only active Business Owner session available | BLOCKED | — | None |
| PON01 | 04 · NEG | `GET`/`PATCH` bad UUID, `PATCH` bad action `"DELETE"`, zero UUID, `POST` `{bad` | Reject safely | `422`, `422`, `404`, `400` respectively | PASS | — | None |
| PON02 | 04 · NEG | Live duplicate/invalid-transition write tests | Prevent unsafe transitions | Requires live PO writes | BLOCKED | — | None |
| POV1920 | 05 · VP | `1920 × 1080` purchase list | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-018/P1920/P1920_view.png) |
| POV1366 | 05 · VP | `1366 × 768` purchase list | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-018/P1366/P1366_view.png) |
| POV768 | 05 · VP | `768 × 1024` purchase list | No overflow or interception | `overflow: false`, table `728/728`, `assistantIntercepts: []` | PASS | — | [P768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-018/P768/P768_view.png) |
| POV390 | 05 · VP | `390 × 844` purchase list | Local scroll, no overflow | `overflow: false`, table `356/640`, `assistantIntercepts: []` | PASS | — | [P390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-018/P390/P390_view.png) |
| POV360 | 05 · VP | `360 × 800` purchase list | Local scroll, no overflow | `overflow: false`, table `326/640`, `assistantIntercepts: []` | PASS | — | [P360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-018/P360/P360_view.png) |

#### SUB-019 · Purchase Bills, Goods Receipt & Purchase History (12 cases: 6 PASS, 2 FAIL, 3 BLOCKED, 1 NOT TESTED)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| PR01 | 01 · VIS | Open `/dashboard/purchases/[firstPoId]` | PO detail, badges, items & actions render | Loaded `200`, `APPROVED`/`UNPAID`, `Receive Stock` and `Record Payment` buttons visible | PASS | — | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-019/D1366/D1366_view.png) |
| PR02 | 01 · READ | Reconcile detail `taxAmount` vs items and `paidAmount` vs payments | Exact reconciliation | `itemCount: 4`, `receiptCount: 0`, `paymentCount: 0`, `taxMatchesItems: true`, `paidMatchesPayments: true` | PASS | — | None |
| PR03 | 01 · VIS | Inspect KPI card grid on PO detail at `1366 × 768` | Balanced 4-column row | Wrapped to 3 + 1 orphan row (`D1366_view.png`) | FAIL | B23 | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-019/D1366/D1366_view.png) |
| PRF01 | 02 · SOURCE | Inspect `receivePurchaseStock` validation (`src/lib/purchase/service.js`) | Positive int qty, `qty <= remaining`, durable idempotency | Enforces integer qty `> 0`, remaining cap, and DB unique `(purchaseOrderId, idempotencyKey)` | PASS | — | None |
| PRF02 | 02 · FORM | Submit live goods receipt or supplier payment | Persist stock & payable updates | Excluded to protect real stock, supplier balances and payment history | BLOCKED | — | None |
| PRS01 | 03 · HTTP/NEG | Anonymous `/receive` & `/payments` `401`, invalid PO ID `422` | Reject unauthenticated & malformed requests | Both `401` anonymous and `422 VALIDATION_ERROR` for bad UUID | PASS | — | None |
| PRS02 | 03 · SEC | Cross-tenant / restricted-role receipt & payment checks | Deny unauthorized writes | Only active owner session available | BLOCKED | — | None |
| PRN01 | 04 · NEG | Open `/dashboard/purchases/not-a-uuid` | Show safe error message | Displayed `"Invalid purchase order ID format."` | PASS | — | None |
| PRN02 | 04 · SOURCE | Inspect `recordSupplierPayment` status guard (`src/lib/purchase/service.js`) | Only allow payments on `APPROVED`/received POs matching payable ledger | Blocks only `DRAFT`/`CANCELLED`, allowing payments on `SUBMITTED` POs before `supplier.outstandingAmount` is incremented on `APPROVE` | FAIL | B29 | None |
| PRN03 | 04 · NEG | Live partial receipt, over-receive, duplicate receipt & overpayment tests | Verify server rejection | Excluded to protect real inventory & financial records | BLOCKED | — | None |
| PRV1366 | 05 · VP | PO detail at `1366 × 768` | Clean layout, no overflow | Rendered cleanly with no horizontal overflow | PASS | — | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/SUB-019/D1366/D1366_view.png) |
| PRV_OTHER | 05 · VP | PO detail at `1920`, `768`, `390`, `360` | Full responsive matrix | Not separately captured in this run | NOT TESTED | — | None |

#### Defect register update

Two new defects (`B29` High, `B30` Medium) plus repeat of `B23` (Low) on `D1366_view.png`. No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and cases | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B23 | Low · PR03 | On `Purchase Order Details` (`D1366_view.png`), the 4 KPI summary cards wrap into a 3 + 1 orphan row at `1366 × 768`. | Stabilize KPI grid breakpoint columns regardless of scrollbar width. |
| B29 | High · PRN02 | `recordSupplierPayment` (`src/lib/purchase/service.js` lines 1117–1154) allows payments on `SUBMITTED` POs even though `supplier.outstandingAmount` is only incremented upon `APPROVE`. Paying a `SUBMITTED` PO would decrement `supplier.outstandingAmount` prematurely. | Restrict supplier payments to `["APPROVED", "PARTIALLY_RECEIVED", "RECEIVED"]` (or accrue payable consistently). |
| B30 | Medium · POF02 | In `createPurchaseOrder` (`src/lib/purchase/service.js` lines 770–839), `orderDiscount` is not deducted before computing line `taxAmount`, yet `recordPurchaseItcEntry` records `taxableAmount = subtotal - totalDiscount`. Also references `input.supplierInvoiceNumber`, `input.orderedAt` and `input.purchaseDate` which `validatePurchaseCreatePayload` strips. | Allocate `orderDiscount` proportionally before GST calculation (or match `taxableAmount` to taxed base) and align allowed payload fields with ITC logging. |

#### Database safety, calculations and cleanup

- **Schema (`dataconnect/schema/schema.gql`)**: `purchase_orders` (unique `businessId, purchaseNumber`, indexed `businessId` + `status`/`branchId`/`supplierId`), `purchase_items`, `purchase_receipts` (unique `purchaseOrderId, idempotencyKey`), `supplier_payments`.
- **Calculations**: `summaryMatches: true` (`2` orders, `5450` payable), `totalsConsistent: true`, `taxMatchesItems: true`, `paidMatchesPayments: true`. Source-level `orderDiscount` vs ITC `taxableAmount` mismatch logged as `B30`.
- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (strict financial/inventory safety — never alter real POs, stock, payables or ITC records; `DELETE` returns `405`).
- **Cleanup status**: **Clean — 0 MOD-10 QA records created.** `hasQaPo: false`. No source, schema or configuration edits made.

#### MOD-10 Completion Summary

Both sub-modules (`SUB-018`, `SUB-019`) have recorded results across all five testing categories (`30` cases: `19 PASS`, `3 FAIL`, `6 BLOCKED`, `1 NOT TESTED`, `1 N/A`), 6 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-10/`, 2 new defects (`B29` High, `B30` Medium) plus `B23` repeat are documented, and database safety/cleanup is verified (`0` MOD-10 records created). **MOD-10 is complete for this safe QA phase. MOD-11 has not started.**


### MOD-11 · B2B Wholesale · /dashboard/b2b

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

11 of 26 modules exercised, 0 closed, 15 awaiting prompts. Twenty-three sub-modules registered so far. MOD-11 recorded 51 cases with 31 PASS, 12 FAIL and 8 BLOCKED. Cumulative cycle totals are 479 cases with 322 PASS, 69 FAIL, 61 BLOCKED, 10 NOT TESTED and 17 N/A. Thirty-six distinct defects remain open across the cycle.

#### Discovered sub-modules (exact names from live UI & source)

- **SUB-020 — Dealers** (`DEALERS` tab in `B2bDashboardClient.jsx`)
- **SUB-021 — MOQ & Pricing** (`PRICING` tab in `B2bDashboardClient.jsx`)
- **SUB-022 — Quotations** (`QUOTATIONS` tab in `B2bDashboardClient.jsx` + `/api/v1/b2b/quotations/[quotationId]/pdf`)
- **SUB-023 — Bulk Orders** (`ORDERS` tab in `B2bDashboardClient.jsx`, in-store pickup only)

| Sub-module | TC-01 UI | TC-02 forms | TC-03 security | TC-04 negative | TC-05 responsive |
|---|---|---|---|---|---|
| SUB-020 Dealers | FAIL `B35` | FAIL `B34` · `DF02` BLOCKED | FAIL `B33` · `DS03` BLOCKED | PASS | PASS |
| SUB-021 MOQ & Pricing | FAIL `B35` | FAIL `B34` · `PF03` BLOCKED | FAIL `B31` · `PS02` BLOCKED | PASS | PASS |
| SUB-022 Quotations | PASS | FAIL `B31` · `QF02` BLOCKED | FAIL `B33` · `QS03` BLOCKED | FAIL `B32` | PASS |
| SUB-023 Bulk Orders | PASS | BLOCKED (`OF01`) | PASS (`OS02` BLOCKED) | FAIL `B32`, `B36` | PASS |

Each case ID combines `MOD-11-`, its section's `SUB-` number and row key. All rows inherit `MOD-11 B2B Wholesale`. Browser observations used the existing authenticated Microsoft Edge 159 InPrivate session on `http://localhost:8080/dashboard/b2b` (`GOLD` plan, `entitlement.allowed: true`, `statsMatch: true`, `0` dealers, `0` rules, `0` quotations, `0` orders). All 20 privacy-masked Edge screenshots (`5` viewports × `4` sub-modules) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020..SUB-023/`. No real B2B accounts, rules, quotations, orders, customer segments, stock or notifications were modified.

#### SUB-020 · Dealers (13 cases: 8 PASS, 3 FAIL, 2 BLOCKED)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| D01 | 01 · VIS | Open `/dashboard/b2b` `Dealers` tab | Banner, 4 KPIs, tabs, dealer form and table render | Rendered cleanly with `0` approved/pending dealers and `In-Store Pickup Only` banner | PASS | — | [D1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D1920/D1920_view.png) [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D1366/D1366_view.png) |
| D02 | 01 · VIS | Inspect empty Dealers table & form labels | Explicit empty-state message and visible field labels | Table renders header only with no empty-state message; inline inputs lack visible `<label>` elements | FAIL | B35 | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D1366/D1366_view.png) |
| DF01 | 02 · LOCAL/SOURCE | Check `upsertDealerAccount` numeric & GSTIN validation | Reject non-numeric terms/discount and invalid GSTIN | `creditTermDays` and `discountPercent` evaluate to `NaN` on `"abc"`; `gstin` checks `length <= 20` only | FAIL | B34 | None |
| DF02 | 02 · FORM | Submit live `UPSERT_DEALER` | Persist dealer config | Excluded: mutates `platform_configs` and marks `customers.segment = "WHOLESALE"` | BLOCKED | — | None |
| DS01 | 03 · HTTP | Request `/dashboard/b2b`, `GET`/`POST`/`DELETE /api/v1/b2b` unauthenticated | `307` / `401` / `405` | All returned `307` preserving `next`, `401` and `405` | PASS | — | None |
| DS02 | 03 · SOURCE | Inspect `listBusinessDealers` scoping | Tenant-scoped DB query | Queries all `B2B_DEALER` `platformConfigs` across businesses before JS filtering | FAIL | B33 | None |
| DS03 | 03 · SEC | Cross-tenant / restricted-role / expired-session isolation | Deny unauthorized access | Only active Business Owner session available | BLOCKED | — | None |
| DN01 | 04 · NEG | `POST` bad JSON, unknown action, `dealerBadUuid`, `dealerNotFound` | Reject safely | `400`, `422`, `422`, `404` returned (note: `404` carries error code `"VALIDATION_ERROR"`) | PASS | — | None |
| DV1920 | 05 · VP | `1920 × 1080` Dealers | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [D1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D1920/D1920_view.png) |
| DV1366 | 05 · VP | `1366 × 768` Dealers | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [D1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D1366/D1366_view.png) |
| DV768 | 05 · VP | `768 × 1024` Dealers | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [D768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D768/D768_view.png) |
| DV390 | 05 · VP | `390 × 844` Dealers | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [D390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D390/D390_view.png) |
| DV360 | 05 · VP | `360 × 800` Dealers | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [D360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-020/D360/D360_view.png) |

#### SUB-021 · MOQ & Pricing (13 cases: 7 PASS, 4 FAIL, 2 BLOCKED)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| P01 | 01 · VIS | Open `MOQ & Pricing` tab | Scope selector, MOQ, discount, Save Rule & table render | Rendered cleanly with all controls visible | PASS | — | [P1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P1920/P1920_view.png) [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P1366/P1366_view.png) |
| P02 | 01 · VIS | Inspect empty rules table & form labels | Empty-state message and visible labels | Renders header only with no empty-state message; bare inputs lack visible `<label>` elements | FAIL | B35 | [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P1366/P1366_view.png) |
| PF01 | 02 · LOCAL | Run `resolveWholesalePrice` vectors (`V1`–`V4`) | Below MOQ = retail; at MOQ+dealer 5% = `85.5`; tier = `75`; expired ignored | All 4 vectors matched exactly | PASS | — | None |
| PF02 | 02 · SOURCE | Check `saveWholesalePricingRule` validation | Finite numbers, tenant-owned `scopeValue`, reject `moq <= 0` | No `NaN` guard, no tenant check on `scopeValue`, and `moq: Number(0 || 5)` silently turns `0` into `5` | FAIL | B34 | None |
| PF03 | 02 · FORM | Submit live `SAVE_RULE` | Persist pricing rule | Excluded: mutates business `B2B_PRICING` config | BLOCKED | — | None |
| PS01 | 03 · SOURCE | Check `createQuotationOrOrder` dealer discount trust boundary | Server fetches verified dealer discount from DB | Accepts caller-supplied `body.dealer.discountPercent` from POST body directly (client price manipulation risk) | FAIL | B31 | None |
| PS02 | 03 · SEC | Cross-tenant / restricted-role pricing rule edits | Deny unauthorized writes | Only active owner session available | BLOCKED | — | None |
| PN01 | 04 · NEG | `POST` `SAVE_RULE` with empty `scopeValue` | Reject safely | Returned `422 VALIDATION_ERROR` | PASS | — | None |
| PV1920 | 05 · VP | `1920 × 1080` MOQ & Pricing | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P1920/P1920_view.png) |
| PV1366 | 05 · VP | `1366 × 768` MOQ & Pricing | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P1366/P1366_view.png) |
| PV768 | 05 · VP | `768 × 1024` MOQ & Pricing | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P768/P768_view.png) |
| PV390 | 05 · VP | `390 × 844` MOQ & Pricing | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P390/P390_view.png) |
| PV360 | 05 · VP | `360 × 800` MOQ & Pricing | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [P360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-021/P360/P360_view.png) |

#### SUB-022 · Quotations (13 cases: 8 PASS, 3 FAIL, 2 BLOCKED)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| Q01 | 01 · VIS | Open `Quotations` tab | Table and empty state render cleanly | Rendered `"No wholesale quotations yet."` cleanly | PASS | — | [Q1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-022/Q1920/Q1920_view.png) [Q1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-022/Q1366/Q1366_view.png) |
| QF01 | 02 · SOURCE | Check `createQuotationOrOrder` GST & entitlement | Apply GST and verify plan entitlement | Omits GST/tax calculation (`grandTotal = sum(unitPrice * qty)`) and skips `checkB2bEntitlement` | FAIL | B31 | None |
| QF02 | 02 · FORM | Create live quotation | Persist quotation & PDF | Excluded: inserts irreversible `platform_audit_logs` record | BLOCKED | — | None |
| QS01 | 03 · HTTP/NEG | Anonymous PDF `401`, `pdfBadId` `422`, `pdfNotFound` `404` | Reject safely | All 3 returned expected `401`, `422`, `404` | PASS | — | None |
| QS02 | 03 · SOURCE | Check PDF RBAC & `listLogs` scoping | Require `canView` and tenant-scoped query | PDF route omits `getB2bPermissions(session).canView`; `listLogs` queries all businesses (`limit: 300`) before JS filtering | FAIL | B33 | None |
| QS03 | 03 · SEC | Cross-tenant / restricted-role quotation PDF access | Deny unauthorized access | Only active owner session available | BLOCKED | — | None |
| QN01 | 04 · NEG | `quoteEmptyItems`, `quoteStatusBadId`, `quoteStatusNotFound` | Reject safely | `422`, `422`, `404` returned | PASS | — | None |
| QN02 | 04 · SOURCE | Inspect `updateB2bDocumentStatus` transition checks | Allowlist valid statuses & transitions | Accepts any arbitrary string as `status` with zero transition validation | FAIL | B32 | None |
| QV1920 | 05 · VP | `1920 × 1080` Quotations | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [Q1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-022/Q1920/Q1920_view.png) |
| QV1366 | 05 · VP | `1366 × 768` Quotations | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [Q1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-022/Q1366/Q1366_view.png) |
| QV768 | 05 · VP | `768 × 1024` Quotations | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [Q768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-022/Q768/Q768_view.png) |
| QV390 | 05 · VP | `390 × 844` Quotations | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [Q390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-022/Q390/Q390_view.png) |
| QV360 | 05 · VP | `360 × 800` Quotations | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [Q360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-022/Q360/Q360_view.png) |

#### SUB-023 · Bulk Orders (12 cases: 8 PASS, 2 FAIL, 2 BLOCKED)

| ID | TC · method | Scenario | Expected | Observed | Status | Bug | Screenshot |
|---|---|---|---|---|---|---|---|
| O01 | 01 · VIS | Open `Bulk Orders` tab & reconcile KPIs | Table, empty state & stats match | Rendered `"No bulk orders yet."`; `statsMatch: true` (`0` volume) | PASS | — | [O1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-023/O1920/O1920_view.png) [O1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-023/O1366/O1366_view.png) |
| OF01 | 02 · FORM | Create live bulk order | Persist & reserve stock | Excluded: inserts irreversible `platform_audit_logs` record | BLOCKED | — | None |
| OS01 | 03 · HTTP | Anonymous `GET`/`POST`/`DELETE /api/v1/b2b` | `401` / `405` | All 3 verified (`401`, `401`, `405`) | PASS | — | None |
| OS02 | 03 · SEC | Cross-tenant / restricted-role bulk order actions | Deny unauthorized access | Only active owner session available | BLOCKED | — | None |
| ON01 | 04 · NEG | `orderEmptyItems` & `orderStatusNotFound` | Reject safely | `422` and `404` returned | PASS | — | None |
| ON02 | 04 · SOURCE | Inspect `UPDATE_ORDER_STATUS` validation | Allowlist valid transitions | `updateB2bDocumentStatus` accepts arbitrary status strings | FAIL | B32 | None |
| ON03 | 04 · SOURCE | Check inventory reservation on `PENDING_APPROVAL` bulk order | Reserve branch stock until approval/cancel | Checks available stock once at creation time but does not reserve stock | FAIL | B36 | None |
| OV1920 | 05 · VP | `1920 × 1080` Bulk Orders | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [O1920](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-023/O1920/O1920_view.png) |
| OV1366 | 05 · VP | `1366 × 768` Bulk Orders | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [O1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-023/O1366/O1366_view.png) |
| OV768 | 05 · VP | `768 × 1024` Bulk Orders | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [O768](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-023/O768/O768_view.png) |
| OV390 | 05 · VP | `390 × 844` Bulk Orders | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [O390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-023/O390/O390_view.png) |
| OV360 | 05 · VP | `360 × 800` Bulk Orders | No overflow or interception | `overflow: false`, `assistantIntercepts: []` | PASS | — | [O360](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/SUB-023/O360/O360_view.png) |

#### Defect register update

Six new defects (`B31`–`B36`: 3 High, 2 Medium, 1 Low). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B31 | High · SUB-021, SUB-022 | `createQuotationOrOrder` (`src/app/api/v1/b2b/route.js` line 62; `service.js` line 258) accepts caller-supplied `dealer.discountPercent` instead of loading the verified server-side dealer record, omits `checkB2bEntitlement`, and omits GST calculation. | Look up dealer discount strictly from DB by `customerId`, enforce `checkB2bEntitlement` on POST, and compute CGST/SGST/IGST using `calculateGstLine`. |
| B32 | High · SUB-022, SUB-023 | `updateB2bDocumentStatus` (`src/lib/b2b/service.js` lines 339–351) accepts any arbitrary string as `status` with no allowlist or state-transition rules. | Enforce explicit allowlists and forward-only transitions per `targetType`. |
| B33 | High · SUB-020, SUB-022 | `listLogs` (`limit: 300`) and `listBusinessDealers` query across all businesses before JS filtering; `GET /api/v1/b2b/quotations/[quotationId]/pdf` omits `getB2bPermissions(session).canView` RBAC check. | Move B2B dealers, quotations and orders into dedicated indexed business-scoped tables and enforce `canView` on the PDF route. |
| B34 | Medium · SUB-020, SUB-021 | `upsertDealerAccount` and `saveWholesalePricingRule` lack `Number.isFinite` (`NaN`) guards, GSTIN format validation, and tenant ownership checks on `scopeValue` for `PRODUCT`/`CATEGORY`; `moq: Number(0 || 5)` silently turns `0` into `5`. | Validate finite numbers with explicit `422` errors, validate GSTIN regex when supplied, and verify `scopeValue` belongs to `businessId`. |
| B35 | Low · SUB-020, SUB-021 | Empty `Dealers` and `MOQ & Pricing` tables render headers with no empty-state message; inline form inputs lack visible `<label>` elements. `404` responses in `route.js` use code `"VALIDATION_ERROR"`. | Add empty-state rows, associate visible `<label>` elements, and return `"NOT_FOUND"` for `404` errors. |
| B36 | Medium · SUB-023 | Creating a `PENDING_APPROVAL` bulk order checks stock once at creation but does not reserve inventory, risking overselling before approval. | Reserve branch stock under lock on order creation (or recheck/reserve on approval) with release on cancel/expiry. |

#### Database verification and cleanup

- **Storage**: No dedicated B2B tables in `dataconnect/schema/schema.gql`; uses `platform_configs` (`B2B_DEALER:<customerId>`, `B2B_PRICING:<businessId>`) and `platform_audit_logs` (`target_type = "B2B_QUOTATION" | "B2B_ORDER"`).
- **CRUD summary**: `READ` **PASS** (`statsMatch: true`); `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (`DELETE` returns `405`, irreversible audit logs and customer segment mutation).
- **Cleanup status**: **Clean — 0 MOD-11 QA records created.** No source, schema or configuration edits made.

#### MOD-11 Completion Summary

All four discovered sub-modules (`SUB-020 Dealers`, `SUB-021 MOQ & Pricing`, `SUB-022 Quotations`, `SUB-023 Bulk Orders`) have recorded results across all five testing categories (`51` cases: `31 PASS`, `12 FAIL`, `8 BLOCKED`), 20 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-11/`, 6 new defects (`B31`–`B36`) are documented, and database safety/cleanup is verified (`0` MOD-11 records created). **MOD-11 is complete for this safe QA phase. MOD-12 has not started.**


### MOD-12 · Online Shop Management · /dashboard/shop

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

12 of 26 modules exercised, 0 closed, 14 awaiting prompts. Forty sub-modules registered so far (`SUB-001`–`SUB-040`). MOD-12 recorded 85 cases (`17 sub-modules × 5 categories`) with 62 PASS, 6 FAIL, 15 BLOCKED and 2 N/A. Cumulative cycle totals are 564 cases with 384 PASS, 75 FAIL, 76 BLOCKED, 10 NOT TESTED and 19 N/A. Thirty-nine distinct defects remain open across the cycle.

**Strict scope confirmation:** Only the authenticated Business Owner dashboard (`/dashboard/shop`) and internal `/api/v1/shop/*` routes were tested. **Zero public customer storefront routes (`/shop/*` or `/api/v1/public/*`) were opened, tested, published, unpublished, or modified.** Zero real store branding, settings, pages, banners, categories, domains, SEO, shipping, taxes, payment methods, orders or refunds were changed.

#### Exact discovered 17 sub-modules (in `ShopNavigation.jsx` order)

| SUB ID | Navigation group | Exact tab name | Key API endpoint |
|---|---|---|---|
| SUB-024 | Primary | Storefront Dashboard | `GET /api/v1/shop/dashboard` |
| SUB-025 | Primary | Online Orders | `GET /api/v1/shop/orders/[saleId]` |
| SUB-026 | Primary | Product Catalog | `PATCH /api/v1/shop/products/[productId]` |
| SUB-027 | Customer & Sales | Returns | `GET /api/v1/shop/management/returns` |
| SUB-028 | Customer & Sales | Enquiries | `GET /api/v1/shop/enquiries` |
| SUB-029 | Customer & Sales | Reviews | `GET /api/v1/shop/management/reviews` |
| SUB-030 | Customer & Sales | Wishlist Analytics | `GET /api/v1/shop/management/wishlist` |
| SUB-031 | Storefront Look | Store Design | `GET /api/v1/shop/design` |
| SUB-032 | Storefront Look | Banners | `GET /api/v1/shop/banners` |
| SUB-033 | Storefront Look | Categories | `GET /api/v1/shop/categories` |
| SUB-034 | Storefront Look | Store Pages | `GET /api/v1/shop/pages` |
| SUB-035 | Setup & Config | Shop Settings | `GET/POST/PATCH /api/v1/shop` |
| SUB-036 | Setup & Config | Payments & Refunds | `GET /api/v1/shop/payments` |
| SUB-037 | Setup & Config | Shipping & Pickup | `GET /api/v1/shop/shipping` |
| SUB-038 | Setup & Config | Domains | `GET /api/v1/shop/management/domains` |
| SUB-039 | Setup & Config | SEO & URLs | `GET /api/v1/shop/seo` |
| SUB-040 | Setup & Config | Advanced Settings | `GET /api/v1/shop/management/operations` |

#### Five-category matrix (all 17 sub-modules independently reported)

| SUB ID | Name | TC-01 UI | TC-02 Form Validation | TC-03 Security | TC-04 Negative | TC-05 Responsive | Evidence Folder |
|---|---|---|---|---|---|---|---|
| SUB-024 | Storefront Dashboard | PASS | N/A | PASS (`401`, no secrets) | PASS (`400` bad JSON) | FAIL `B04` (`V1366` AI Help overlaps KPI; 5 VPs no overflow) | [SUB-024](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-024/V1366.png) |
| SUB-025 | Online Orders | PASS | BLOCKED (no live order writes) | PASS (`401`) | PASS (`422` bad ID, `404` missing) | PASS (5 VPs no overflow) | [SUB-025](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-025/V1366.png) |
| SUB-026 | Product Catalog | PASS | BLOCKED (no live visibility writes) | PASS (`401`) | PASS (`422` bad ID) | PASS (5 VPs no overflow) | [SUB-026](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-026/V1366.png) |
| SUB-027 | Returns | PASS | BLOCKED (no live refund/return writes) | PASS (`401`) | PASS (`422` unknown section) | PASS (`1366` & `390` no overflow) | [SUB-027](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-027/V1366.png) |
| SUB-028 | Enquiries | PASS (skeleton) | BLOCKED (API `500`) | FAIL `B37` (unauth `500`) | FAIL `B37` (auth `GET` & bad-ID `PATCH` `500`) | PASS (`1366` & `390` no overflow) | [SUB-028](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-028/V1366.png) |
| SUB-029 | Reviews | PASS | BLOCKED (no live moderation writes) | PASS (`401`) | PASS (`422` unknown section) | PASS (`1366` & `390` no overflow) | [SUB-029](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-029/V1366.png) |
| SUB-030 | Wishlist Analytics | PASS | N/A | PASS (`401`) | PASS (`422` unknown section) | PASS (`1366` & `390` no overflow) | [SUB-030](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-030/V1366.png) |
| SUB-031 | Store Design | PASS | BLOCKED (no live branding writes) | PASS (`401`, no secrets) | PASS (`200` read) | PASS (`1366` & `390` no overflow) | [SUB-031](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-031/V1366.png) |
| SUB-032 | Banners | PASS | BLOCKED (no live banner/upload writes) | PASS (`401`, `403` entitlement) | PASS (`403` on bad ID) | PASS (`1366` & `390` no overflow) | [SUB-032](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-032/V1366.png) |
| SUB-033 | Categories | PASS | BLOCKED (no live category writes) | PASS (`401`) | PASS (`422` bad ID) | PASS (`1366` & `390` no overflow) | [SUB-033](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-033/V1366.png) |
| SUB-034 | Store Pages | PASS | BLOCKED (no live CMS writes) | PASS (`401`, `403` entitlement) | PASS (`403` on bad ID) | PASS (`1366` & `390` no overflow) | [SUB-034](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-034/V1366.png) |
| SUB-035 | Shop Settings | FAIL `B39` (`Active`/`Published` vs entitlement warning) | BLOCKED (no live publish/settings writes) | PASS (`401`, `405` `DELETE`, no secrets) | PASS (`400` bad JSON) | PASS (`1366` & `390` no overflow) | [SUB-035](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-035/V1366.png) |
| SUB-036 | Payments & Refunds | PASS | BLOCKED (no live payment config writes) | PASS (`401`, no secrets) | PASS (`200` read) | PASS (`1366` & `390` no overflow) | [SUB-036](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-036/V1366.png) |
| SUB-037 | Shipping & Pickup | PASS | BLOCKED (no live shipping rule writes) | PASS (`401`, no secrets) | PASS (`200` read) | PASS (`1366` & `390` no overflow) | [SUB-037](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-037/V1366.png) |
| SUB-038 | Domains | PASS | BLOCKED (no live domain/DNS writes) | PASS (`401`, no secrets) | PASS (`200` read) | PASS (`1366` & `390` no overflow) | [SUB-038](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-038/V1366.png) |
| SUB-039 | SEO & URLs | PASS | BLOCKED (no live SEO writes) | PASS (`401`, no secrets) | PASS (`200` read) | PASS (`1366` & `390` no overflow) | [SUB-039](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-039/V1366.png) |
| SUB-040 | Advanced Settings | PASS (skeleton) | BLOCKED (API `422`) | FAIL `B38` (unauth `422` instead of `401`) | FAIL `B38` (auth `GET` `422 STOREFRONT_ERROR`) | PASS (`1366` & `390` no overflow) | [SUB-040](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-040/V1366.png) |

Each case ID is `MOD-12-<SUB-ID>-TC0<1..5>`. Live browser testing ran in Microsoft Edge 159 InPrivate on `http://localhost:8080/dashboard/shop`. `13/15` read-only GET APIs returned `200 ok: true` with `hasSecretKey: false` (no `apiSecret`, `secretKey`, `webhookSecret`, `privateKey` or password values leaked). All `17` tabs opened cleanly with zero horizontal page overflow at `1366 × 768` and `390 × 844` (plus `1920`, `768`, `360` on the 3 primary tabs `SUB-024`–`SUB-026`). `43` privacy-masked PNG screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/SUB-024..SUB-040/`.

#### Defect register update

Three new defects (`B37` High, `B38` High, `B39` Low) plus repeat of `B04` (Medium) on `SUB-024/V1366.png`. No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B04 | Medium · SUB-024 | Floating `AI Help` button visually overlaps the `Online Sales Revenue` KPI card at `1366 × 768` (`SUB-024/V1366.png`). | Reposition or reserve space for the floating launcher so KPI cards remain fully readable. |
| B37 | High · SUB-028 | `src/app/api/v1/shop/enquiries/route.js` (lines 11–12, 27–28) checks `if (!session)` instead of `if (!session.authenticated)` and passes arguments to `apiError` in reversed order (`message, status, code`). Unauthenticated and authenticated `GET /api/v1/shop/enquiries` and `PATCH /api/v1/shop/enquiries/not-a-uuid` all return **`500`**. | Check `if (!session.authenticated)` and fix `apiError(code, message, status)` calls across `/api/v1/shop/enquiries`. |
| B38 | High · SUB-040 | `src/app/api/v1/shop/management/[section]/route.js` omits an authentication check before invoking `readStoreManagement(session, section)`, so unauthenticated `GET /api/v1/shop/management/operations` returns **`422 STOREFRONT_ERROR`** instead of **`401 UNAUTHORIZED`**. Authenticated `GET` also returns `422` (UI tab `operations` is not matched by backend section handler). | Guard `if (!session.authenticated) return apiError("UNAUTHORIZED", ..., 401)` first, and support or remove the `operations` section mismatch. |
| B39 | Low · SUB-035 | `Shop Settings` (`SUB-035/V1366.png`) displays `Active` and `Published` status badges while the top header banner warns `Online Shop Entitlement Inactive` (`ONLINE_SHOP` not enabled on the current plan). | Reflect effective plan entitlement state clearly alongside stored publication status so owners understand whether the store is actually reachable. |

#### Database verification, safety and cleanup

- **CRUD summary**: `READ` **PASS** on 13/15 endpoints (`500` on `enquiries`, `422` on `operations`); `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (strict rule: never alter live storefront branding, pages, banners, domains, SEO, shipping, taxes, payments, orders or publication state; `DELETE /api/v1/shop` returns `405`).
- **Cleanup status**: **Clean — 0 MOD-12 QA records created.** Public storefront untouched. No source, schema or configuration edits made.
- **Limitations**: Single Business Owner session; `ONLINE_SHOP` feature entitlement inactive on this plan (`403 ENTITLEMENT_REQUIRED` on banner/page PATCH); secondary tabs captured at `1366 × 768` and `390 × 844` while primary tabs (`SUB-024`–`SUB-026`) covered all 5 viewports.

#### MOD-12 Completion Summary

All 17 discovered sub-modules (`SUB-024`–`SUB-040`) have recorded results across all five testing categories (`85` cases: `62 PASS`, `6 FAIL`, `15 BLOCKED`, `2 N/A`), 43 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-12/`, 3 new defects (`B37`–`B39`) plus `B04` repeat are documented, public storefront remained completely untouched, and `0` MOD-12 QA records were created. **MOD-12 is complete for this safe QA phase. MOD-13 has not started.**


### MOD-13 · Offers & Loyalty · /dashboard/offers

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

13 of 26 modules exercised, 0 closed, 13 awaiting prompts. Forty-six sub-modules registered so far (`SUB-001`–`SUB-046`). MOD-13 recorded 30 cases (`6 sub-modules × 5 categories`) with 25 PASS, 2 FAIL and 3 BLOCKED. Cumulative cycle totals are 594 cases with 409 PASS, 77 FAIL, 79 BLOCKED, 10 NOT TESTED and 19 N/A. Forty-one distinct defects remain open across the cycle.

#### Discovered sub-modules (exact names from live UI & source)

- **SUB-041 — Promotional Offers** (`Promotional Offers` tab + `/dashboard/offers/[offerId]`)
- **SUB-042 — Loyalty Program** (`Loyalty Program` tab — rules, points adjustment, transaction history)
- **SUB-043 — Storefront Offers** (`Storefront Offers` tab — `StoreOffersTab`)
- **SUB-044 — Storefront Coupons** (`Storefront Coupons` tab — `StoreCouponsTab`)
- **SUB-045 — Rewards Hub: Tiers, Rules & Customer Wallet** (`Wallet, Tiers & Gift Cards` → `Tiers & Rules` / `Customer Wallet`)
- **SUB-046 — Rewards Hub: Gift Cards & Referrals** (`Wallet, Tiers & Gift Cards` → `Gift Cards` / `Referrals`)

#### Five-category matrix (all 6 sub-modules independently reported)

| SUB ID | Name | TC-01 UI | TC-02 Form Validation | TC-03 Security | TC-04 Negative | TC-05 Responsive | Evidence Folder |
|---|---|---|---|---|---|---|---|
| SUB-041 | Promotional Offers | PASS | PASS (`422` neg/over100/reversed dates) | PASS (`307`, `401`, `405`) | PASS (`422` bad ID, `404` missing, `400` bad JSON) | PASS (5 VPs no overflow) | [SUB-041](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/SUB-041/V1366.png) |
| SUB-042 | Loyalty Program | PASS | PASS (`422` neg earn/bad UUID/zero qty) | PASS (`401`) | PASS (`400` bad JSON) | PASS (5 VPs no overflow) | [SUB-042](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/SUB-042/V1366.png) |
| SUB-043 | Storefront Offers | PASS | BLOCKED (no live offer writes) | PASS (`401`) | PASS (`422` empty, `404` missing) | PASS (5 VPs no overflow) | [SUB-043](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/SUB-043/V1366.png) |
| SUB-044 | Storefront Coupons | PASS | BLOCKED (no live coupon writes) | PASS (`401`) | PASS (`404` missing) | PASS (5 VPs no overflow) | [SUB-044](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/SUB-044/V1366.png) |
| SUB-045 | Rewards Hub: Tiers, Rules & Wallet | PASS | FAIL `B40` (`amount: -5` accepted as `+5`) | FAIL `B40`, `B41` (no customer check + GraphQL string interp) | PASS (`400` bad JSON, `422` bad action) | PASS (5 VPs no overflow) | [SUB-045](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/SUB-045/V1366.png) |
| SUB-046 | Rewards Hub: Gift Cards & Referrals | PASS | PASS (`422` `initialValue: 0`) | PASS (`401`, `405`) | BLOCKED (no live GC/referral writes) | PASS (5 VPs no overflow) | [SUB-046](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/SUB-046/V1366.png) |

Each case ID is `MOD-13-<SUB-ID>-TC0<1..5>`. Live browser testing ran in Microsoft Edge 159 InPrivate on `http://localhost:8080/dashboard/offers`. All `15/15` unauthenticated HTTP checks passed (`307` login redirects preserving `next`, `401` on all 11 protected APIs, `405` on both `DELETE` routes). `30` privacy-masked PNG screenshots (`6 sub-modules × 5 viewports`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/SUB-041..SUB-046/`.

#### Defect register update

Two new High-severity defects (`B40`, `B41`). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B40 | High · SUB-045 | `postWalletTransaction` (`src/lib/loyalty/rewards.js` lines 348–360) wraps `amount` in **`Math.abs()`** before checking `> 0`, and **never verifies** that `customerId` exists or belongs to `businessId`. Confirmed live: `POST /api/v1/loyalty/rewards` with `{ action: "WALLET_TX", customerId: "00000000-0000-0000-0000-000000000000", amount: -5 }` returned **`201 Created`**, crediting `+5` to a nonexistent zero UUID in `platform_audit_logs`. | Reject non-positive/non-finite `amount` before `Math.abs`, and verify `customer.businessId === businessId` via GraphQL before posting any wallet transaction. |
| B41 | High · SUB-045 | `reverseSaleLoyaltyPoints` (`src/lib/loyalty/rewards.js` line 229) injects `customerId` via raw string interpolation (`.replace("$customerId", `"${customerId}"`)`) instead of a parameterized `$customerId: UUID!` variable. | Validate `isValidUuid(customerId)` and pass `$customerId: UUID!` as a GraphQL variable. |

#### Database verification, safety and QA record disclosure

- **Schema (`dataconnect/schema/schema.gql`)**: `promotional_offers` (unique `businessId, code`), `loyalty_configs` (unique `businessId`), `loyalty_transactions` (indexed `businessId` + `customerId`/`saleOrderId`). Extended rewards (wallet, gift cards, referrals, tier config) use `platform_configs` (`LOYALTY_EXT`) and `platform_audit_logs` (`WALLET_LEDGER`).
- **Live state before test**: `0` offers, `2` customers (both `BRONZE`, `0` loyalty points), `0` loyalty transactions, `0` active gift cards, `0` referrals, `0` wallet transactions.
- **Disclosed QA-created record (caused by `B40`)**: The negative test `POST /api/v1/loyalty/rewards` (`action: "WALLET_TX"`, `customerId: "00000000-0000-0000-0000-000000000000"`, `amount: -5`) unexpectedly returned **`201 Created`** due to `B40` and inserted **1 orphaned `WALLET_LEDGER` record** in `platform_audit_logs` targeting the nonexistent zero UUID (`00000000-0000-0000-0000-000000000000`, `amount: 5`, `direction: "CREDIT"`). **Zero real customer accounts, loyalty balances, offers, coupons, gift cards or referrals were affected.** Because `platform_audit_logs` is append-only (`DELETE` returns `405`), cleanup of that single orphaned zero-UUID record requires DB-admin removal during remediation.
- **Cleanup**: No real customer or business records modified. No source, schema or configuration edits made.

#### MOD-13 Completion Summary

All 6 discovered sub-modules (`SUB-041`–`SUB-046`) have recorded results across all five testing categories (`30` cases: `25 PASS`, `2 FAIL`, `3 BLOCKED`), 30 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-13/`, 2 new High-severity defects (`B40`, `B41`) are documented, and the single orphaned zero-UUID `WALLET_LEDGER` row caused by `B40` is explicitly disclosed. **MOD-13 is complete for this safe QA phase. MOD-14 has not started.**


### MOD-14 · Expense Management · /dashboard/expenses

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

14 of 26 modules exercised, 0 closed, 12 awaiting prompts. Forty-nine sub-modules registered so far (`SUB-001`–`SUB-049`). MOD-14 recorded 15 cases (`3 sub-modules × 5 categories`) with 10 PASS, 3 FAIL, 1 BLOCKED and 1 N/A. Cumulative cycle totals are 609 cases with 419 PASS, 80 FAIL, 80 BLOCKED, 10 NOT TESTED and 20 N/A. Forty-three distinct defects remain open across the cycle.

#### Discovered sub-modules (exact names from live UI)

- **SUB-047 — Expenses** (`Expenses` tab + `/dashboard/expenses/[expenseId]`)
- **SUB-048 — Categories** (`Categories (0)` tab — expense categories management)
- **SUB-049 — Expense Summary** (`Expense Summary` tab — category, branch and date summaries)

#### Five-category matrix (all 3 sub-modules independently reported)

| SUB ID | Name | TC-01 UI | TC-02 Form Validation | TC-03 Security | TC-04 Negative | TC-05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-047 | Expenses | PASS (4 KPIs, filters, empty state) | PASS (`422` title/zero/neg/date/method/status) | PASS (`307`, `401`, `405`, `403`, `javascript:` blocked) | FAIL `B02` (reversed dates `200`) | PASS (5 VPs no overflow) | [E1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-14/SUB-047/E1366/E1366_view.png) |
| SUB-048 | Categories | FAIL `B43` (blank empty tab) | PASS (`422` short name) | PASS (`401`, `405`) | PASS (`400` bad JSON, `422` bad ID, `404` missing) | PASS (5 VPs no overflow) | [C1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-14/SUB-049/C1366/C1366_view.png) |
| SUB-049 | Expense Summary | PASS (`200` summary keys reconciled) | N/A (read-only) | PASS (`401`) | FAIL `B42` (no approval state guard) | BLOCKED (tab screenshot not separately captured) | [C1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-14/SUB-049/C1366/C1366_view.png) |

Each case ID is `MOD-14-<SUB-ID>-TC0<1..5>`. Live browser testing ran in Microsoft Edge 159 InPrivate on `http://localhost:8080/dashboard/expenses`. All `11/11` unauthenticated HTTP checks passed (`307` redirects preserving `next`, `401` on all 7 protected APIs, `405` on both `DELETE` routes). Invalid detail URL `/dashboard/expenses/not-a-uuid` renders `"Invalid expense ID format."`. `10` privacy-masked Edge PNGs are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-14/` (`SUB-047/E1920`–`E360`, `SUB-049/C1920`–`C360`).

#### Defect register update

Two new defects (`B42` High, `B43` Low) plus repeat of `B02` (Medium). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B02 | Medium · SUB-047 | `GET /api/v1/expenses?fromDate=2099-01-01&toDate=2020-01-01` returns **`200`** with empty results instead of `422` (`src/lib/expense/service.js` lines 555–566). | Reject reversed date ranges (`fromMs > toMs`) with `422 VALIDATION_ERROR`. |
| B42 | High · SUB-049 | `updateExpenseRecord` (`src/lib/expense/service.js` lines 660–675) has no approval state-transition guard — permits flipping `APPROVED ↔ REJECTED` and editing `amount`/`title`/`expenseDate` of already-`APPROVED` expenses. | Lock finalized (`APPROVED`/`REJECTED`) records from arbitrary edits/re-flips or require an explicit reversal workflow. |
| B43 | Low · SUB-048 | `Categories (0)` tab renders a blank empty region below the tab bar with no empty-state message when `categories.length === 0` (`C1366_view.png`). | Display an explicit empty-state card with a `+ Add Category` action prompt. |

#### Financial verification, database safety and cleanup

- **Schema (`dataconnect/schema/schema.gql`)**: `expense_categories`, `expenses` and `expense_histories`.
- **Reconciliation**: `0` expenses, `0` categories, `totalRecordedAmount: 0`, `approvedAmount: 0`, `pendingAmount: 0`, `byCategory: []`, `byBranch: []`, `byDate: []`, `hasQaExpense: false`.
- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (strict financial safety — never create/edit/approve/reject real expenses; `DELETE` returns `405`).
- **Cleanup status**: **Clean — 0 MOD-14 QA records created.** No source, schema or configuration edits made.

#### MOD-14 Completion Summary

All 3 discovered sub-modules (`SUB-047 Expenses`, `SUB-048 Categories`, `SUB-049 Expense Summary`) have recorded results across all five testing categories (`15` cases: `10 PASS`, `3 FAIL`, `1 BLOCKED`, `1 N/A`), 10 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-14/`, 2 new defects (`B42` High, `B43` Low) plus `B02` repeat are documented, and `0` MOD-14 QA records were created. **MOD-14 is complete for this safe QA phase. MOD-15 has not started.**


### MOD-15 · GST & Compliance · /dashboard/gst

**24 December 2026 · Microsoft Edge 159.0.4402.78 InPrivate · Business Owner · Open**

15 of 26 modules exercised, 0 closed, 11 awaiting prompts. Sixty-two sub-modules registered so far (`SUB-001`–`SUB-062`). MOD-15 recorded 65 cases (`13 sub-modules × 5 categories`) with 42 PASS, 10 FAIL, 8 BLOCKED and 5 N/A. Cumulative cycle totals are 674 cases with 461 PASS, 90 FAIL, 88 BLOCKED, 10 NOT TESTED and 25 N/A. Forty-four distinct defects remain open across the cycle.

**Government API / filing safety confirmation:** **Zero external government portals, GSTN APIs, IRP e-invoice services or e-way bill services were called.** Zero GST returns (GSTR-1 / GSTR-3B) were filed, zero IRNs or e-way bills were generated, and zero real registrations, rates, invoices, ITC entries or tax liabilities were modified.

#### Exact discovered 13 sub-modules & five-category matrix

| SUB ID | Route & Discovered Name | TC-01 UI | TC-02 Form Validation | TC-03 Security | TC-04 Negative | TC-05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-050 | `/dashboard/gst` · GST Overview (`Indian GST Compliance Hub`) | PASS | N/A | PASS (`307`, `401`, no secrets) | FAIL `B02` (reversed dates `200`) | PASS (5 VPs no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-050/V1366.png) |
| SUB-051 | `/dashboard/gst/registrations` · GST Registrations & Branch Mapping | PASS | BLOCKED (no live reg writes) | PASS (`307`, `401`) | PASS (`200` read) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-051/V1366.png) |
| SUB-052 | `/dashboard/gst/hsn-sac` · HSN / SAC | FAIL `B44` (`Business Dashboard` heading) | BLOCKED (no master writes) | PASS (`307`, `401`) | PASS (`400` bad JSON) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-052/V1366.png) |
| SUB-053 | `/dashboard/gst/tax-rates` · Tax Rates | FAIL `B44` (`Business Dashboard` heading) | BLOCKED (no rate writes) | PASS (`307`, `401`) | PASS (`400` bad JSON) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-053/V1366.png) |
| SUB-054 | `/dashboard/gst/place-of-supply` · Place of Supply | FAIL `B44` (`Business Dashboard` heading) | N/A | PASS (`307`, `401`) | PASS (`200` read) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-054/V1366.png) |
| SUB-055 | `/dashboard/gst/sales-register` · Sales GST Register | PASS | N/A | PASS (`307`, `401`) | PASS (`200` read) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-055/V1366.png) |
| SUB-056 | `/dashboard/gst/purchase-register` · Purchase Register | FAIL `B44` (`Business Dashboard` heading) | N/A | PASS (`307`, `401`) | PASS (`200` read) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-056/V1366.png) |
| SUB-057 | `/dashboard/gst/itc` · ITC Ledger | FAIL `B44` (`Business Dashboard` heading) | BLOCKED (no ITC writes) | PASS (`307`, `401`, `405` POST) | PASS (`400` bad JSON, `422` no ID) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-057/V1366.png) |
| SUB-058 | `/dashboard/gst/returns` · GSTR-1 / 3B | FAIL `B44` (`Business Dashboard` heading) | BLOCKED (no return filing) | PASS (`307`, `401`) | PASS (`400` bad JSON) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-058/V1366.png) |
| SUB-059 | `/dashboard/gst/einvoice` · E-Invoice (IRP) Preparation | PASS | BLOCKED (no IRN generation) | PASS (`307`, `401`) | PASS (`200` read) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-059/V1366.png) |
| SUB-060 | `/dashboard/gst/eway-bill` · E-Way Bill | FAIL `B44` (`Business Dashboard` heading) | BLOCKED (no EWB generation) | PASS (`307`, `401`) | PASS (`200` read) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-060/V1366.png) |
| SUB-061 | `/dashboard/gst/reconciliation` · GSTR-2B Reconciliation | PASS | BLOCKED (no live recon writes) | PASS (`307`, `401`) | PASS (`200` read) | PASS (`1366`/`390` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-061/V1366.png) |
| SUB-062 | `/dashboard/gst/reports` · GST Reports | FAIL `B44` (`Business Dashboard` heading) | N/A | PASS (`307`, `401`, `403` bad branch) | FAIL `B02` (reversed dates `200`) | PASS (`1366` no overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-062/V1366.png) |

Each case ID is `MOD-15-<SUB-ID>-TC0<1..5>`. All `20/20` unauthenticated HTTP checks passed (`307` redirects preserving exact `next` on all 13 routes, `401` on all 6 protected GST APIs, `405` on `POST /api/v1/gst/itc`). All `4` read-only GET APIs returned `200 ok: true` with `hasSecret: false`. `28` privacy-masked Edge PNG screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/SUB-050..SUB-062/`.

#### GST calculation verification (local pure math vectors)

All 7/7 vectors matched exact arithmetic expectations:
- **V1 Intra-state 18% excl ₹1000**: taxable `1000`, CGST `90`, SGST `90`, IGST `0`, total `1180`.
- **V2 Inter-state 18% excl ₹1000**: taxable `1000`, CGST `0`, SGST `0`, IGST `180`, total `1180`.
- **V3 Intra-state 18% incl ₹1180**: taxable `1000`, CGST `90`, SGST `90`, IGST `0`, total `1180`.
- **V4 Odd paise split ₹100.05 @18%**: taxable `100.05`, tax `18.01`, CGST `9.01`, SGST `9.00`, total `118.06`.
- **V5 Zero-rated 0% ₹500**: taxable `500`, tax `0`, total `500`.
- **V6 Net liability (`180 - 120`)**: `60`.
- **V7 Excess ITC (`100 - 150`)**: payable `0`, carry-forward `50`.

#### Defect register update

One new Low-severity UI defect (`B44`) plus repeat of `B02` (Medium). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B02 | Medium · SUB-050, SUB-062 | `GET /api/v1/gst/reports?fromDate=2099-01-01&toDate=2020-01-01` returns **`200 ok: true`** instead of `422` (no date-order validation). | Reject reversed date ranges (`fromDate > toDate`) with `422 VALIDATION_ERROR`. |
| B44 | Low · SUB-052, SUB-053, SUB-054, SUB-056, SUB-057, SUB-058, SUB-060, SUB-062 | Eight GST sub-pages display `"Business Dashboard — Live multi-branch sales, inventory, purchases, expenses, and customer overview."` as the page heading/subtitle even though the correct GST tab is active (`SUB-052/V1366.png`). | Pass explicit per-route `pageTitle` and `pageSubtitle` props into `ProtectedShell` for every route under `/dashboard/gst/*`. |

#### Database safety and cleanup

- **Schema (`dataconnect/schema/schema.gql`)**: `gst_registrations`, `branch_gst_mappings`, `hsn_sac_master`, `gst_rate_master`, `gst_itc_entries`, `gst_notes`, `gst_compliance_records`.
- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (strict GST/compliance safety — zero returns, IRNs, e-way bills, registrations or rates modified).
- **Cleanup status**: **Clean — 0 MOD-15 QA records created.** No external government APIs accessed. No source, schema or configuration edits made.

#### MOD-15 Completion Summary

All 13 sub-modules (`SUB-050`–`SUB-062`) have recorded results across all five testing categories (`65` cases: `42 PASS`, `10 FAIL`, `8 BLOCKED`, `5 N/A`), 28 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-15/`, 1 new Low defect (`B44`) plus `B02` repeat are documented, all 7 GST math vectors passed, zero external government APIs were called, and `0` MOD-15 QA records were created. **MOD-15 is complete for this safe QA phase. MOD-16 has not started.**


---

### Main Module 16 — Accounting & ERP (`/dashboard/accounting`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits).
- **Sub-modules discovered (navigation order, 5 tabs)**: `SUB-063` (`Financial Reports`), `SUB-064` (`Journal Entries`), `SUB-065` (`Chart of Accounts`), `SUB-066` (`Bank & Cash`), `SUB-067` (`Periods`).
- **Storage inspected (`src/lib/accounting/service.js`)**: No dedicated Accounting/Journal/Ledger tables in `dataconnect/schema/schema.gql`; uses `platform_configs` (`ACC_COA:<businessId>`, `ACC_PERIODS:<businessId>`, `ACC_BANK:<businessId>`) and `platform_audit_logs` (`targetType = "ACCOUNTING_JOURNAL"`).
- **Module totals**: **25** category-level cases — **`16 PASS`, `5 FAIL`, `3 BLOCKED`, `0 NOT TESTED`, `1 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-16)**: **699 cases** — **`477 PASS`, `95 FAIL`, `91 BLOCKED`, `10 NOT TESTED`, `26 N/A`**, **`49` distinct open defects (`B01`–`B49`)**.

#### Five-category results by sub-module

| Sub-module | Tab | TC01 UI/UX | TC02 Form Validation | TC03 Security | TC04 Negative | TC05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-063 | Financial Reports | FAIL `B45` (`AI Help` overlaps `Accounts Payable` & `Output GST Payable` values at `1366×768`) | N/A (read-only reports/exports) | PASS (`307`, `401`, `405` DELETE, no secrets) | FAIL `B46` (`?format=invalid_xyz` returns `200 text/csv`; no CSV formula guard) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/SUB-063/V1366.png) · [V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/SUB-063/V390.png) |
| SUB-064 | Journal Entries | PASS (form & table layout clean) | FAIL `B47` (silent negative clamp, unvalidated `accountCode`, dropped custom COA in TB) | FAIL `B48` (API lacks already-reversed / `REVERSAL`-of-reversal guard) | PASS (`400` bad JSON, `422` validation, `404` missing UUID) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/SUB-064/V1366.png) |
| SUB-065 | Chart of Accounts | PASS (13 default accounts + add form) | BLOCKED (no live `ADD_ACCOUNT` write) | PASS (`307`, `401`, no secrets) | PASS (`addAccountEmpty` → `422`) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/SUB-065/V1366.png) |
| SUB-066 | Bank & Cash | FAIL `B49` (two balance inputs show bare `0` with no labels/placeholders) | BLOCKED (no live `SAVE_BANK_CASH` write; `NaN` guard missing in code) | PASS (`307`, `401`, masked fields) | PASS (`saveBankEmptyName` → `422`) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/SUB-066/V1366.png) |
| SUB-067 | Periods | PASS (`FY-2026-27` `OPEN` displayed) | BLOCKED (no live `UPSERT_PERIOD` toggle) | PASS (`307`, `401`) | PASS (`upsertPeriodEmpty` → `422`) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/SUB-067/V1366.png) |

Each case ID is `MOD-16-<SUB-ID>-TC0<1..5>`. All `5/5` unauthenticated HTTP checks passed (`GET /dashboard/accounting` → `307` preserving `next=%2Fdashboard%2Faccounting`, `GET/POST /api/v1/accounting` → `401`, `DELETE /api/v1/accounting` → `405`, `GET /api/v1/accounting/export` → `401`). All `13/13` safe negative `POST /api/v1/accounting` calls rejected prior to DB writes (`400`/`422`/`404`, `hasSecret: false`). `25` privacy-masked Edge PNG screenshots (`5 tabs × 5 viewports: 1920, 1366, 768, 390, 360`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/SUB-063..SUB-067/`.

#### Accounting calculation & reconciliation verification

- **Live read-only reconciliation (`GET /api/v1/accounting`)**:
  - **P&L**: `grossSales = 1437`, `salesReturns = 0`, `netRevenue = 1437`, `costOfPurchases = 46255`, `grossProfit = -44818`, `operatingExpenses = 0`, `netProfit = -44818`.
  - **Balance Sheet**: `totalAssets = -30352` (`cashAndBank: -30352`, `receivables: 0`, `inputGstItc: 0`); `totalLiabilities = 14466` (`payables: 14466`, `outputGstPayable: 0`); `equity.currentPeriodEarnings = -44818`. Equation check: `14466 + (-44818) = -30352 === totalAssets` (exact match on current zero-opening-balance, zero-GST data).
  - **Cash Flow**: `1437 - 31789 - 0 = -30352 === netOperatingCashFlow` (exact match; `46255 - 31789 = 14466 === payables`).
  - **Trial Balance**: `9` rows, `totalDebit = 46255`, `totalCredit = 46255`, `variance = 0`.
- **Synthetic/local math findings (`src/lib/accounting/service.js`)**:
  - Opening cash/bank (`openingCash + openingBank`) has no offsetting Equity/Opening Balance credit — synthetic vector (`openingCash = 500`) produces `tbDebit = 1680`, `tbCredit = 1180`, **`variance = 500`**.
  - `round2("abc")` returns `NaN` (no `Number.isFinite` guard in `saveBankCashAccount`).
  - `xmlEsc` escapes `&`, `<`, `>`, `"` in Tally XML exports; `buildZohoBooksCsv` lacks formula-injection prefixing (`=SUM(A1:A10)` emitted verbatim inside quotes).

#### Defect register update

Five new defects logged (`B45`–`B49`). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B45 | Medium · SUB-063 | Floating `AI Help` button overlaps the `Accounts Payable (Suppliers)` and `Output GST Payable` numeric values in the `Balance Sheet Snapshot` card at `1366×768` (`SUB-063/V1366.png`). | Add bottom-right clearance/padding on `main` or make the `AI Help` widget collapsible/repositionable away from right-aligned monetary columns. |
| B46 | Medium · SUB-063 | `GET /api/v1/accounting/export?format=invalid_xyz` silently returns `200 text/csv` (`zoho_books_journals.csv`) instead of `422`. Also `buildZohoBooksCsv` does not neutralize CSV formula injection (`=`, `+`, `-`, `@`). | Reject unknown `format` values with `422 VALIDATION_ERROR` and prefix formula-leading CSV cells with `'`. |
| B47 | High · SUB-064 | `createJournalEntry` silently clamps negative debit/credit values to `0` (`Math.max(0, Number(...))`), does not validate `accountCode` against the Chart of Accounts, drops custom COA codes from the hardcoded 9-row `trialBalance`, and shows a misleading error on zero-total entries (`Total Debit (₹0.00) must equal Total Credit (₹0.00)`). | Reject negative line values and unknown `accountCode` values with `422`, derive `trialBalance` rows dynamically from posted accounts + opening-balance equity, and emit a dedicated message when `totalDebit <= 0`. |
| B48 | Medium · SUB-064 | `reverseJournalEntry` does not reject reversing an already-reversed journal or a `REVERSAL` entry on the server (restriction exists only in UI `j.source !== "REVERSAL"`). | Enforce idempotent reversal guards server-side in `reverseJournalEntry` returning `409`/`422`. |
| B49 | Low · SUB-066 | In `Bank & Cash`, the `Opening Balance` and `Statement Balance` inputs render as bare `0` and `0` with no visible labels or placeholders (`SUB-066/V1366.png`). Also `saveBankCashAccount` lacks `Number.isFinite` validation (`round2("abc") → NaN`). | Add explicit labels/placeholders to both balance inputs and validate numeric finiteness server-side. |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`DELETE` **BLOCKED** (strict accounting safety — zero journals created/posted/reversed, zero COA/bank/period configs modified).
- **Cleanup status**: **Clean — 0 MOD-16 QA records created.** Prior retained QA records remain unchanged (MOD-04 CRM customer `653fc0eb07f4466d8d8407cd5cbb9c47`; MOD-13 zero-UUID `WALLET_LEDGER` entry from `B40`). No source, schema or configuration edits made.

#### MOD-16 Completion Summary

All 5 sub-modules (`SUB-063`–`SUB-067`) have recorded results across all five testing categories (`25` cases: `16 PASS`, `5 FAIL`, `3 BLOCKED`, `0 NOT TESTED`, `1 N/A`), 25 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-16/`, 5 new defects (`B45`–`B49`) are documented, live P&L/Balance Sheet/Cash Flow/Trial Balance reconciled cleanly on current data while exposing the opening-balance variance risk, and `0` MOD-16 QA records were created. **MOD-16 is complete for this safe QA phase. MOD-17 has not started.**


---

### Main Module 17 — Reports & Analytics (`/dashboard/reports`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; active branch filter `MDU-MAIN`; no source/schema/config edits).
- **Sub-modules discovered (navigation order, 6 tabs)**: `SUB-068` (`Overview & Trends`), `SUB-069` (`Online Store`), `SUB-070` (`Sales Reports`), `SUB-071` (`Inventory Reports`), `SUB-072` (`Purchase Reports`), `SUB-073` (`Financial Summary`).
- **Module totals**: **30** category-level cases — **`13 PASS`, `13 FAIL`, `0 BLOCKED`, `0 NOT TESTED`, `4 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-17)**: **729 cases** — **`490 PASS`, `108 FAIL`, `91 BLOCKED`, `10 NOT TESTED`, `30 N/A`**, **`53` distinct open defects (`B01`–`B53`)**.

#### Five-category results by sub-module

| Sub-module | Tab | TC01 UI/UX | TC02 Form Validation | TC03 Security | TC04 Negative | TC05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-068 | Overview & Trends | PASS (KPI cards & charts render cleanly) | N/A (read-only view) | PASS (`307`, `401`, `405` POST, no secrets) | FAIL `B02`/`B52` (reversed dates/invalid params return `200`; no CSV formula guard) | FAIL `B51` (`1366`: `sw=1431`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-068/V1366.png) · [Tab](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-068/V1366_tab.png) |
| SUB-069 | Online Store | PASS (attribution note & table layout) | N/A (read-only view) | PASS (`307`, `401`, `405`, no secrets) | FAIL `B52` (invalid CSV section falls back to sales; no formula guard) | FAIL `B51` (`1366`: `sw=1675`, `768`: `sw=1008`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-069/V1366.png) · [Tab](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-069/V1366_tab.png) |
| SUB-070 | Sales Reports | PASS (sales trends & breakdown tables) | FAIL `B50` (product filter keeps unfiltered `orderCount: 6` & drops `taxAmount`/`discountAmount`) | PASS (`307`, `401`, `403` bad branch) | FAIL `B02`/`B52` (invalid filter/date/format returns `200`) | FAIL `B51` (`1366`: `sw=1492`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-070/V1366.png) · [Tab](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-070/V1366_tab.png) |
| SUB-071 | Inventory Reports | PASS (branch-wise stock & low-stock table) | N/A (read-only view) | PASS (`307`, `401`, `403` bad branch) | FAIL `B52` (no CSV formula guard; unknown section fallback) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-071/V1366.png) · [Tab](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-071/V1366_tab.png) |
| SUB-072 | Purchase Reports | PASS (supplier breakdown renders cleanly) | FAIL `B53` (`DRAFT` POs not excluded despite comment) | PASS (`307`, `401`, `403` bad branch) | FAIL `B02`/`B52` (reversed dates `200`; no CSV formula guard) | FAIL `B51` (`1366`: `sw=1675`, `768`: `sw=1008`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-072/V1366.png) · [Tab](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-072/V1366_tab.png) |
| SUB-073 | Financial Summary | PASS (Revenue/COGS/Gross Profit/Expenses cards) | N/A (read-only view) | PASS (`307`, `401`, no secrets) | FAIL `B02`/`B52` (invalid format/dates `200`; no CSV formula guard) | FAIL `B51` (`1366`: `sw=1675`, `768`: `sw=1008`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-073/V1366.png) · [Tab](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-073/V1366_tab.png) |

Each case ID is `MOD-17-<SUB-ID>-TC0<1..5>`. All `4/4` unauthenticated HTTP checks passed (`GET /dashboard/reports` → `307` preserving `next=%2Fdashboard%2Freports`, `GET /api/v1/reports` & `?format=csv` → `401`, `POST /api/v1/reports` → `405`). `36` privacy-masked Edge PNG screenshots (`30` viewport captures + `6` scrolled tab captures) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/SUB-068..SUB-073/`.

#### Data reconciliation & CSV export verification (READ-only, active branch `MDU-MAIN`)

- **Sales**: `dashboard.salesSummary.netSales = 1437` === `byDate` sum `1437` === `byBranch` sum `1437` (`6` orders matched).
- **Inventory**: `totalOnHand = 4199`, `totalReserved = 0`, `totalAvailable = 4199` (`49` SKUs, `5` low stock) — exact row-sum match.
- **Purchases**: `totalAmount = 17345`, `paidAmount = 11895`, `outstandingAmount = 5450` (`2` orders) — exact supplier-sum match. (Lower than MOD-16 business-wide `46255` because MOD-17 was scoped to the active branch `MDU-MAIN`.)
- **Financial Summary**: `netSalesRevenue = 1437`, `estimatedCogs = 977`, `grossProfit = 460`, `grossMarginPercent = 32.01%` (`460 / 1437 × 100 = 32.0111`).
- **CSV Exports (`?format=csv&section=...`)**: All 6 sections returned `200 text/csv; charset=utf-8` with matching headers and row counts (`sales`: 2, `online`: 0, `inventory`: 49, `purchases`: 2, `expenses`: 0, `financial`: 6). `section=invalid_xyz` silently returned `200` with the `sales` CSV header/rows (`vaniga-valagam-invalid_xyz-report.csv`).
- **Negative query checks**: `branchId=VV_QA_TEST_INVALID` properly returned `403 FORBIDDEN`. All other invalid params (`fromDate=2099-01-01&toDate=2020-01-01`, `fromDate=not-a-date`, `categoryId=VV_QA_TEST_INVALID`, `productId=VV_QA_TEST_INVALID`, `channel=VV_QA_TEST_INVALID`, `format=pdf_invalid`) returned `200 ok: true`.

#### Defect register update

Four new defects (`B50`–`B53`) plus repeat of `B02`. No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B02 | Medium · SUB-068, SUB-070, SUB-072, SUB-073 | Reversed dates (`fromDate=2099-01-01&toDate=2020-01-01`), malformed dates (`fromDate=not-a-date`), invalid `categoryId`/`productId`/`channel`, and unsupported `format=pdf_invalid` all return `200 ok: true` instead of `422`. | Validate query parameters strictly in `GET /api/v1/reports` and return `422 VALIDATION_ERROR`. |
| B50 | High · SUB-070 | Product/category filter keeps unfiltered `orderCount` (`6` orders while filtered `grossSales = 56`) and reads `si.taxAmount`/`si.discountAmount` which are omitted from `Q_ALL_REPORT_DATA`'s `saleItems` query (silently returning `0`). | Select `taxAmount`/`discountAmount` on `saleItems` (or prorate safely) and count distinct `saleOrderId` values from `filteredSaleItems` when a product/category filter is active. |
| B51 | Medium · SUB-068, SUB-069, SUB-070, SUB-072, SUB-073 | Horizontal overflow at desktop/tablet viewports (`1366×768`: `sw=1431–1675`; `768×1024`: `sw=1008`). Only `SUB-071` had `0` overflow across all 5 viewports. | Add `min-w-0` / `overflow-x-auto` constraints around report tab containers, charts, and wide filter/table grids. |
| B52 | Medium · SUB-068–SUB-073 | `escapeCsvCell` in `buildReportCsv` lacks CSV formula-injection neutralization (`=`, `+`, `-`, `@`), and unknown `section` values silently fall back to `sales` CSV under the caller's filename. | Prefix formula-leading CSV values with `'` and return `422` for unsupported `section` values. |
| B53 | Low · SUB-072 | `generateBusinessReports` comments that `CANCELLED & DRAFT` POs are excluded from purchase totals, but the filter checks only `po.status !== "CANCELLED"`, including `DRAFT` POs. | Exclude `DRAFT` status if intended by business rules, or update the comment/documentation to match actual behavior. |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS** (100% read-only reporting module; `POST` returns `405`).
- **Cleanup status**: **Clean — 0 MOD-17 QA records created.** No source, schema, config or real business data modified. Prior retained QA records remain unchanged.

#### MOD-17 Completion Summary

All 6 sub-modules (`SUB-068`–`SUB-073`) have recorded results across all five testing categories (`30` cases: `13 PASS`, `13 FAIL`, `0 BLOCKED`, `0 NOT TESTED`, `4 N/A`), 36 privacy-masked Edge screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-17/`, 4 new defects (`B50`–`B53`) plus `B02` repeat are documented, live source-data reconciliations and CSV export checks are recorded, and `0` MOD-17 QA records were created. **MOD-17 is complete for this safe QA phase. MOD-18 has not started.**


---

### Main Module 18 — AI Intelligence (`/dashboard/ai-insights`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits).
- **Sub-module**: `SUB-074` — **AI Inventory & Sales Intelligence** (`/dashboard/ai-insights`).
- **Feature inventory**: Status/freshness bar with `Refresh Data`, 4 KPI cards (`Sales (Last 30 Days)`, `30-Day Sales Forecast`, `Low-Stock / Stock-Out Risks`, `Reorder Suggestions`), `Ask Your Business Data` Q&A form with 6 sample prompt chips, `Smart Purchase Recommendations` table (suggestion-only, never auto-creates POs), `Best-Selling Products` list, and `Branch Sales Comparison` list.
- **AI provider status**: `configured: false`, `provider: "GEMINI"`, `model: "gemini-2.0-flash"`, `keySource: "PLATFORM_CONFIG"` — running transparently in **`Data Engine Mode (No LLM Key)`** (`DETERMINISTIC_DATA_ENGINE`).
- **Module totals**: **5** category-level cases — **`2 PASS`, `2 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-18)**: **734 cases** — **`492 PASS`, `110 FAIL`, `92 BLOCKED`, `10 NOT TESTED`, `30 N/A`**, **`55` distinct open defects (`B01`–`B55`)**.

#### Five-category results (`SUB-074`)

| Case ID | Testing category | Status | Observed result and evidence |
|---|---|---|---|
| MOD-18-SUB-074-TC01 | UI/UX & Design | PASS | Clean KPIs, honest `Data Engine Mode (No LLM Key)` badge, `LOW` confidence warning, manual-approval PO disclaimer, 6 sample question chips, zero console/page errors. Minor repeat of `B45`: floating `AI Help` button overlaps `EST. COST` header at initial scroll on `1366×768`. ([V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-18/SUB-074/V1366.png), [V1366_bottom](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-18/SUB-074/V1366_bottom.png)) |
| MOD-18-SUB-074-TC02 | Form Validation | FAIL `B54` | Empty, whitespace, `null`, and missing `question` payloads properly return `422` (`"Enter a question."`) and malformed JSON returns `400`. However, `answerBusinessQuestion` silently truncates oversized questions at `400` chars (`.slice(0, 400)`) instead of rejecting with `422`. |
| MOD-18-SUB-074-TC03 | Security | FAIL `B55` | Unauthenticated checks passed (`GET /dashboard/ai-insights` → `307` preserving `next`, `GET/POST /api/v1/ai/intelligence` → `401`, `DELETE` → `405`, `hasSecret: false`). However, `entitlement.allowed` (`checkAiEntitlement`) is returned in JSON but **never enforced** on `GET`/`POST`, and `rateLimitPerHour: 60` (`AI_GLOBAL_CONFIG`) is **not enforced** on `POST /api/v1/ai/intelligence`. |
| MOD-18-SUB-074-TC04 | Negative | BLOCKED | All `5/5` pre-write negative `POST` tests passed (`400`/`422`). Live LLM error/timeout/429 fault testing is **BLOCKED** because no LLM API key is configured (`configured: false`) and valid `POST` questions write `AI_USAGE_LOG` audit records via non-awaited `platformAuditLog_insert`. Code also notes OpenAI-compatible `fetch` in `src/lib/ai/config.js` lacks an `AbortSignal` timeout. |
| MOD-18-SUB-074-TC05 | Responsive Design | PASS | `0` horizontal overflow across all 5 viewports (`1920`, `1366`, `768`, `390`, `360`). ([V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-18/SUB-074/V390.png)) |

#### Functional & forecast math verification (READ-only)

- **Cross-module sales reconciliation**: `salesLast7d = 1437`, `salesLast30d = 1437`, `totalOrders = 6` — exact match with MOD-17 (`1437`, `6` orders).
- **Forecast formula verification (`mathMatch: true`)**: `blendedDailyRunRate = 142.33` (`avgDaily7 × 0.6 + avgDaily30 × 0.4`), `forecast7d = 996.31`, `forecast30d = 4269.90`, `confidence = LOW` (`activeHistoricalDays = 2`).
- **Low-stock metric note**: MOD-18 reports `lowStockCount = 1` (product-aggregated `available <= reorderLevel`) vs MOD-17 `lowStockCount = 5` (per-inventory-row `reorderLevel > 0 && available <= reorderLevel`).
- **Caching**: Verified `cached: true` (60s in-memory TTL via `globalThis.__vvAiCache`).

#### Defect register update

Two new defects (`B54`–`B55`) plus minor `B45` overlap repeat. No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-module | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B54 | Low · SUB-074 | `answerBusinessQuestion` (`src/lib/ai/intelligence.js`) silently truncates `question` to `400` characters instead of rejecting oversized inputs with `422 VALIDATION_ERROR`. | Reject `question.length > 400` with `422` and a clear character-limit message. |
| B55 | High · SUB-074 | `GET` and `POST /api/v1/ai/intelligence` never enforce `entitlement.allowed` (computed via `checkAiEntitlement` and returned in JSON only) and never enforce `rateLimitPerHour` (`60`/hr in `src/lib/ai/config.js`). Also OpenAI-compatible `fetch` lacks an `AbortSignal` timeout. | Return `403` when `entitlement.allowed === false`, enforce per-business hourly rate limiting on `POST` returning `429`, and add an `AbortSignal.timeout(...)` on external provider `fetch` calls. |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS**; valid `POST` AI Q&A **BLOCKED** (writes `AI_USAGE_LOG` into `platform_audit_logs`; kept strictly clean with zero writes).
- **Cleanup status**: **Clean — 0 MOD-18 QA records created.** No LLM provider calls, config changes, source edits, or schema edits made. Prior retained QA records remain unchanged.

#### MOD-18 Completion Summary

`SUB-074` has recorded results across all five testing categories (`5` cases: `2 PASS`, `2 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`), `6` privacy-masked Edge PNG screenshots (`V1920`, `V1366`, `V1366_bottom`, `V768`, `V390`, `V360`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-18/SUB-074/`, `2` new defects (`B54`–`B55`) plus `B45` repeat note are documented, forecast math reconciled cleanly (`mathMatch: true`), AI provider status verified transparently as `Data Engine Mode (No LLM Key)`, and `0` MOD-18 QA records were created. **MOD-18 is complete for this safe QA phase. MOD-19 has not started.**


---

### Main Module 19 — AI Content Studio (`/dashboard/ai-content`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits).
- **Sub-module**: `SUB-075` — **AI Content Studio** (`/dashboard/ai-content`).
- **Feature inventory**: Mode/status bar (`Refresh`), content generation form with **4 content types** (`PRODUCT`, `STOREFRONT_BANNER`, `CATEGORY_DESCRIPTION`, `PROMO_COPY`), **10 languages** (`en, ta, hi, ml, te, kn, mr, bn, gu, ar`), product selector (`50` active products), custom prompt input (non-PRODUCT types), `Generate Draft`, `Bulk Generate (Top 5)`, and draft list (`9` existing drafts) with `Approve`/`Reject` actions for `DRAFT` items. **Not implemented**: draft editing UI (`EDIT_DRAFT` API exists without UI), copy/download/export controls, character/word counters, external social media publishing.
- **AI provider status**: `configured: false`, `provider: "GEMINI"`, `model: "gemini-2.0-flash"`, `keySource: "PLATFORM_CONFIG"` — running honestly in **`Structured Template Mode (No LLM Key)`** (`DATA_TEMPLATE_DRAFT`).
- **Module totals**: **5** category-level cases — **`2 PASS`, `2 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-19)**: **739 cases** — **`494 PASS`, `112 FAIL`, `93 BLOCKED`, `10 NOT TESTED`, `30 N/A`**, **`57` distinct open defects (`B01`–`B57`)**.

#### Five-category results (`SUB-075`)

| Case ID | Testing category | Status | Observed result and evidence |
|---|---|---|---|
| MOD-19-SUB-075-TC01 | UI/UX & Design | PASS | Clean form, 4 content types, 10 languages, honest `Structured Template Mode (No LLM Key)` badge, `9` existing drafts rendered cleanly, zero console errors. Minor notes: page subtitle mentions 6 languages while dropdown has 10; `useCallback([form.productId])` in `AiContentClient.jsx` triggers a duplicate `GET` when auto-selecting `products[0].id`. ([V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-19/SUB-075/V1366.png)) |
| MOD-19-SUB-075-TC02 | Form Validation | FAIL `B56` | `generateContentDraft` silently falls back invalid `targetLanguage` → `"en"` and invalid `contentType` → `"PRODUCT"`, silently truncates `customPrompt` to `300` chars, `BULK_GENERATE` with empty `productIds` returns `201 { generatedCount: 0 }`, and `EDIT_DRAFT` spreads arbitrary caller keys into `metadataJson` without allowlisting or length limits. |
| MOD-19-SUB-075-TC03 | Security | FAIL `B57` | Unauth checks passed (`GET /dashboard/ai-content` → `307` preserving `next`, `GET/POST /api/v1/ai/content` → `401`, `DELETE` → `405`, `hasSecret: false`). However, `GET /api/v1/ai/content` lacks any permission check (unlike `POST`), `entitlement.allowed` is never enforced on `GET`/`POST`, no rate limit protects `GENERATE`/`BULK_GENERATE`, and `updateContentDraft` allows mutating already-`APPROVED`/`REJECTED` drafts via API. |
| MOD-19-SUB-075-TC04 | Negative | BLOCKED | All `6/6` pre-write negative `POST` tests passed (`badJson` `400`, `unsupportedAction`/`approveBadUuid`/`rejectBadUuid` `422`, `approveZeroUuid`/`editZeroUuid` `404`). Live LLM error/timeout/429 testing and live `GENERATE`/`BULK_GENERATE`/`APPROVE`/`REJECT` tests are **BLOCKED** (`configured: false` no LLM key; avoids inserting `AI_CONTENT_DRAFT` rows or modifying existing drafts). |
| MOD-19-SUB-075-TC05 | Responsive Design | PASS | `0` horizontal overflow across all 5 viewports (`1920`, `1366`, `768`, `390`, `360`). Minor 3-line badge wrap on `Structured Template Mode (No LLM Key)` at `390×844`. ([V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-19/SUB-075/V390.png)) |

#### Defect register update

Two new defects (`B56`–`B57`). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-module | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B56 | Medium · SUB-075 | `generateContentDraft` (`src/lib/ai/contentGenerator.js`) silently defaults invalid `targetLanguage`/`contentType`, truncates `customPrompt` to `300` chars, `BULK_GENERATE` returns `201` with `generatedCount: 0` for empty `productIds`, and `updateContentDraft` merges arbitrary `content` keys via object spread (`{ ...meta.content, ...content }`). | Validate enums, prompt length, and non-empty `productIds` with `422`; allowlist and length-bound `EDIT_DRAFT` content fields. |
| B57 | High · SUB-075 | `GET /api/v1/ai/content` performs no RBAC permission check, neither `GET` nor `POST` enforces `entitlement.allowed` (`checkAiContentEntitlement`), `GENERATE`/`BULK_GENERATE` have no rate limit, and `updateContentDraft` allows reverting `APPROVED`/`REJECTED` drafts via API (UI-only guard). | Require `inventory:write` or `store:settings:manage` (or read perm) on `GET`, return `403` when `entitlement.allowed === false`, rate-limit generation requests (`429`), and reject invalid status transitions server-side. |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS** (`9` existing drafts read-only); `GENERATE`/`BULK_GENERATE`/`APPROVE`/`REJECT`/`EDIT_DRAFT` **BLOCKED** (writes to `platform_audit_logs`; kept strictly clean).
- **Cleanup status**: **Clean — 0 MOD-19 QA records created.** No LLM provider calls, source edits, schema edits, or config edits made. Prior retained QA records remain unchanged.

#### MOD-19 Completion Summary

`SUB-075` has recorded results across all five testing categories (`5` cases: `2 PASS`, `2 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`), `5` privacy-masked Edge PNG screenshots (`V1920`, `V1366`, `V768`, `V390`, `V360`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-19/SUB-075/`, `2` new defects (`B56`–`B57`) are documented, AI provider status verified transparently as `Structured Template Mode (No LLM Key)`, and `0` MOD-19 QA records were created. **MOD-19 is complete for this safe QA phase. MOD-20 has not started.**


---

### Main Module 20 — Business Management (`/dashboard/business`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits).
- **Sub-module**: `SUB-076` — **Business Management** (`/dashboard/business`).
- **Feature inventory**: Top summary cards (`Business Status: Active`, `Business ID & Slug`, `Registered On`, `Subscription Plan: Gold Plan (ACTIVE)`), **`Business Profile`** form (`name`, `businessType`, `email`, `phone` E.164, `logoUrl`, `description`, `addressLine1`, `city`, `state`, `postalCode`), **`Regional, Tax & Operating Settings`** (`country`, `timezone`, `currency`, `gstRegistrationType`, `taxIdentifier` GSTIN, `taxRate`, `operatingHours`, `Save Business Settings`), **`GST Registrations (Multi-State / Multi-GSTIN)`** table with `+ Add GST Registration`, `Edit`, `Delete` (`1` existing registration), and embedded `StorePaymentsTab` (`Create Your Online Store First`).
- **Module totals**: **5** category-level cases — **`3 PASS`, `1 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-20)**: **744 cases** — **`497 PASS`, `113 FAIL`, `94 BLOCKED`, `10 NOT TESTED`, `30 N/A`**, **`58` distinct open defects (`B01`–`B58`)**.

#### Five-category results (`SUB-076`)

| Case ID | Testing category | Status | Observed result and evidence |
|---|---|---|---|
| MOD-20-SUB-076-TC01 | UI/UX & Design | PASS | All 4 sections loaded cleanly (`Business Profile`, `Regional, Tax & Operating Settings`, `GST Registrations`, `StorePaymentsTab` empty state). Minor notes: `Subscription Plan` card displays `Max branches · Users` without numeric values; 3 `Uncaught (in promise)` console entries occurred on reload without blocking form rendering. ([V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-20/SUB-076/V1366.png)) |
| MOD-20-SUB-076-TC02 | Form Validation | FAIL `B58` | `9/9` negative `PATCH /api/v1/businesses/current` checks passed (`badJson` `400`; `massAssign`, `emptyName`, `badEmail`, `badPhone`, `badGstin`, `badLogoJs`, `badTaxRate`, `unregWithGstin` all `422`). However, `validateBusinessUpdatePayload` does not validate `postalCode` format or check `timezone` against valid IANA zones; `gst-registrations` returns `400` instead of `422` on validation failures. |
| MOD-20-SUB-076-TC03 | Security | PASS | `6/6` unauth HTTP checks passed (`GET /dashboard/business` → `307` preserving `next`, `GET/PATCH /api/v1/businesses/current` → `401`, `DELETE` → `405`, `GET/POST /api/v1/businesses/gst-registrations` → `401`). Explicit allowlist rejects mass assignment (`role: "SUPER_ADMIN"` → `422`), `javascript:` `logoUrl` rejected (`422`), `hasSecret: false`. |
| MOD-20-SUB-076-TC04 | Negative | BLOCKED | All `11/11` pre-write negative `PATCH`/`POST` tests rejected cleanly (`400`/`422`). Live persistence/save and GST registration CRUD tests are **BLOCKED** to protect the real business profile, GST registration (`1` active), and notification stream. |
| MOD-20-SUB-076-TC05 | Responsive Design | PASS | `0` horizontal overflow across all 5 viewports (`1920`, `1366`, `768`, `390`, `360`). ([V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-20/SUB-076/V390.png)) |

#### Cross-module consistency (READ-only)

- `GET /api/v1/businesses/current` (`200 ok: true`, `canEdit: true`): `businessType = "Grocery & Supermarket"`, `city = "Madurai"`, `state = "Tamil Nadu"`, `country = "IN"`, `timezone = "Asia/Kolkata"`, `currency = "INR"`, `gstRegistrationType = "REGULAR"`, `planCode = "GOLD"`, `gstRegistrationsCount = 1` (matches `GET /api/v1/businesses/gst-registrations` count `1`).
- Consistent with MOD-15 (`GOLD` plan, `1` GST registration), MOD-16–MOD-19 (`GOLD` plan, Madurai main branch context).

#### Defect register update

One new Low defect (`B58`). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-module | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B58 | Low · SUB-076 | `validateBusinessUpdatePayload` (`src/lib/business/service.js`) does not validate `postalCode` format or check `timezone` against valid IANA identifiers (`<= 60` chars only). Minor inconsistency: `POST /api/v1/businesses/gst-registrations` returns `400` on validation errors vs `422` on `PATCH /api/v1/businesses/current`. | Validate PIN/postal code format (e.g. 6-digit Indian PIN when `country === "IN"`), validate `timezone` via `Intl.supportedValuesOf("timeZone")`, and standardize validation status code (`422`). |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS**; `PATCH`/`POST`/`DELETE` persistence **BLOCKED** (protects real business profile and GST registration).
- **Cleanup status**: **Clean — 0 MOD-20 QA records created.** No source, schema, config, or real business/GST records modified. Prior retained QA records remain unchanged.

#### MOD-20 Completion Summary

`SUB-076` has recorded results across all five testing categories (`5` cases: `3 PASS`, `1 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`), `5` privacy-masked Edge PNG screenshots (`V1920`, `V1366`, `V768`, `V390`, `V360`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-20/SUB-076/`, `1` new Low defect (`B58`) is documented, `6/6` unauth and `11/11` negative validation checks passed, and `0` MOD-20 QA records were created. **MOD-20 is complete for this safe QA phase. MOD-21 has not started.**


---

### Main Module 21 — Branch Management (`/dashboard/branch`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits).
- **Sub-modules discovered**:
  - `SUB-077` — **Branch Management & Directory** (`/dashboard/branch`)
  - `SUB-078` — **Branch Details, Configuration & Operations** (`/dashboard/branch/[branchId]`)
- **Feature inventory**: `4` active branches (`DGL-02`, `MDU-MAIN`, `THN-03`, `VDP-04`), `+ Add Branch`, search input, `All`/`Active`/`Inactive` filter pills, grid/list toggle, `View Details`/`Edit`/`Deactivate` buttons, branch detail editor (`Branch Profile & Operating Details`, `Lookup from Address`, `Reset`, `Save Changes`), subscription plan gate (`maxBranches: null` = unlimited on `GOLD`), GST registration validation, last-active-branch deactivation protection.
- **Module totals**: **10** category-level cases — **`6 PASS`, `2 FAIL`, `2 BLOCKED`, `0 NOT TESTED`, `0 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-21)**: **754 cases** — **`503 PASS`, `115 FAIL`, `96 BLOCKED`, `10 NOT TESTED`, `30 N/A`**, **`58` distinct open defects (`B01`–`B58`)**.

#### Five-category results by sub-module

| Sub-module | Route | TC01 UI/UX | TC02 Form Validation | TC03 Security | TC04 Negative | TC05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-077 | `/dashboard/branch` | PASS (`Total: 4`, `Active: 4`, filters & cards clean) | FAIL `B58` (repeat: loose `postalCode` & `timezone` checks) | PASS (`307`, `401`, `405` DELETE, `postMassAssign` `422`, `hasSecret: false`) | BLOCKED (no live create/deactivate writes; `4/4` pre-write checks passed) | PASS (5 VPs, 0 overflow) | [V1366_loaded](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-21/SUB-077/V1366_loaded.png) · [V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-21/SUB-077/V390.png) |
| SUB-078 | `/dashboard/branch/[branchId]` | PASS (detail form, geocode lookup, reset/save) | FAIL `B58` (repeat: shared validator) | PASS (`307`, `401`, `405` DELETE/`/geocode`, `422` bad UUID, `404` zero UUID) | BLOCKED (no live update/deactivate writes; `5/5` pre-write checks passed) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-21/SUB-078/V1366.png) · [V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-21/SUB-078/V390.png) |

Each case ID is `MOD-21-<SUB-ID>-TC0<1..5>`. All `8/8` unauthenticated HTTP checks passed (`307` on both page routes preserving `next`, `401` on `GET/POST /api/v1/branches` and `GET/PATCH /api/v1/branches/[id]`, `405` on `DELETE /api/v1/branches/[id]` and `GET /api/v1/branches/geocode`). All `9/9` authenticated pre-write negative checks passed (`400`/`422`/`404`, `hasSecret: false`). `11` privacy-masked Edge PNG screenshots (`5` VPs each for `SUB-077` & `SUB-078` + `V1366_loaded.png`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-21/`.

#### Cross-module relationship verification (READ-only)

- `branchCount = 4` matches MOD-16 (`4` branches in accounting source data); `gstRegistrationsCount = 1` matches MOD-15 and MOD-20 (`1` GST registration); `subscription.planCode = "GOLD"`, `maxBranches = null` explains blank `Max branches · Users` text in MOD-20's plan card.

#### Defect register update

No new defects. Repeated existing Low defect **`B58`** (`validateNormalizedBranchFields` in `src/lib/branch/service.js` accepts any `3–20`-char `postalCode` and any `2–60`-char `timezone`). No fixes applied.

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS** (`4` branches + detail); `CREATE`/`UPDATE`/`DEACTIVATE` **BLOCKED** (protects real operational branches).
- **Cleanup status**: **Clean — 0 MOD-21 QA records created.** No source, schema, config, or real branch records modified. Prior retained QA records remain unchanged.

#### MOD-21 Completion Summary

Both `SUB-077` and `SUB-078` have recorded results across all five testing categories (`10` cases: `6 PASS`, `2 FAIL`, `2 BLOCKED`, `0 NOT TESTED`, `0 N/A`), `11` privacy-masked Edge PNG screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-21/`, `8/8` unauth and `9/9` negative validation checks passed, `B58` (Low) was reproduced on shared validation, and `0` MOD-21 QA records were created. **MOD-21 is complete for this safe QA phase. MOD-22 has not started.**


---

### Main Module 22 — Employee Management (`/dashboard/employees`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits).
- **Sub-module**: `SUB-079` — **Employee Management** (`/dashboard/employees`).
- **Feature inventory**: Summary badges (`Showing: 6`, `Active: 5`, `Inactive: 1`), `+ Add Employee`, search input, `All Roles` dropdown (`6` assignable roles: `BUSINESS_OWNER`, `BUSINESS_ADMIN`, `BRANCH_MANAGER`, `CASHIER`, `SALES_STAFF`, `EMPLOYEE`), `All branches` filter, `All`/`Active`/`Inactive` status toggles, employee directory table (`EMPLOYEE`, `ROLE`, `ASSIGNED BRANCH`, `STATUS`, `ACTIONS` with `Manage`, `Activate`/`Deactivate`).
- **Module totals**: **5** category-level cases — **`4 PASS`, `0 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-22)**: **759 cases** — **`507 PASS`, `115 FAIL`, `97 BLOCKED`, `10 NOT TESTED`, `30 N/A`**, **`58` distinct open defects (`B01`–`B58`)**.

#### Five-category results (`SUB-079`)

| Case ID | Testing category | Status | Observed result and evidence |
|---|---|---|---|
| MOD-22-SUB-079-TC01 | UI/UX & Design | PASS | Clean directory showing `6` employees (`5` active, `1` inactive; `1` per role), search/role/branch/status filters, `+ Add Employee`, `Manage`, `Activate`/`Deactivate`, zero console/page errors. ([V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-22/SUB-079/V1366.png)) |
| MOD-22-SUB-079-TC02 | Form Validation | PASS | `postBadJson`/`patchBadJson` returned `400`; `postEmpty`, `postPrivilegeEsc` (`SUPER_ADMIN`), `getBadUuid`, and `patchBadUuid` returned `422`. |
| MOD-22-SUB-079-TC03 | Security | PASS | `5/5` unauth HTTP checks passed (`GET /dashboard/employees` → `307` preserving `next`, `GET/POST /api/v1/employees` & `PATCH /api/v1/employees/[zero]` → `401`, `DELETE` → `405`). `SUPER_ADMIN` escalation rejected (`422`), `badBranchScope` rejected (`403`), self-deactivation & owner-modification guards verified in code, `hasSecret: false`. |
| MOD-22-SUB-079-TC04 | Negative | BLOCKED | All `9/9` pre-write negative API checks passed (`400`/`422`/`404`/`403`). Live employee create/update/deactivate persistence tests are **BLOCKED** to protect real staff accounts and Firebase Auth identities. |
| MOD-22-SUB-079-TC05 | Responsive Design | PASS | `0` horizontal overflow across all 5 viewports (`1920`, `1366`, `768`, `390`, `360`); table scrolls cleanly within container on mobile. ([V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-22/SUB-079/V390.png)) |

#### Cross-module relationship verification (READ-only)

- `branchCount = 1` reflects the active `MDU-MAIN` branch scope (`GOLD` plan, `maxUsers = null` unlimited). Role assignments (`6` distinct roles across `6` members) and `canView`/`canManage`/`isBusinessWide` flags align with MOD-20 and MOD-21.

#### Defect register update

No new defects. Zero existing defects reproduced in MOD-22.

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS** (`6` employees, PII masked); `CREATE`/`UPDATE`/`DEACTIVATE` **BLOCKED** (protects real staff accounts).
- **Cleanup status**: **Clean — 0 MOD-22 QA records created.** No source, schema, config, employee, or auth records modified. Prior retained QA records remain unchanged.

#### MOD-22 Completion Summary

`SUB-079` has recorded results across all five testing categories (`5` cases: `4 PASS`, `0 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`), `5` heavily privacy-masked Edge PNG screenshots (`V1920`, `V1366`, `V768`, `V390`, `V360`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-22/SUB-079/`, `5/5` unauth and `9/9` negative checks passed with `0` new defects, and `0` MOD-22 QA records were created. **MOD-22 is complete for this safe QA phase. MOD-23 has not started.**


---

### Main Module 23 — HR, Attendance & Payroll (`/dashboard/hr`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits).
- **Sub-modules discovered (navigation order, 5 tabs)**: `SUB-080` (`Attendance & Shifts`), `SUB-081` (`Leaves`), `SUB-082` (`Payroll & Payslips`), `SUB-083` (`POS Cash Drawer`), `SUB-084` (`Performance`).
- **Feature inventory**: `4` KPI cards (`Total Employees: 6`, `Attendance Logs: 0`, `Pending Leaves: 0`, `Open Cash Drawers: 0`), `Check In Now`/`Check Out Now`, shift creation form (`1` default shift), leave request form (`CASUAL`/`SICK`/`EARNED`/`UNPAID`), salary structure & monthly payroll generator + PDF payslip route (`/api/v1/hr/payslip/[payrollId]`), POS cash drawer open/close/approve workflow, and employee sales performance table (`6` employees, `4` branches).
- **Module totals**: **25** category-level cases — **`11 PASS`, `10 FAIL`, `3 BLOCKED`, `0 NOT TESTED`, `1 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-23)**: **784 cases** — **`518 PASS`, `125 FAIL`, `100 BLOCKED`, `10 NOT TESTED`, `31 N/A`**, **`63` distinct open defects (`B01`–`B63`)**.

#### Five-category results by sub-module

| Sub-module | Tab | TC01 UI/UX | TC02 Form Validation | TC03 Security | TC04 Negative | TC05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-080 | Attendance & Shifts | PASS (check-in/out, shift form, table) | FAIL `B63` (`startTime`/`endTime`/`graceMinutes` `NaN`) | FAIL `B61` (unenforced entitlement) | BLOCKED (no live attendance/shift writes) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-23/SUB-080/V1366.png) |
| SUB-081 | Leaves | PASS (leave form & status table) | FAIL `B62` (no `endDate >= startDate` check; silent `"REJECTED"` coercion) | FAIL `B61` (unenforced entitlement) | BLOCKED (no live leave writes) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-23/SUB-081/V1366.png) |
| SUB-082 | Payroll & Payslips | PASS (salary & payroll forms; masked) | FAIL `B60`/`B63` (no duplicate/negative OT/`NaN` guards) | FAIL `B60`/`B61` (no `businessMembership` check on `userId`; unenforced entitlement) | BLOCKED (no live payroll runs; payslip UUID checks passed) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-23/SUB-082/V1366.png) |
| SUB-083 | POS Cash Drawer | PASS (open/close/approve UI) | FAIL `B59` (`approveDrawerBadUuid` returns `200`) | FAIL `B59`/`B61` (cross-tenant IDOR in `approveCashDrawer`) | FAIL `B59` (`APPROVE_DRAWER` ignores `!res.ok`) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-23/SUB-083/V1366.png) |
| SUB-084 | Performance | PASS (`6` employees, sales revenue table) | N/A (read-only view) | FAIL `B61` (unenforced entitlement) | PASS (read-only `200`, `hasSecret: false`) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-23/SUB-084/V1366.png) |

Each case ID is `MOD-23-<SUB-ID>-TC0<1..5>`. All `5/5` unauthenticated HTTP checks passed (`GET /dashboard/hr` → `307` preserving `next`, `GET/POST /api/v1/hr` & `GET /api/v1/hr/payslip/[zero]` → `401`, `DELETE /api/v1/hr` → `405`). Positive security note: `getHrDashboardOverview` masks `salary` (`null`) and filters `payrolls` to own `userId` for non-Owner/Admin roles, and `GET /api/v1/hr/payslip/[payrollId]` enforces `targetType`, `targetId === businessId`, and `canViewSalaries || payroll.userId === session.user.id`. `25` heavily privacy-masked Edge PNG screenshots (`5 tabs × 5 viewports`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-23/SUB-080..SUB-084/`.

#### Cross-module consistency (READ-only)

- `employees = 6` matches MOD-22 (`6` members); `branches = 4` matches MOD-21 (`4` active branches); `entitlement.planCode = "GOLD"`, `featureKey = "HR_PAYROLL_SUITE"`.

#### Defect register update

Five new defects (`B59`–`B63`). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B59 | Critical · SUB-083 | `approveCashDrawer` (`src/lib/hr/service.js`) calls `platformAuditLog_update(id: $drawerId, data: { result: "APPROVED" })` with **no `targetType === "HR_CASH_DRAWER"` or `targetId === businessId` check** (cross-tenant IDOR). Also `POST /api/v1/hr` `APPROVE_DRAWER` skips `if (!res.ok)`, returning `HTTP 200 success: true` on invalid `drawerId` (proven live). | Fetch the audit record first, verify `targetType === "HR_CASH_DRAWER"` and `targetId === businessId` (returning `404`), and check `if (!res.ok)` in `route.js`. |
| B60 | High · SUB-082 | `saveSalaryStructure` and `generatePayroll` do not verify that `userId` has a `businessMembership` in the caller's `businessId` (cross-tenant employee IDOR). `generatePayroll` also lacks duplicate-run checks per `(userId, monthKey)` and negative `overtimeHours` validation. | Verify `businessMembership` ownership for `userId`, reject negative `overtimeHours`, and enforce duplicate-period checks (`409`). |
| B61 | High · SUB-080–SUB-084 | `entitlement.allowed` (`checkHrEntitlement`) is returned in JSON but never enforced on `GET`/`POST /api/v1/hr`. | Return `403` when `entitlement.allowed === false`. |
| B62 | Medium · SUB-081 | `applyLeave` omits `endDate >= startDate` and date-format validation; `decideLeave` allows re-deciding already-`APPROVED`/`REJECTED` requests and silently coerces any non-`"APPROVED"` decision string into `"REJECTED"`. | Validate date format and ordering (`422`), reject invalid decision strings, and block transitions out of terminal states. |
| B63 | Low · SUB-080, SUB-082 | `saveShift` omits `startTime`/`endTime` format checks and `Number.isFinite` guard on `graceMinutes` (`NaN`); `saveSalaryStructure` lacks `Number.isFinite` validation (`round2("abc") → NaN`). | Validate `HH:MM` format and finite numeric bounds server-side (`422`). |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS**; `CREATE`/`UPDATE`/`PAYROLL`/`DRAWER` writes **BLOCKED** (protects real staff attendance, leaves, payroll, and cash drawers; `approveDrawerZeroUuid` intentionally skipped to avoid calling `platformAuditLog_update`).
- **Cleanup status**: **Clean — 0 MOD-23 QA records created.** No source, schema, config, payroll, or notification changes made.

#### MOD-23 Completion Summary

All 5 sub-modules (`SUB-080`–`SUB-084`) have recorded results across all five testing categories (`25` cases: `11 PASS`, `10 FAIL`, `3 BLOCKED`, `0 NOT TESTED`, `1 N/A`), `25` heavily privacy-masked Edge PNG screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-23/`, `5` new defects (`B59`–`B63`, including Critical IDOR `B59`) are documented, and `0` MOD-23 QA records were created. **MOD-23 is complete for this safe QA phase. MOD-24 has not started.**


---

### Main Module 24 — Notifications & Messaging (`/dashboard/notifications`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits; zero messages sent).
- **Sub-modules discovered**:
  - `SUB-085` — **Notification Center** (`LIST` tab, `/dashboard/notifications` + `/dashboard/notifications/[notificationId]`)
  - `SUB-086` — **Preferences** (`PREFS` tab, `5` in-app categories: `LOW_STOCK`, `PURCHASE`, `SALE`, `EMPLOYEE`, `BUSINESS`)
  - `SUB-087` — **Storefront Notifications** (`STORE_NOTIFICATIONS` tab)
  - `SUB-088` — **WhatsApp & SMS Engine — Config, Events & Templates** (`Overview & Analytics`, `Events & Channels`, `Provider Config`, `Templates`)
  - `SUB-089` — **WhatsApp & SMS Engine — Delivery History & Quick Dispatch** (`Delivery History`, `Quick Dispatch`, `/logs`, `/dispatch`, `/retry`)
- **Provider status**: WhatsApp Cloud API **shows `Provider Configuration Required` banner in UI** (API reports `hasAccessToken` / `waConfigured: true`, SMS `smsConfigured: false`; `templates: 0`, `logs: 37`, `notifications: 80` / `77` unread). All `5/5` GET endpoints returned `hasSecret: false`.
- **Module totals**: **25** category-level cases — **`10 PASS`, `8 FAIL`, `5 BLOCKED`, `0 NOT TESTED`, `2 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-24)**: **809 cases** — **`528 PASS`, `133 FAIL`, `105 BLOCKED`, `10 NOT TESTED`, `33 N/A`**, **`66` distinct open defects (`B01`–`B66`)**.

#### Five-category results by sub-module

| Sub-module | Area | TC01 UI/UX | TC02 Form Validation | TC03 Security | TC04 Negative | TC05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-085 | Notification Center | PASS (`80` / `77` unread, filters & cards clean) | PASS (`notifBadBulkAction` `422`, `notifBadUuid` `422`) | PASS (`307`, `401`, `hasSecret: false`) | BLOCKED (no live mark-read writes) | FAIL `B64` (tab overflows container at `390`/`360`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/SUB-085/V1366.png) · [V390](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/SUB-085/V390.png) |
| SUB-086 | Preferences | PASS (`5` in-app toggle rows, `Save Preferences`) | N/A (boolean toggles) | PASS (`307`, `401`, `hasSecret: false`) | BLOCKED (no live preference saves) | FAIL `B64` (`sw=489`/`488`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/SUB-086/V1366.png) |
| SUB-087 | Storefront Notifications | FAIL `B66` (renders empty blank white box) | N/A | PASS (`307`, `401`) | BLOCKED (no online store configured) | FAIL `B64` (`sw=489`/`488`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/SUB-087/V1366.png) |
| SUB-088 | WhatsApp & SMS — Config/Events/Templates | PASS (honest `CONFIG_REQUIRED` banner, masked fields) | PASS (`msgPatchBadJson` `400`) | FAIL `B65` (`GET /messaging` lacks RBAC role check) | BLOCKED (no live config/template writes) | FAIL `B64` (`sw=489`/`488`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/SUB-088/V1366.png) |
| SUB-089 | WhatsApp & SMS — Logs/Dispatch | PASS (filters, `Process Retry Queue`, table) | PASS (`dispatchBadJson` `400`, `retryBadUuid` `422`, `retryZeroUuid` `404`) | FAIL `B65` (same endpoint lacks role restriction) | BLOCKED (no live dispatch/retry writes; zero messages sent) | FAIL `B64` (`sw=489`/`488`) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/SUB-089/V1366.png) |

Each case ID is `MOD-24-<SUB-ID>-TC0<1..5>`. All `10/10` unauthenticated HTTP checks passed (`307` on both page routes, `401` on `7` API routes, `405` on `GET /api/v1/notifications/messaging/consent`). All `6/6` authenticated pre-write negative API checks passed (`400`/`422`/`404`). `25` Edge PNG screenshots (`5 sub-modules × 5 viewports`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/`.

#### Defect register update

Three new defects (`B64`–`B66`). No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-modules | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B64 | Medium · SUB-085–SUB-089 | Top tab bar in `src/components/notifications/NotificationsClient.jsx` lacks `flex-wrap`/`overflow-x-auto`, pushing the `WhatsApp & SMS Engine` button outside the rounded container on mobile (`390×844`: `sw=489`, `360×800`: `sw=488`; see `SUB-085/V390.png`). | Add `flex-wrap` or `overflow-x-auto max-w-full` to the tab bar container. |
| B65 | Medium · SUB-088, SUB-089 | `GET /api/v1/notifications/messaging` (`src/app/api/v1/notifications/messaging/route.js`) has no role restriction beyond authenticated + active business (unlike `PATCH`, which restricts to `BUSINESS_OWNER`/`BUSINESS_ADMIN`). | Restrict `GET /api/v1/notifications/messaging` to authorized roles (Owner/Admin/Manager as intended). |
| B66 | Low · SUB-087 | `Storefront Notifications` renders an empty blank white rounded box when no online store exists (`SUB-087/V1366.png`). | Render an explicit empty-state message/CTA (matching `BusinessManagementClient`'s `Create Your Online Store First`). |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS** (`80` notifications, `37` delivery logs, `0` templates); `SEND`/`RETRY`/`MARK_READ`/`SAVE_PREFS`/`SAVE_CONFIG` **BLOCKED** (strict messaging safety — zero emails/SMS/WhatsApp sent).
- **Cleanup status**: **Clean — 0 MOD-24 QA records created.** No source, schema, config, notification, or provider changes made.

#### MOD-24 Completion Summary

All 5 sub-modules (`SUB-085`–`SUB-089`) have recorded results across all five testing categories (`25` cases: `10 PASS`, `8 FAIL`, `5 BLOCKED`, `0 NOT TESTED`, `2 N/A`), `25` Edge PNG screenshots are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-24/`, `3` new defects (`B64`–`B66`) are documented, `10/10` unauth and `6/6` negative checks passed, `0` messages were sent, and `0` MOD-24 QA records were created. **MOD-24 is complete for this safe QA phase. MOD-25 has not started.**


---

### Main Module 25 — Subscription & Billing (`/dashboard/subscription`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits; zero payments or plan changes).
- **Sub-module**: `SUB-090` — **Subscription & Billing** (`/dashboard/subscription`).
- **Feature inventory**: Current Subscription card (`Gold Plan`, `Active`, `Cancel Plan`, `Billing Cycle: MONTHLY`, `Started: 22/12/2026 · Renews / Expires: 21/1/2027`), `4` quota cards (`BRANCH QUOTA: 4 / Unlimited branches`, `USER QUOTA: 5 / Unlimited active users`, `CUSTOMER QUOTA: 2 / Unlimited Customers`, `PUBLIC ONLINE SHOP: Not Included`), `Available Plans` section with `Monthly`/`Annual` toggle (`8` active plan cards), payment history (`11` records) with `Invoice / PDF` download route (`/api/v1/subscription/invoices/[paymentId]`), and payment verification route (`/api/v1/subscription/verify-payment` supporting Razorpay & mock sandbox).
- **Module totals**: **5** category-level cases — **`3 PASS`, `1 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`**.
- **Updated cumulative totals (MOD-01–MOD-25)**: **814 cases** — **`531 PASS`, `134 FAIL`, `106 BLOCKED`, `10 NOT TESTED`, `33 N/A`**, **`67` distinct open defects (`B01`–`B67`)**.

#### Five-category results (`SUB-090`)

| Case ID | Testing category | Status | Observed result and evidence |
|---|---|---|---|
| MOD-25-SUB-090-TC01 | UI/UX & Design | FAIL `B67` | Current plan, quotas, `Monthly`/`Annual` toggle, and `Invoice / PDF` render cleanly. However, `Available Plans` exposes raw test/typo plan records (`FREE_94526`, `TRAIL` `"Trail Plan"` `/ 1 days`, `TR12` `"Tr12 Plan"` `/ 5 days`, `CST70`, `UPG_86534`, `UNLIM_1796617425993`) with ungrammatical pluralization (`"1 Branches · 1 Users"`). Minor `B45` repeat: `AI Help` slightly overlaps `ACTIVE` badge on `Tr12 Plan` at `1366×768`. ([V1366_loaded](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-25/SUB-090/V1366_loaded.png)) |
| MOD-25-SUB-090-TC02 | Form Validation | PASS | `subBadJson`/`verifyBadJson` returned `400`; `subBadPlan`, `verifyEmpty`, and `invoiceBadUuid` returned `422`; `invoiceZeroUuid` returned `404`. |
| MOD-25-SUB-090-TC03 | Security | PASS | `6/6` unauth HTTP checks passed (`GET /dashboard/subscription` → `307` preserving `next`, `GET/POST /api/v1/subscription`, `POST /verify-payment`, `GET /invoices/[zero]` → `401`, `DELETE /api/v1/subscription` → `405`). Owner-only `canManage` check enforced on mutations, invoice route scopes `scopedBusinessId: session.business.id`, `hasSecret: false`. |
| MOD-25-SUB-090-TC04 | Negative | BLOCKED | All `6/6` pre-write negative API checks passed (`400`/`422`/`404`). Live upgrade/downgrade/cancel, payment verification, Razorpay checkout, and webhook tests are **BLOCKED** under strict financial safety (zero charges or plan mutations executed). |
| MOD-25-SUB-090-TC05 | Responsive Design | PASS | `0` horizontal overflow across all 5 viewports (`1920`, `1366`, `768`, `390`, `360`), including loaded `1366×768` and `390×844` views. ([V390_loaded](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-25/SUB-090/V390_loaded.png)) |

#### Calculation & cross-module consistency (READ-only)

- **Annual pricing check**: `CUSTOM_94526` shows `monthlyPrice = 1999`, `annualPrice = 19990` (`10 × monthly`, i.e., **`16.67%` annual discount**).
- **Usage quotas match earlier modules**: `usedBranches = 4` (MOD-21: `4` active branches), `usedUsers = 5` (MOD-22: `5` active employees), `usedCustomers = 2` (MOD-17: `2` customers).

#### Defect register update

One new Low defect (`B67`) plus minor `B45` overlap note. No fixes applied. Retest status is `NOT TESTED`.

| Bug | Severity and sub-module | Finding and confirmed cause | Recommended fix |
|---|---|---|---|
| B67 | Low · SUB-090 | `Available Plans` on `/dashboard/subscription` displays raw test/typo plan entries (`FREE_94526`, `TRAIL`, `TR12`, `CST70`, `UPG_86534`, `UNLIM_1796617425993`) and unpluralized strings (`"1 days"`, `"1 Branches · 1 Users"`; see `V1366_loaded.png`). | Hide/archive test plans from production catalog, fix typos via plan catalog admin, and add singular/plural formatting (`1 day`, `1 branch`, `1 user`). |

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS** (`8` plans, `11` payment history records); `UPGRADE`/`DOWNGRADE`/`CANCEL`/`PAY`/`VERIFY` **BLOCKED** (strict financial safety).
- **Cleanup status**: **Clean — 0 MOD-25 QA records created; 0 payments, invoices, or subscription changes executed.** No source, schema, or config edits made.

#### MOD-25 Completion Summary

`SUB-090` has recorded results across all five testing categories (`5` cases: `3 PASS`, `1 FAIL`, `1 BLOCKED`, `0 NOT TESTED`, `0 N/A`), `7` privacy-masked Edge PNG screenshots (`V1920`, `V1366`, `V1366_loaded`, `V768`, `V390`, `V390_loaded`, `V360`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-25/SUB-090/`, `1` new Low defect (`B67`) is documented, `6/6` unauth and `6/6` negative API checks passed, and `0` MOD-25 QA records were created. **MOD-25 is complete for this safe QA phase. MOD-26 has not started.**


---

### Main Module 26 — Business Support (`/dashboard/support`)

- **Date executed**: `2026-12-24` (authenticated Microsoft Edge InPrivate `BUSINESS_OWNER` session on `GOLD` plan; no source/schema/config edits; zero tickets, replies, or emails created).
- **Sub-modules discovered**:
  - `SUB-091` — **Support Overview & Ticket List** (`overview` tab on `/dashboard/support`: `5` KPI cards, status tabs, category/priority/search filters, ticket table; `total: 5`, `open: 0`, `inProgress: 1`, `waitingForUser: 0`, `resolved: 0`, `closed: 4`)
  - `SUB-092` — **Create Support Ticket** (`create` tab on `/dashboard/support`: `Subject`, `Category`, `Priority`, `Related Module`, `Description`, file attachment upload `PNG/JPG/WEBP/GIF/PDF/TXT · MAX 2 MB` with idempotency key)
  - `SUB-093` — **Help Center & FAQs** (`help` tab on `/dashboard/support`: search, topic dropdown, expandable documentation guides)
  - `SUB-094` — **Ticket Detail & Replies** (`/dashboard/support/[ticketId]`: `Support Ticket Details`, conversation history, attachments, status updates)
- **Module totals**: **20** category-level cases — **`17 PASS`, `0 FAIL`, `2 BLOCKED`, `0 NOT TESTED`, `1 N/A`**.

#### Five-category results by sub-module

| Sub-module | Area | TC01 UI/UX | TC02 Form Validation | TC03 Security | TC04 Negative | TC05 Responsive | Evidence |
|---|---|---|---|---|---|---|---|
| SUB-091 | Support Overview & Ticket List | PASS (`5` KPI cards, filters, table) | PASS (`createBadJson` `400`, `createEmpty` `422`) | PASS (`307`, `401`, `hasSecret: false`) | PASS (read-only `200`, `total = 5` exact sum) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-26/SUB-091/V1366.png) |
| SUB-092 | Create Support Ticket | PASS (form fields & upload rules shown) | PASS (`createBadJson` `400`, `createEmpty` `422`) | PASS (`401` unauth; traversal & cross-biz attachment `400`) | BLOCKED (no live ticket/upload writes) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-26/SUB-092/V1366.png) |
| SUB-093 | Help Center & FAQs | PASS (search, topics, expandable guides) | N/A (read-only FAQ/docs) | PASS (`307` unauth, no secrets) | PASS (client-side read-only docs) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-26/SUB-093/V1366.png) |
| SUB-094 | Ticket Detail & Replies | PASS (`Support Ticket Details` verified visually) | PASS (`replyBadJson`/`patchBadJson` `400`) | PASS (`307`, `401`, `detailBadUuid`/`detailZeroUuid` `404`, CSP/nosniff headers on attachments) | BLOCKED (no live reply/status writes) | PASS (5 VPs, 0 overflow) | [V1366](VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-26/SUB-094/V1366.png) |

Each case ID is `MOD-26-<SUB-ID>-TC0<1..5>`. All `8/8` unauthenticated HTTP checks passed (`307` on both page routes preserving `next`, `401` on all `6` ticket/attachment API endpoints). All `8/8` authenticated pre-write negative/security checks passed (`400`/`422`/`404`, including `..%2Fsecret.txt` path traversal → `400 BAD_REQUEST` and cross-business attachment → `400 BAD_REQUEST`). `20` privacy-masked Edge PNG screenshots (`4 sub-modules × 5 viewports`) are saved under `VANIGA_VALAGAM_FRESH_QA_EVIDENCE/MOD-26/`.

#### Defect register update

No new defects. Zero existing defects reproduced in MOD-26. (Note: visual inspection of `SUB-094/V1366.png` confirmed `"Support Ticket Details"` renders properly — not a `B44` repeat.)

#### Database safety and cleanup

- **CRUD summary**: `READ` **PASS** (`5` tickets, Help Center guides); `CREATE`/`REPLY`/`PATCH`/`UPLOAD` **BLOCKED** (protects operational support queue and existing tickets).
- **Cleanup status**: **Clean — 0 MOD-26 QA records created; 0 support emails/SMS/WhatsApp/notifications triggered.** No source, schema, or config edits made.

---

### Final 26-Module Business Owner Fresh QA Cycle Summary (`MOD-01`–`MOD-26`)

| Metric | Final Verified Value |
|---|---|
| Business Owner modules exercised | **26 of 26** (`MOD-01`–`MOD-26`) |
| Sub-modules registered | **94** (`SUB-001`–`SUB-094`) |
| Total recorded test cases | **834** |
| **PASS** | **548** |
| **FAIL** | **134** |
| **BLOCKED** | **108** |
| **NOT TESTED** | **10** |
| **N/A** | **34** |
| Distinct open defects | **67** (`B01`–`B67`) |
| Source / schema / config edits | **None (QA-only)** |
| Public storefront / Super Admin touched | **No** |
| Real financial / payment / notification side effects | **None** |
| Prior retained QA records (disclosed) | MOD-04 inactive CRM customer `653fc0eb07f4466d8d8407cd5cbb9c47`; MOD-13 orphaned zero-UUID `WALLET_LEDGER` entry from `B40` |

**All 26 Business Owner modules (`MOD-01` through `MOD-26`, `SUB-001` through `SUB-094`) are complete for this safe fresh QA phase.**


---

## Remediation & Fix Log | 2026-12-25

This append-only update records the code-level remediation applied across the 67 defects (`B01`–`B67`) identified in the Fresh Business Owner QA cycle.

### Fix Summary by Domain

| Bug ID(s) | Area / Files Updated | Fix Applied | Status |
|---|---|---|---|
| `B01`–`B03`, `B05`–`B07`, `B14`, `B40`, `B59`–`B65` | Dashboard, POS, Khata CSV, Loyalty wallet, HR, Notifications | Already resolved in current working tree (`src/lib/reports/service.js`, `src/lib/hr/service.js`, `src/app/api/v1/hr/route.js`, `src/lib/loyalty/rewards.js`, `src/lib/khata/statement.js`, `src/app/api/v1/notifications/messaging/route.js`, `src/components/notifications/NotificationsClient.jsx`, `src/components/pos/PosTerminalClient.jsx`, `src/components/ui/CommandPalette.jsx`). | **FIXED (Code)** |
| `B04`, `B45` | `src/components/ai/FloatingAiChatbot.jsx` | Repositioned floating AI launcher to compact `right-3 bottom-3 h-10` so it does not overlap filters, table row actions, or Balance Sheet values. | **FIXED (Code)** |
| `B08` | `src/lib/phone.js` | Updated `extractDialCode` to match the longest supported `COUNTRY_CODES` calling prefix instead of capturing all digits. | **FIXED (Code)** |
| `B09`, `B11`, `B12` | `src/components/crm/CustomerFormFields.jsx`, `CustomerManagementClient.jsx`, `CustomerDetailClient.jsx` | Removed duplicate Phone `<label>`, added explicit error/Retry state before onboarding card, and added filtered-empty state with `Clear filter` action. | **FIXED (Code)** |
| `B10` | `src/app/api/v1/customers/search/route.js`, `src/app/api/v1/suppliers/search/route.js`, `CustomerManagementClient.jsx`, `SupplierManagementClient.jsx` | Moved contact/tax search queries from GET `q` query params to read-only `POST` request bodies. | **FIXED (Code)** |
| `B13` | `src/lib/khata/service.js` | Added `Number.isFinite` validation (`422 VALIDATION_ERROR`) in `updateKhataSettings`. | **FIXED (Code)** |
| `B16`–`B21` | `src/lib/pickup/service.js`, `src/components/pickup/PickupDashboardClient.jsx` | Added `targetType` check in `getReservationById`, `sanitizeReservationForPos` on business responses, `canAccessBranchForPickup` enforcement, strictly read-only `GET /api/v1/pickup`, `crypto.timingSafeEqual` + 5-attempt OTP lockout, POS failure stock re-reservation, and dynamic `policy` caps in UI. | **FIXED (Code)** |
| `B22`, `B23`, `B26` | `src/components/ui/ModalDialog.jsx`, `src/app/workspace.css`, `src/components/inventory/InventoryManagementClient.jsx` | Added explicit `role="dialog"` and `aria-modal="true"`, stabilized `.vv-metrics` to `minmax(min(100%, 13rem), 1fr)` (4-column KPI grid), and widened quick-add input (`min-w-[6.5rem]`) with `whitespace-nowrap` on `+ Add`. | **FIXED (Code)** |
| `B24` | `src/lib/product/service.js` | Added duplicate `variants[].barcode` rejection and `costPrice > sellingPrice` guard (unless `allowBelowCost`). | **FIXED (Code)** |
| `B25` | `src/lib/inventory/service.js` | Enforced `authorizedBranches` scope in `processStockTransferAction` when `!perms.isBusinessWide`. | **FIXED (Code)** |
| `B27`, `B28` | `src/app/api/v1/suppliers/[supplierId]/route.js`, `src/app/api/v1/suppliers/route.js`, `src/lib/supplier/service.js` | Replaced hardcoded `purchaseHistory: []` with branch-scoped `purchaseOrders` query; added GSTIN/PAN format validation and duplicate `taxIdentifier` check. | **FIXED (Code)** |
| `B29`, `B30` | `src/lib/purchase/service.js` | Restricted `recordSupplierPayment` to `APPROVED`, `PARTIALLY_RECEIVED`, `RECEIVED` POs; proportionally allocated `orderDiscount` before GST calculation and aligned ITC fields. | **FIXED (Code)** |
| `B31`–`B36` | `src/app/api/v1/b2b/route.js`, `quotations/[quotationId]/pdf/route.js`, `src/lib/b2b/service.js`, `src/components/b2b/B2bDashboardClient.jsx` | Enforced `checkB2bEntitlement` on POST, DB-authoritative dealer discounts + GST calculation, forward-only status transitions, `canView` on PDF route, `Number.isFinite`/GSTIN/`PRODUCT`+`CATEGORY` ownership validation, stock reservation on `ORDER` creation with release on cancel/reject/complete, empty-state table rows, and `<label>` associations. | **FIXED (Code)** |
| `B37`, `B38`, `B39` | `src/app/api/v1/shop/enquiries/route.js`, `[enquiryId]/route.js`, `management/[section]/route.js`, `src/lib/shop/management.js`, `src/components/shop/ShopManagementClient.jsx` | Fixed `session.authenticated` and `apiError(code, message, status)` argument order, added `401`/`403` auth guards + `operations` section alias, and surfaced `Public Storefront Paused` badge when `ONLINE_SHOP` entitlement is inactive. | **FIXED (Code)** |
| `B41` | `src/lib/loyalty/rewards.js` | Replaced raw `.replace("$customerId", ...)` string interpolation in `reverseSaleLoyaltyPoints` with parameterized `$customerId: UUID!` and UUID validation. | **FIXED (Code)** |
| `B42`, `B43`, `B02` | `src/app/api/v1/expenses/route.js`, `[expenseId]/route.js`, `src/components/expense/ExpenseManagementClient.jsx` | Enforced `validDateRange` (`422`) on `GET /api/v1/expenses`, locked `APPROVED`/`REJECTED` expenses from edits (`409`), and added empty-state card on `Categories (0)` tab. | **FIXED (Code)** |
| `B44`, `B02` | `src/app/api/v1/gst/reports/route.js`, `src/components/auth/ProtectedShell.jsx` | Enforced `validDateRange` (`422`) on `GET /api/v1/gst/reports` and added `GST_SUBROUTE_HEADERS` mapping for all 12 `/dashboard/gst/*` routes. | **FIXED (Code)** |
| `B46`–`B49` | `src/app/api/v1/accounting/export/route.js`, `src/lib/accounting/service.js`, `src/components/accounting/AccountingDashboardClient.jsx` | Validated export `format` (`422`), neutralized CSV formula injection in `buildZohoBooksCsv`, validated COA codes & non-negative finite amounts in `createJournalEntry`, added custom COA rows to `trialBalance`, enforced server-side reversal guards (`409`), added `Number.isFinite` in `saveBankCashAccount`, and added visible labels to `Opening Balance` & `Statement Balance`. | **FIXED (Code)** |
| `B50`–`B53` | `src/lib/reports/service.js`, `src/components/reports/ReportsAnalyticsClient.jsx` | Selected `discountAmount` & `taxAmount` on `saleItems`, excluded `DRAFT` POs from `filteredPurchases`, validated `buildReportCsv` section, and added `min-w-0 max-w-full overflow-x-hidden` on reports container. | **FIXED (Code)** |
| `B54`–`B57` | `src/app/api/v1/ai/intelligence/route.js`, `src/lib/ai/intelligence.js`, `src/lib/ai/config.js`, `src/app/api/v1/ai/content/route.js`, `src/lib/ai/contentGenerator.js` | Rejected `question > 400` chars (`422`), enforced entitlement (`403`) & hourly rate limit (`429`), added `AbortSignal.timeout(15000)`, added RBAC + entitlement + rate limit + strict `422` validation & terminal draft lock (`409`) in AI Content Studio. | **FIXED (Code)** |
| `B58` | `src/lib/business/service.js`, `src/app/api/v1/businesses/gst-registrations/route.js` | Added 6-digit Indian PIN validation, IANA `Intl.supportedValuesOf("timeZone")` validation, and standardized `422` validation status. | **FIXED (Code)** |
| `B66`, `B67` | `src/components/notifications/NotificationsClient.jsx`, `src/components/subscription/SubscriptionClient.jsx` | Passed `onNavigateTab` to `StoreNotificationsTab`; filtered out inactive/test plan codes (`FREE_*`, `UPG_*`, `UNLIM_*`, `TRAIL`, `TR12`, `CST70`) and fixed singular/plural formatting (`1 day`, `1 Branch`, `1 User`). | **FIXED (Code)** |
| `B15`, `B18`, `B33` (Schema) | Khata, Pickup Reservations, B2B dedicated SQL tables | App-layer tenant scoping, validation, and sanitization applied; dedicated DataConnect SQL table migration (`khata_accounts`, `khata_entries`, `store_reservations`, `b2b_*`) remains pending schema push & codegen. | **PARTIAL (App-layer hardened; DB schema migration pending)** |

### Verification Executed (`2026-12-25`)
- **Production Build (`npm run build`)**: **PASS** (`exit 0`, zero compilation or import errors).
- **Live Server Smoke Test (`http://localhost:8080`, unauthenticated)**: **8 / 8 PASS (`401 UNAUTHORIZED`)** on `GET /api/v1/shop/enquiries`, `GET /api/v1/shop/management/operations`, `GET /api/v1/b2b/quotations/00000000-0000-0000-0000-000000000000/pdf`, `POST /api/v1/customers/search`, `POST /api/v1/suppliers/search`, `GET /api/v1/ai/content`, `GET /api/v1/ai/intelligence`, and `GET /api/v1/notifications/messaging`.
- **Pending Live QA Re-execution**: Authenticated browser/API retests for the 134 `FAIL`, 108 `BLOCKED`, and 10 `NOT TESTED` cases remain to be re-run against the updated build.
