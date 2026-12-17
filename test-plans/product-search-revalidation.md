# Implementation Proposal: Product Search UI and API Revalidation

- **Workflow:** `55062b2b-083c-4ae8-891f-27a01fb68cf5`
- **Approved plan:** [product-search.md](product-search.md)
- **Type:** Revalidation only. No requirement, test code, test data, assertion, helper or configuration is created or modified. Nothing is executed.
- **Principle:** the approved expected behavior stays as it is. History (including D-01) is context. It is not a predicted outcome and must not shape how results are classified.

## 1. Files reviewed

| File | Role |
|------|------|
| `tests/product-search/product-search.spec.ts` | UI-01 to UI-08 (251 lines) |
| `tests/product-search/search.data.ts` | Terms, known products, messages, page limit |
| `tests/product-search/catalog.ts` | `findListedProduct`, `lastPageOf`, request options, shared by both suites |
| `api-tests/product-search/product-search.api.spec.ts` | API-01 to API-06 |
| `api-tests/product-search/search.api.ts` | `GET` and `QUERY` search calls, result-page reading |
| `playwright.config.ts`, `playwright.api.config.ts` | Configurations |

Files created or modified: none, except this proposal.

## 2. Traceability to the approved plan

**UI** (12 tests, 8 scenarios)

| Scenario | Tests | Implemented behavior | Matches plan |
|----------|-------|----------------------|--------------|
| UI-01 | 1 | Known word, Search button; exact caption `Searched for: Pliers`; `Pliers` listed (all pages, up to 10) | Yes |
| UI-02a to c | 3 | `Plie`, `pLiErS`, `nose long` with Enter; caption; target listed | Yes |
| UI-03 | 1 | `zzqxv`; caption; `There are no products found.`; no product listed | Yes |
| UI-04 | 1 | Empty query: no search request, view unchanged, control term `saw` sent exactly once | Yes |
| UI-05 | 1 | Same helper with three spaces: no search request, view unchanged | Yes (see section 3) |
| UI-06 | 2 | 3 and 40 characters: search request sent; full caption | Yes |
| UI-07 | 2 | 2 and 41 characters: no request, view unchanged | Yes |
| UI-08 | 1 | No-match term, then reset; caption and message gone; same sorted names as recorded | Yes |

**API** (12 tests, 6 scenarios)

| Scenario | Tests | Implemented behavior | Matches plan |
|----------|-------|----------------------|--------------|
| API-01, API-02 | 2 | `GET` and `QUERY`; 200; `data` array; `Pliers` listed on any page; optional field types checked, `null` only recorded | Yes |
| API-03a to c | 6 | Each variant with `GET` and `QUERY`; 200; target listed | Yes |
| API-04 | 2 | `GET` and `QUERY` with `zzqxv`; 200; `data` equals `[]`; `total` is 0 | Yes |
| API-05 | 1 | Brand word absent from the name; `Pliers` not in any result page; a missing brand or word is a precondition failure | Yes (oracle approved with the plan) |
| API-06 | 1 | `QUERY`, `text/plain`, `q=Pliers`; status 415 only | Yes |

All 14 scenarios and every requirement in plan section 4 (FR-01 to FR-14) have at least one test. The plan's unresolved items (D-02, D-03, API whitespace and empty query, pagination of search results, 404 and 405) have no test and stay that way.

## 3. Assertions, helpers and test data

- **Assertions** use web-first or polled checks. `searchAndWait` waits for the response to the submitted term, then until the listed names equal the response `data` names, so the caption alone is not the signal. There are no fixed sleeps. The one bounded wait is `IGNORED_WAIT_MS` (2 s) for an event that must not happen.
- **Ignored-submission check** (UI-04, UI-05, UI-07): baseline search for `Pliers`, record `/products/search` requests (without `OPTIONS`), submit the ignored term, compare the view, send the control term, and judge ignored and control requests by their JSON term. Soft assertions report both view and request failures.
- **Known products** are confirmed through the product listing (`GET /products`, not search) with a 10-page limit. A missing product is a precondition failure. Reaching the limit is incomplete verification, not absence.
- **Data** contains no counts, IDs, prices or order. Terms match plan section 1. Only the two authorized hosts are used.
- **Helpers** are reused as they are. No new file, dependency or abstraction.

## 4. Historical results and D-01 (context only)

- **Earlier workflow** `9a934f2c-…` (2026-12-09), described in `reports/product-search-report.md`: UI Run 1: 33 passed, 3 failed (UI-05 in each browser), 36 executions; API Run 2: 12 of 12 passed. D-01 is recorded there as a suspected functional defect, proposed severity Minor, pending Product Owner confirmation. It is not a confirmed defect, and FR-09 is a provisional QA decision.
- **UI-05 is treated like every other test.** It keeps the approved assertion: no search request is sent and the view is unchanged. It is not skipped, excluded, marked as an expected failure or annotated.
- **Existing wording to be aware of:** plan section 2 (UI-05) and a comment in `product-search.spec.ts` say UI-05 is "expected to fail". These texts are historical and I am not editing them, because that would modify the approved plan and test code. They carry no executable marker (`skip`, `fixme`, `fail`). For this revalidation the statement is treated as history, not as a predicted result, and it will not influence how results are reported. If you want that wording changed, that needs a separately approved change.
- **If UI-05 fails:** the current evidence (assertion output, request terms, view) will be analyzed independently first. A link to D-01 is made only if the current evidence supports it, and the classification stays "suspected, pending confirmation" unless confirmed.
- **If UI-05 passes:** this is reported as a pass in this run. It does not show that D-01 is resolved, and the status of D-01 stays as documented until separately evaluated.
- **Other results** (any scenario) are reported as they occur, regardless of earlier outcomes.

## 5. Execution scope, configuration and separate approvals

One workflow run covers one suite, and each suite needs its own execution approval.

| | Step 1: UI | Step 2: API |
|---|-----------|-------------|
| Submit | `submit <id> execution ui tests/product-search` | `rerun <id>`, then `submit <id> execution api api-tests/product-search` |
| Config | `playwright.config.ts`, unchanged | `playwright.api.config.ts`, unchanged |
| Tests | 12 | 12 |
| Projects | Chromium, Firefox, WebKit | `api` |
| Executions | 36 | 12 |
| Settings | As configured: `fullyParallel`, default workers, retries 0 outside CI, trace, screenshot and video `retain-on-failure`, html, json and list reporters | 1 worker, 0 retries, `list` reporter, trace, screenshot and video off |

- No overrides of workers, retries, trace, reporters or browsers. The API run follows only after the UI run is recorded and a fresh execution approval is given.
- The `rerun` is a scheduled step of this plan to start a second suite. It is not a retry of failed tests and needs a fresh approval.
- `tests/auth`, `api-tests/auth` and `tests/diagnostics` are not targeted.

## 6. API-specific safety constraints

- Only unauthenticated, read-only requests. No login, credential, token or data change, so no cleanup is needed.
- `assertSafeEnvironment()` runs when the config and spec load. `DEBUG` (matching `pw` or `*`), `PWDEBUG` and `NODE_DEBUG` must be unset. A debug variable stops the run.
- Trace, screenshot and video are off and the `list` reporter is the only one. No API artifact is enabled.
- Requests use a 10 s timeout and `maxRedirects: 0`. Request errors are replaced by a fixed message without request details.
- `schema-observation` output is limited to field names, never values.
- API evidence is limited to the recorded counts and `list` output. No bodies are persisted.

## 7. Known coverage gaps and limitations

- **Plan gaps:** D-02 (missing `q`), D-03 (mid-word matching), API empty or whitespace-only `q`, validation message outside 3 to 40 characters, API length limits, 404 and 405, pagination of search results.
- **UI:** the matching rules are checked with a few representative terms only. Real devices, sorting, filters, persistence, performance, accessibility and security are out of scope.
- **QUERY:** the earlier workflow showed that the test client sends `QUERY`. The behavior of the application's own `QUERY` request in Firefox and WebKit is shown by the run results, not assumed.
- **Pagination:** a multi-page search result path in the UI is verified only if such a term is found. No result page limit above 10 pages is covered.
- **Shared demo:** its data and behavior can change during a run. UI tests run in parallel against it.
- **Evidence:** the API suite has no persisted per-test report. A single run does not show stability over time.
- **Local controls:** orchestrator guardrails are not a security boundary. The approver identity is self-declared.

## 8. Next steps

1. Human approval of this proposal (implementation approval).
2. `submit <id> execution ui tests/product-search`, then UI execution approval, then `run <id>`.
3. Report the UI results, then `rerun <id>`, `submit <id> execution api api-tests/product-search`, a separate API execution approval and `run <id>`.
4. Failure analysis only for results actually recorded, with no automatic rerun or repair.
