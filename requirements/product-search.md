# Requirement: Product Search

- **Application under test:** Practice Software Testing (Toolshop)
- **UI base URL:** https://practicesoftwaretesting.com/
- **API base URL:** https://api.practicesoftwaretesting.com/
- **API documentation:** https://api.practicesoftwaretesting.com/api/documentation (Toolshop API 5.0.0)
- **Exploration date:** 2026-12-08

No official user stories or acceptance criteria are available in the repository. These requirements come from the public API documentation, read-only exploration and QA reviewer decisions.

## 1. Scope (MVP)

**In scope**
- Product Search through the UI and the API (`GET` and `QUERY`)
- Exact and partial matching
- Case sensitivity
- Empty and no-match queries
- Reasonable input boundary conditions
- Reset search

**Out of scope**
- Sorting, category filtering and filter interactions
- Search persistence
- Performance, accessibility and security testing

## 2. Requirement status

| Status | Meaning |
|--------|---------|
| **Documented** | Stated in the public API documentation |
| **Approved (provisional)** | Decided by the QA reviewer for this MVP. Not an official product requirement |
| **Unresolved** | No expected result is agreed |

## 3. Functional requirements

| ID | Requirement | Layer | Status |
|----|-------------|-------|--------|
| FR-01 | A user can search by submitting a term with the **Search** button or the Enter key | UI | Approved (provisional) |
| FR-02 | Search is performed on the product name | API | Documented |
| FR-03 | Searching for a word in a product name returns that product | UI, API | Approved (provisional) |
| FR-04 | A term matching the start of a word in a product name returns that product | UI, API | Approved (provisional), decision A |
| FR-05 | Matching is case-insensitive | UI, API | Approved (provisional) |
| FR-06 | Words in a multi-word term can match in any order | UI, API | Approved (provisional) |
| FR-07 | A term with no matching product produces an empty result | UI, API | Approved (provisional) |
| FR-08 | An empty query is ignored: no search request is sent and the view does not change | UI | Approved (provisional) |
| FR-09 | A whitespace-only query is ignored in the same way as an empty query | UI | Approved (provisional), decision B. See D-01 |
| FR-10 | Terms of 3 to 40 characters are accepted. Terms of 2 or 41 characters are not searched | UI | Approved (provisional), decision D |
| FR-11 | The search field may be cleared after submission, provided the searched term remains visible in the caption | UI | Approved (provisional), decision E |
| FR-12 | Reset removes the search results view and restores the default product list | UI | Approved (provisional) |
| FR-13 | Product search is available through both `GET` and `QUERY` | API | Documented. Coverage of both approved, decision F |
| FR-14 | A `QUERY` request that is not sent as `application/json` is rejected with 415 | API | Documented |

Mid-word matching is **unresolved** and is not required either way.

## 4. API contract

### 4.1 Documented

| Method and path | Input | Documented responses |
|-----------------|-------|----------------------|
| `GET /products/search` | URL parameters: `q` (string, required), `page` (integer, optional) | 200, 404, 405 |
| `QUERY /products/search` | JSON body: `q` (string, required), `page` (string, optional) | 200, 415 |

**200 response body**

| Field | Type |
|-------|------|
| `data` | array of products |
| `current_page`, `from`, `last_page`, `per_page`, `to`, `total` | integer |

**Product object**

| Field | Type |
|-------|------|
| `id`, `name`, `description`, `co2_rating` | string |
| `price` | number |
| `is_location_offer`, `is_rental`, `in_stock`, `is_eco_friendly` | boolean |
| `brand`, `category`, `product_image` | object |

The documentation does not mark response fields as required. Its examples are not fixed requirements.

### 4.2 Observed, not documented

- The UI uses `QUERY` with a body of the form `{"q":"<term>"}`.
- With an empty result, `total` is 0, `data` is empty, and `from` and `to` are `null`, although they are documented as integers.
- `per_page` was 9.
- A one-character term was searched by the API (`GET`), so the UI length limit was not applied there.
- The 415 response body contains `message`.

## 5. Expected behavior and test oracles

An oracle is only as firm as the status of its requirement.

| Requirement | UI oracle | API oracle |
|-------------|-----------|------------|
| FR-01 | Caption `Searched for: <term>` is visible | Not applicable |
| FR-02, FR-03 | A known matching product is listed | 200; `data` contains a known matching product |
| FR-04 | A known product is listed for a word-start term | 200; `data` contains that product |
| FR-05 | A differently cased term lists the same known product | 200; `data` contains the same known product |
| FR-06 | A reordered multi-word term lists the known product | 200; `data` contains the known product |
| FR-07 | `There are no products found.` is visible; no product is listed | 200; `data` is empty; `total` is 0 |
| FR-08, FR-09 | No search request is sent; caption and product list are unchanged | Not applicable |
| FR-10, 3 and 40 characters | A search request is sent and the caption shows the term | Not applicable |
| FR-10, 2 and 41 characters | No search request is sent; the view is unchanged | Not applicable |
| FR-11 | The caption shows the searched term. An empty field is not a failure | Not applicable |
| FR-12 | The caption is gone and the default product list is shown | Not applicable |
| FR-13 | Not applicable | `GET` and `QUERY` each return 200 with the response body in 4.1 |
| FR-14 | Not applicable | `QUERY` with `text/plain` returns 415 |

**UI elements** (`data-test`): `search-query`, `search-submit`, `search-reset`, `search-caption`, `search-term`, `product-name`, `no-results`.

**Test data rules**
- Do not assert fixed product counts, product IDs, prices or result order.
- Confirm that a known product exists before relying on it. Examples seen during exploration: `Pliers` and `Long Nose Pliers`.
- A 40-character boundary term does not need to match a product.

## 6. Unresolved discrepancies

| ID | Discrepancy | Handling |
|----|-------------|----------|
| D-01 | A whitespace-only UI query is sent to the API and shows no products. The approved behavior (FR-09) is to ignore it | Requires clarification |
| D-02 | `q` is documented as required, but a request without it returned 200 with an empty result (`GET`, and `QUERY` with `{}`) | Documented discrepancy, not a confirmed defect. No expected status is agreed |
| D-03 | The term `lier` returned no products, although `Pliers` contains it | Mid-word matching is unconfirmed. Not a defect |

## 7. Open items

- Expected API behavior for an empty or whitespace-only `q`
- Whether the UI should show a message when a term is outside 3 to 40 characters
- API input length limits
- Conditions that produce the documented 404 and 405 responses
- Pagination of search results

## 8. Limitations

- Exploration used a small number of queries. Matching rules are inferred from them and may not hold generally.
- Most UI queries were entered by script. `Pliers` and `Hammer` were also entered with browser actions.
- The 1, 2 and 41 character cases were observed as not sending a request. The absence of a validation message was checked only for 2 characters.
- Pagination of search results was not checked in the UI. The 404 and 405 responses were not checked.
- The application is a shared demo, so its data and behavior may change.
