# Implementation Proposal: Product Search

- **Workflow:** `9a934f2c-93de-4ce0-b21a-5882390e78da`
- **Approved plan:** [product-search.md](product-search.md)
- **Status:** Revision 2 proposed after human code review (section 7). Nothing is executed.
- **Revision 2 scope:** five corrections to code already written but not run. Scenarios, assertions and FR-09 behavior are unchanged.

## 1. Files

Five new files. No existing file is modified, and no dependency is added.

| File | Content |
|------|---------|
| `tests/product-search/search.data.ts` | Terms, known products, UI messages, API base URL |
| `tests/product-search/catalog.ts` | `findListedProduct(request, name)`: precondition lookup through `GET /products`, and `lastPageOf` (pagination metadata check), shared by both suites |
| `tests/product-search/product-search.spec.ts` | UI-01 to UI-08, with its few local helpers |
| `api-tests/product-search/search.api.ts` | `GET` and `QUERY` search calls, reading all result pages |
| `api-tests/product-search/product-search.api.spec.ts` | API-01 to API-06 |

## 2. Reuse

| Component | Use |
|-----------|-----|
| `playwright.config.ts`, `playwright.api.config.ts` | Unchanged; they already pick up the new specs |
| `assertSafeEnvironment` from `api-tests/auth/api.client.ts` | Imported and called by the new API spec |
| Login spec conventions | `test.use({ testIdAttribute: 'data-test' })`, relative URLs, web-first assertions |

The login client and fixtures are not extended: they handle tokens and cleanup, which search does not need.

## 3. Test data and assertions

**Test data**
- Values come from section 1 of the plan.
- `findListedProduct` reads listing pages until it finds the exact name (at most 10 pages). If it does not, the test fails with `Test data precondition: <name> not listed`. It does not skip.
- Products are matched by exact name, so `Combination Pliers` cannot satisfy a check for `Pliers`.
- Known-product checks read further result pages if there are any. The same cap of 10 pages applies.
- No counts, IDs, prices or order are asserted. UI-08 compares sorted product names with the names recorded before the search.

**UI**
- Elements are located by the `data-test` values in the requirements. The reset button is `search-reset`.
- UI-01 to UI-03 assert the exact caption text, then the product or no-results state.
- Every searched submission waits for the search response, then waits until the displayed product names equal the names in that response (section 7, item 4). The caption alone is not used as the signal that results are updated.

**Ignored queries (UI-04, UI-05, UI-07)**
1. Complete a search for `Pliers` and record the caption and product names.
2. Start recording requests to `/products/search`, excluding `OPTIONS` preflights.
3. Perform the ignored submission and watch for a search request for up to 2 seconds. This is a bounded wait for an event that should not happen, not a fixed sleep.
4. If a request was sent, wait for its response so the resulting view is stable.
5. Soft-assert that no request was sent and that the view is unchanged, so that one failure reports both.
6. Submit the control term `saw` and assert that exactly one recorded request carries the term `saw` in its JSON body `q`. Requests recorded before this step are counted only for the ignored submission.

Soft assertions still fail the test. A request sent more than 2 seconds late would be caught only if it arrives before step 6 completes.

**UI-05 (FR-09)** keeps the approved expected result. No `skip`, `fixme` or `fail` marker. It is expected to fail because of discrepancy D-01.

**API**
- API-01 and API-02 require status 200, a `data` array and the product named `Pliers`.
- Optional documented fields are type-checked only when present. A `null` is not failed: it is added as a `schema-observation` annotation and printed with the field name only, because the API suite uses the `list` reporter.
- API-04 asserts 200, an empty `data` array and `total` 0.
- API-05 reads the brand name from the listed product, picks a word not found in `Pliers`, and asserts that `Pliers` is absent from all result pages. A missing brand name is a precondition failure. A 200 response whose body or `data` array is malformed, or whose `last_page` is missing or invalid, fails with an explicit error instead of being read as an empty or final page.
- API-06 asserts status 415 only.

## 4. QUERY method compatibility

| Layer | Approach | Confidence |
|-------|----------|------------|
| API tests | `request.fetch(path, { method: 'QUERY', data, headers })` | The installed Playwright 1.65.1 client passes the method string through. Not yet executed on Node 24.22.3 |
| API-06 | String `data` with `Content-Type: text/plain`, sent as raw text | From the same client code. Not yet executed |
| UI in Chromium | The application issues `QUERY` itself, with `Content-Type: application/json` and body `{"q":"<term>"}`; the term is not in the URL | Observed again during read-only exploration on 2026-12-09 |
| UI in Firefox and WebKit | Same | **Not verified** |

`page.request` and `page.route` are not used to imitate or replace the application's requests. If `QUERY` fails in a tool or browser, that is reported as it is; no fallback to `GET` or `POST` is added.

## 5. Isolation and safety

- Each UI test gets a new browser context. No test depends on another.
- All requests are read-only, with no login, credentials, tokens or data changes, so no cleanup is needed.
- API requests use a 10 second timeout and `maxRedirects: 0`.
- Only the two authorized hosts are referenced, and imports stay within `tests/` and `api-tests/`.
- Configured workers, retries, trace and reporters are not overridden.
- UI tests run in parallel as configured, against a shared demo. Its data can change during a run.

## 6. Expected execution counts

| Suite | Scenarios | Tests | Projects | Executions |
|-------|-----------|-------|----------|------------|
| UI | 8 | 12 | Chromium, Firefox, WebKit | 36 |
| API | 6 | 12 | api | 12 |
| Total | 14 | 24 | | 48 |

UI tests per scenario: UI-02 has 3, UI-06 and UI-07 have 2 each, the others 1.
API tests per scenario: API-03 has 6, API-04 has 2, the others 1.

UI-05 is expected to fail in each browser (3 executions). This is a prediction from exploration in one browser, not a result.

**Run order** (one workflow run covers one suite, each needing its own execution approval)
1. `submit <id> execution ui tests/product-search`, approval, `run <id>`
2. `rerun <id>`, `submit <id> execution api api-tests/product-search`, approval, `run <id>`

The login tests are not targeted.

## 7. Revision 2: corrections after code review

Five findings from the human code review. Nothing here adds, removes or weakens a scenario, an assertion or the FR-09 expectation of UI-05. No new file, dependency or abstraction. Edits touch three of the five files above.

**Read-only exploration (Chromium, 2026-12-09)**
- The search request is `QUERY /products/search`, `Content-Type: application/json`, body `{"q":"Pliers"}`. The term is **not** in the URL, so the term must be read from the request body.
- A search response has the keys `current_page, data, from, last_page, per_page, to, total`. `Pliers` gave `last_page` 1 and 4 products. A single-page search renders **no** `ul.pagination`.
- The default listing renders `ul.pagination` with buttons, not links. The next control is `<button data-test="pagination-next" aria-label="Next">` inside an `li.page-item`. On the last page the `li` gets class `disabled`; the button stays in the DOM and is not natively disabled. The locator in the current code (link named "Next") matches nothing, so it would wrongly conclude absence on a multi-page result. Not observed: pagination on a multi-page *search* result, because the terms tried returned one page.
- After a submit, the caption changed after about 4 ms, while the product list changed after about 250 ms. The caption therefore cannot signal that results are updated. During one rapid double submission the list was briefly overwritten by an older result; that is a single observation, not a confirmed defect.

| # | Finding | Correction | File |
|---|---------|------------|------|
| 1 | `searchAllPages` accepts malformed 200 bodies, so API-05 could pass on nothing | On any 200 page, throw if the body is not an object or `data` is not an array. Drop the silent guards in `collect`. | `search.api.ts` |
| 2 | Missing or invalid `last_page` is read as the end of results | New `lastPageOf(body, page)` in `catalog.ts` returns `last_page` only if it is an integer of at least 1, otherwise throws `Pagination metadata missing or invalid on page N`. Used by `searchAllPages` and by `findListedProduct` (replacing its duplicated check). | `catalog.ts`, `search.api.ts` |
| 3 | The control request is not told apart from the ignored one | A local `searchTerm(request)` reads `postDataJSON().q` (undefined if the body is not JSON). The ignored submission is judged on all requests recorded before the control step. The control step counts only requests whose term is `saw`. | `product-search.spec.ts` |
| 4 | Results may be read before they are updated | `searchAndWait` keeps the response wait and replaces `caption is visible` with: the response body `data` names, trimmed and sorted, must equal the displayed names (`expect.poll`, sorted, no order asserted). It also asserts the caption text for the submitted term. | `product-search.spec.ts` |
| 5 | Unverified pagination locator | `ul.pagination` plus `[data-test="pagination-next"]`. If the next button is present and its `li` is not `disabled`, click it and wait for the names to change. Absence is concluded only if the button is present and its `li` is `disabled`, or `ul.pagination` is absent (single page). The 10-page limit is unchanged. | `product-search.spec.ts` |

**Estimated changes:** `catalog.ts` about +10 and -3 lines, `search.api.ts` about +10 and -6, `product-search.spec.ts` about +25 and -15. Those are three of the five files; the other two are not touched.

**Limits that remain**
- Pagination on a multi-page search result is not observed. Item 5 is verified on the default listing only. If a multi-page search term cannot be found, that path stays unexecuted until the run.
- Item 4 assumes the UI shows the products of the first response page in response order or any order; if the app also shows extra items, the check fails and is reported, not relaxed.
- Firefox and WebKit are not explored.
