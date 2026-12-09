# Test Plan: Product Search (MVP)

- **Requirement source:** [requirements/product-search.md](../requirements/product-search.md)
- **UI base URL:** https://practicesoftwaretesting.com/
- **API base URL:** https://api.practicesoftwaretesting.com/
- **Status:** Proposed, awaiting human approval. Nothing is implemented or executed.

Expected results marked "provisional" in the requirements are QA-approved MVP expectations, not official product requirements. Exploration observations are not test results.

## 1. Common preconditions and rules

**UI**
- Each test starts in a new, signed-out browser context on the home page, with the default product list loaded.
- "No search request" means no request to `/products/search`. To check it without relying on a fixed wait alone, the test then submits a valid control term and confirms that the control request is the only new one.
- "View unchanged" means the same caption and the same product names as before the action.

**API**
- No authentication or stored state. All requests are read-only.
- `QUERY` sends a JSON body with `Content-Type: application/json`, except in API-06.

**Test data**
- Known products: `Pliers` and `Long Nose Pliers`. Before relying on one, confirm it exists in the product listing (not through search). If it is missing, report a test data precondition failure, not a defect.
- Do not assert product counts, IDs, prices or result order.
- If a search returns more than one page, look for the known product on all pages.
- Tests are independent of each other.

| Key | Value |
|-----|-------|
| Known word | `Pliers` |
| Word-start term | `Plie` |
| Mixed-case term | `pLiErS` |
| Reordered term (target `Long Nose Pliers`) | `nose long` |
| No-match term | `zzqxv` |
| Empty term | `""` |
| Whitespace term | three spaces |
| Length 2 / 3 / 40 / 41 | `ab` / `saw` / `x` × 40 / `x` × 41 |

## 2. UI scenarios

### UI-01: Search for a known word with the Search button
**Requirements:** FR-01, FR-03, FR-11 | **Type:** UI, positive | **Priority:** High
**Preconditions:** Common; `Pliers` exists.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the known word and click **Search** | Caption `Searched for: Pliers` is visible; `Pliers` is listed. The field may be empty or keep the term |

### UI-02: Matching rules with the Enter key
**Requirements:** FR-01, FR-04, FR-05, FR-06 | **Type:** UI, positive | **Priority:** High
**Preconditions:** Common; the target product exists. Each data row is a separate test.

| Variant | Term | Target |
|---------|------|--------|
| a: word start | `Plie` | `Pliers` |
| b: mixed case | `pLiErS` | `Pliers` |
| c: word order | `nose long` | `Long Nose Pliers` |

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the term and press Enter | Caption shows the term; the target is listed |

### UI-03: No matching product
**Requirements:** FR-07, FR-11 | **Type:** UI, negative | **Priority:** High
**Preconditions:** Common.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Search for the no-match term | Caption shows the term; `There are no products found.` is visible; no product is listed |

### UI-04: Empty query is ignored
**Requirements:** FR-08 | **Type:** UI, negative | **Priority:** Medium
**Preconditions:** Common; a search for the known word has completed.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Clear the field and click **Search** | No search request is sent; view unchanged |

### UI-05: Whitespace-only query is ignored
**Requirements:** FR-09 | **Type:** UI, negative | **Priority:** Medium
**Preconditions:** Common; a search for the known word has completed.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the whitespace term and click **Search** | No search request is sent; view unchanged |

> **Known discrepancy D-01:** during exploration the query was sent and no products were shown. This test is therefore **expected to fail** as things stand. The assertion stays as approved: do not skip it, mark it as an expected failure or weaken it. A failure matching D-01 is reported as a known discrepancy requiring clarification, not as a confirmed defect.

### UI-06: Accepted length boundaries
**Requirements:** FR-10 | **Type:** UI, boundary | **Priority:** Medium
**Preconditions:** Common. Each length (3 and 40) is a separate test.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Search for the 3 or 40 character term | A search request is sent; caption shows the full term. Matching products are not required |

### UI-07: Rejected length boundaries
**Requirements:** FR-10 | **Type:** UI, boundary, negative | **Priority:** Medium
**Preconditions:** Common; a search for the known word has completed. Each length (2 and 41) is a separate test.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the 2 or 41 character term and click **Search** | No search request is sent; view unchanged. The presence or absence of a validation message is not asserted |

### UI-08: Reset restores the default list
**Requirements:** FR-12 | **Type:** UI, positive | **Priority:** High
**Preconditions:** Common; record the product names of the default list.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Search for the no-match term | The empty result is shown |
| 2 | Click reset (**X**) | Caption and no-results message are gone; the same product names as recorded are listed, in any order |

## 3. API scenarios

`GET` sends `q` as a URL parameter. `QUERY` sends `{"q": "<term>"}`. Both call `/products/search`.

### API-01: GET search for a known word
**Requirements:** FR-02, FR-03, FR-13 | **Type:** API, positive | **Priority:** High
**Preconditions:** `Pliers` exists.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | `GET` with the known word | 200; `data` contains `Pliers`; response body check (below) passes |

### API-02: QUERY search for a known word
**Requirements:** FR-02, FR-03, FR-13 | **Type:** API, positive | **Priority:** High
**Preconditions:** `Pliers` exists.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | `QUERY` with the known word | 200; `data` contains `Pliers`; response body check (below) passes |

**Response body check (API-01, API-02)**

*Required by approved oracles (absence or wrong type fails the test)*
- `data` is an array.
- `data` contains the known product, identified by its string `name`.

*Optional documented fields (type checked only when the field is present; absence does not fail the test)*

| Location | Fields | Type when present |
|----------|--------|-------------------|
| Response body | `current_page`, `from`, `last_page`, `per_page`, `to`, `total` | integer |
| Each product | `id`, `name`, `description`, `co2_rating` | string |
| Each product | `price` | number |
| Each product | `is_location_offer`, `is_rental`, `in_stock`, `is_eco_friendly` | boolean |
| Each product | `brand`, `category`, `product_image` | object |

Nullability is not documented. A `null` in an optional field is neither asserted as valid nor failed; record it as an observation for clarification.

### API-03: Matching rules
**Requirements:** FR-04, FR-05, FR-06, FR-13 | **Type:** API, positive | **Priority:** High
**Preconditions:** The target exists. Variants a to c from UI-02, each with `GET` and `QUERY` (6 tests).

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Send the term with the method | 200; `data` contains the target |

### API-04: No matching product
**Requirements:** FR-07, FR-13 | **Type:** API, negative | **Priority:** Medium
**Preconditions:** None. `GET` and `QUERY` are separate tests.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Send the no-match term | 200; `data` is an empty array; `total` is 0. `from` and `to` are not asserted |

### API-05: Brand name alone does not find a product
**Requirements:** FR-02 | **Type:** API, negative | **Priority:** Medium
**Preconditions:** `Pliers` exists. Read its brand name from the product listing and take a word from it that does not occur in the product name.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | `GET` with the brand word | 200; `data` does not contain `Pliers` |

> **Oracle for approval:** this negative check is derived from the documented statement "Search is performed on the `name` column". It is not listed in section 5 of the requirements. Approving the plan approves this oracle.

### API-06: QUERY with an unsupported content type
**Requirements:** FR-14 | **Type:** API, negative | **Priority:** Low
**Preconditions:** None.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | `QUERY` with `Content-Type: text/plain` and body `q=Pliers` | 415. The body is not asserted |

## 4. Traceability

| Requirement | UI | API |
|-------------|----|-----|
| FR-01 Button and Enter | UI-01, UI-02 | |
| FR-02 Name search | | API-01, API-02, API-05 |
| FR-03 Word in name | UI-01 | API-01, API-02 |
| FR-04 Word start | UI-02a | API-03 |
| FR-05 Case | UI-02b | API-03 |
| FR-06 Word order | UI-02c | API-03 |
| FR-07 No match | UI-03 | API-04 |
| FR-08 Empty query | UI-04 | |
| FR-09 Whitespace (D-01) | UI-05 | |
| FR-10 Length 2, 3, 40, 41 | UI-06, UI-07 | |
| FR-11 Caption after submit | UI-01, UI-03 | |
| FR-12 Reset | UI-08 | |
| FR-13 GET and QUERY | | API-01 to API-04 |
| FR-14 415 | | API-06 |

## 5. Unresolved items (no pass/fail scenarios)

| Item | Reason |
|------|--------|
| Mid-word matching (D-03) | Unconfirmed |
| Missing `q` (D-02) | No expected status agreed |
| Empty or whitespace-only `q` in the API | No expected result agreed |
| Validation message outside 3 to 40 characters | Not defined |
| API length limits | Not defined |
| 404 and 405 responses | Triggering conditions not defined |
| Pagination of search results | Not defined |

## 6. Risks and limitations

- The shared demo's data and behavior may change.
- UI scenarios are intended for the configured Chromium, Firefox and WebKit projects. Real devices are not covered.
- `QUERY` is a newer HTTP method. Support in the test tooling must be confirmed during implementation.
- Matching rules are checked with a few representative terms and are not proven generally.
- Sorting, filters, persistence, performance, accessibility and security are out of scope.
