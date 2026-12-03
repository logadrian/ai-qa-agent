# Test Plan: Customer Login (MVP)

| Item | Status |
|------|--------|
| Approval | **Human-approved** (TC01–TC07 and priorities) |
| Automation | **Automated** (7/7 test scenarios implemented in Playwright with TypeScript) |
| Formal execution | **Executed** (28 test executions: 27 passed, 1 failed) |
| Cross-browser validation | **Completed** (21/21 passed across Chromium, Firefox and WebKit in Runs #002–#004) |
| Failure investigation | **Open** (Run #001, TC01: intermittent failure, root cause unknown) |
| API approval | **Human-approved** (API-01–API-09 and priorities) |
| API manual observations | **Recorded** (human-observed, see section 7.6) |
| API automation | **Completed** (9/9 approved scenarios implemented) |
| API automated execution | **Completed** (Run 001, 2026-12-03: 9 passed, 0 failed, 100% pass rate, 2.9 seconds) |

The first five status rows and sections 1–6 apply to the UI scenarios (TC01–TC07), except where section 5 refers to API testing. API testing is covered in section 7.

Exploration findings informed this plan, but they are not test results.

Requirement source: [requirements/customer-login.md](../requirements/customer-login.md). Expected messages, URLs and UI states are human-approved expectations for the demo MVP, not official requirements.

## 1. Common preconditions

- Each test starts in a new, signed-out browser context at `https://practicesoftwaretesting.com/auth/login`.
- No test depends on another test's state or execution order.

## 2. Test data

| Key | Value |
|-----|-------|
| Valid account (public demo) | `customer@practicesoftwaretesting.com` / `welcome01` |
| Unknown email | `qa-example@example.invalid` |
| Malformed email | `qa-example.invalid` |
| Fictitious password | `Fictitious-Pass-123` |

## 3. Scenarios

### TC01: Registered customer logs in
**AC:** AC1 | **Priority:** High

**Preconditions:** Common; the valid demo account is available.

**Test data:** Valid account.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the valid email and password | |
| 2 | Click **Login** | URL path is `/account`; heading `My account` is visible; user menu is visible |

### TC02: Invalid credentials are rejected
**AC:** AC2 | **Priority:** High

**Preconditions:** Common.

**Test data:** Unknown email, fictitious password.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the unknown email and fictitious password | |
| 2 | Click **Login** | `Invalid email or password` is visible; URL path remains `/auth/login` |

### TC03: Both mandatory fields empty
**AC:** AC3 | **Priority:** High

**Preconditions:** Common.

**Test data:** Email empty, password empty.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Leave both fields empty | |
| 2 | Click **Login** | `Email is required` and `Password is required` are visible; URL path remains `/auth/login` |

### TC04: Malformed email is rejected
**AC:** AC4 | **Priority:** Medium

**Preconditions:** Common.

**Test data:** Malformed email, fictitious password.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the malformed email and fictitious password | |
| 2 | Click **Login** | `Email format is invalid` is visible; URL path remains `/auth/login` |

### TC05: Authenticated customer logs out
**AC:** AC5 | **Priority:** High

**Preconditions:** Common; the test performs its own login with the valid account and confirms the user menu is visible.

**Test data:** Valid account.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Open the user menu and select **Sign out** | URL path is `/auth/login`; **Sign in** link is visible |
| 2 | Navigate directly to `/account` | Redirects to `/auth/login` |

### TC06: Valid-format email with empty password
**AC:** AC3 | **Priority:** High

**Preconditions:** Common.

**Test data:** Unknown email (valid format), password empty.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Enter the unknown email and leave the password empty | |
| 2 | Click **Login** | `Password is required` is visible; URL path remains `/auth/login` |

### TC07: Empty email with fictitious password
**AC:** AC3 | **Priority:** High

**Preconditions:** Common.

**Test data:** Email empty, fictitious password.

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Leave the email empty and enter the fictitious password | |
| 2 | Click **Login** | `Email is required` is visible; URL path remains `/auth/login` |

## 4. Traceability

| Acceptance criterion | Test cases |
|----------------------|------------|
| AC1: Valid login | TC01 |
| AC2: Invalid credentials | TC02 |
| AC3: Mandatory fields | TC03, TC06, TC07 |
| AC4: Email format | TC04 |
| AC5: Logout | TC05 |

## 5. Coverage limitations

**Accepted gap (human QA decision)**
- A wrong password for a registered account is not covered. TC02 uses an unknown email only.

**Not covered in the MVP**
- Whitespace-only input and further malformed email formats or boundaries
- Submission with the Enter key
- Session persistence after refresh, session expiry, Back button and multi-tab behavior
- Accessibility, including error announcement and the unlabeled button beside the password field
- Real Safari on macOS and iOS, mobile browsers, physical devices, and additional browser/OS combinations. Desktop Chromium, Firefox and WebKit were validated using Playwright on Windows 11.
- Security testing, including lockout and rate limiting, which needs separate authorization. Token invalidation after logout is covered functionally by API-03 only.

**Dependencies and risks**
- TC01 and TC05 depend on the shared public demo account.
- All scenarios depend on the availability of the public site, which may change without notice.

## 6. Execution Summary

Execution date: 2026-11-30

Environment: Windows 11, Playwright Test, TypeScript.
All functional runs used one worker and zero retries.

| Run | Browser | Passed | Failed | Duration |
|-----|---------|--------|--------|----------|
| #001 | Chromium | 6 | 1 | 24.5s |
| #002 | Chromium | 7 | 0 | 12.3s |
| #003 | Firefox | 7 | 0 | 17.5s |
| #004 | WebKit | 7 | 0 | 14.8s |
| Total | | 27 | 1 | 69.1s |

### Validation outcome

- All seven automated scenarios passed across all three browser engines in Runs #002–#004 (21/21).
- Historical functional pass rate: 96.4% (27/28).
- All five acceptance criteria are covered by the approved MVP scenarios, subject to the documented coverage limitations.
- No test code or assertions were changed between functional runs.

### Failure investigation

TC01 failed during Run #001. The failure was not reproduced during a controlled diagnostic run or subsequent functional runs.

Classification: intermittent failure, root cause unknown.
Investigation status: Open.

The diagnostic run is excluded from functional execution statistics.

### Evidence

- Run #001: `reports/run-001/test-results.json`
- Run #002: `reports/run-002/test-results.json`
- Run #003: `reports/run-003/test-results.json`
- Run #004: `reports/run-004/test-results.json`
- Investigation: `reports/run-001/failure-investigation.md`

Archived JSON copies were verified using SHA-256.

Reports are stored locally and excluded from Git.
Review all evidence for sensitive information before sharing.

### Conclusion

The approved UI automation MVP scenarios have been successfully validated across Chromium, Firefox and WebKit.

These results do not establish long-term stability, exhaustive coverage or the absence of application defects.

## 7. API test plan (MVP extension)

API base URL: `https://api.practicesoftwaretesting.com/`

Contracts and approved expectations: [requirements/customer-login.md](../requirements/customer-login.md), section 6. Observed error messages are MVP expectations, not official contractual requirements.

### 7.1 Preconditions

- The public API and demo account are available.
- Each test is independent and obtains its own token if it needs one. No token or state is shared between tests.
- Run with one worker and zero retries.

### 7.2 Test data

Uses the keys in section 2: valid account, unknown email, malformed email and fictitious password. "Empty" means an empty string (`""`) with the property present.

### 7.3 Test cases

| ID | Priority | AC | Preconditions and test data | Request | Expected status and body |
|----|----------|----|-----------------------------|---------|--------------------------|
| API-01 | High | AC1 | Valid account | `POST /users/login` | 200; `access_token` is a non-empty string; `token_type` is a string equal to `bearer` (case-insensitive); `expires_in` is a number greater than 0 |
| API-02 | High | AC1 | Own fresh token for the valid account | `GET /users/me` | 200; `email` matches the valid account |
| API-03 | High | AC5 | Own fresh token for the valid account | See steps below | See steps below |
| API-04 | High | AC2 | Unknown email, fictitious password | `POST /users/login` | 401; `error` is `Unauthorized`; no `access_token` |
| API-05 | High | AC1, AC5 (supporting) | No token | `GET /users/me` | 401; `message` is `Unauthorized`; no customer account data (verify that known customer fields such as `id`, `email`, `first_name`, `last_name`, `address`, `phone` and `dob` are absent; allow non-sensitive error metadata) |
| API-06 | High | AC3 | Email empty, password empty | `POST /users/login` | 401; `error` is `Invalid login request`; no `access_token` |
| API-07 | Medium | AC4 (partial) | Malformed email, fictitious password | `POST /users/login` | 401; `error` is `Unauthorized`; no `access_token` |
| API-08 | Medium | AC3 | Email empty, fictitious password | `POST /users/login` | 401; `error` is `Invalid login request`; no `access_token` |
| API-09 | Medium | AC3 | Unknown email, password empty | `POST /users/login` | 401; `error` is `Invalid login request`; no `access_token` |

**API-03 steps**

| Step | Action | Expected result |
|------|--------|-----------------|
| 1 | Start timing, then log in with the valid account | 200; token and `expires_in` received |
| 2 | `GET /users/me` with the token | 200; `email` matches the valid account |
| 3 | `GET /users/logout` with the same token | 200 |
| 4 | `GET /users/me` with the same token | 401; `message` is `Unauthorized`; no customer account data (apply the same checks as API-05) |
| 5 | Check the time from just before the step 1 request to receipt of the step 4 response | Elapsed time is below the `expires_in` value (seconds) from step 1, so expiry does not explain the 401 |

### 7.4 Safety and token handling

**Tokens and sensitive data**
- Keep tokens in memory only. Do not write them to files, storage state, environment dumps or source code.
- Do not log, attach or share tokens, authorization headers, passwords or request and response bodies.
- Disable traces and any other network capture for API tests.
- Reduce sensitive checks to booleans before asserting, so failure messages cannot show tokens, emails or response bodies. Use fixed, non-sensitive assertion messages.
- Sanitize request errors before they reach reports, because client error logs can include headers or request data.
- Review reports and diagnostic artifacts for sensitive data before sharing.

**Cleanup**
- API-01 and API-02 log out their own token after the test. API-03 attempts cleanup if it ends before a successful logout.
- If a negative test unexpectedly receives a token, attempt to log it out.
- A cleanup failure must not replace or mask the original test failure. Record it separately as a sanitized note.

**Restrictions**
- Do not send a wrong or empty password with the valid account's email.
- Do not attempt account lockout, rate limiting tests or destructive operations.

### 7.5 Traceability

| Acceptance criterion | API test cases | Coverage |
|----------------------|----------------|----------|
| AC1: Valid login | API-01, API-02; API-05 (supporting) | Login and authenticated access |
| AC2: Invalid credentials | API-04 | Unknown email only |
| AC3: Mandatory fields | API-06, API-08, API-09 | Empty strings only |
| AC4: Email format | API-07 | **Partial** |
| AC5: Logout | API-03; API-05 (supporting) | Logout and same-token reuse |

### 7.6 Manual observations

These were observed by the human QA Engineer. They are **not automated execution results** and are excluded from the statistics in section 6. Execution timestamps were not retained.

| Test | Observed result |
|------|-----------------|
| API-01 | 200; non-empty JWT; `token_type` `bearer`; `expires_in` 300 |
| API-02 | 200; customer information with matching email |
| API-03 | Login, authenticated access, logout and same-token reuse returned 200, 200, 200, 401. Human confirmed completion within one minute. The logout response text and the reuse response body were not recorded. |
| API-04 | 401; `{"error":"Unauthorized"}` |
| API-05 | 401; `{"message":"Unauthorized"}` |
| API-06 | 401; `{"error":"Invalid login request"}` |
| API-07 | 401; `{"error":"Unauthorized"}` |
| API-08 | 401; `{"error":"Invalid login request"}`; no access token |
| API-09 | 401; `{"error":"Invalid login request"}`; no access token |

The observed `expires_in` value of 300 is not asserted as a fixed value.

### 7.7 Coverage limitations

**Potential documentation discrepancy**
- The documented login error schema uses `message`; observed login errors use `error`. This is not a confirmed contract violation.

**Deferred (human QA decision)**
- API-10: login with both properties omitted
- API-11: `GET /users/me` with a fictitious invalid token
- API-12: `GET /users/logout` without a token

**Not covered**
- AC4: API-07 does not prove independent backend email-format validation, because an unknown email returns the same response.
- AC2: wrong password for a registered account
- Login responses 400, 403 and 423
- Single omitted properties, null or non-string values, whitespace and length boundaries
- Token expiry, tampering, multiple concurrent sessions and the effect of logout on other tokens
- `enabled` and `failed_login_attempts` in the `/users/me` response, which are not asserted

**Dependencies and risks**
- API-01 to API-03 depend on the shared public demo account.
- All API tests depend on the availability of the public API, which may change without notice.

### 7.8 Automated API execution summary

Execution date: 2026-12-03.

Environment: Windows 11, Playwright Test, TypeScript, one worker, zero retries, list reporter.

| Run | Passed | Failed | Pass rate | Duration |
|---|---:|---:|---:|---:|
| API Run 001 | 9 | 0 | 100% | 2.9s |

**Validation outcome**

- All nine approved API scenarios were implemented and passed.
- All five acceptance criteria are addressed within the approved MVP scope, with partial AC4 coverage.
- No cleanup warnings were observed.
- Four offline sensitive-data diagnostics produced the expected intentional failures, with no synthetic markers detected in the inspected output.
- Diagnostic results are excluded from functional execution statistics.
- The temporary diagnostic test file was removed.

**Evidence**

- `reports/api/run-001/last-run.json`
- `reports/api/run-001/execution-summary.md`
- `reports/api/customer-login-api-final-report.md`
- `reports/api/diagnostics/sensitive-data-leak.log`

The archived diagnostic log was verified against the original using SHA-256.

Reports are stored locally and excluded from Git. Review and sanitize evidence before external sharing.

**Conclusion**

The approved API automation MVP was successfully validated during Run 001. These results do not establish long-term stability, exhaustive coverage or complete security. The documented coverage and sensitive-data validation limitations remain applicable.
