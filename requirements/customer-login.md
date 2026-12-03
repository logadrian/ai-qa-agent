# Requirement: Customer Login

- **Application under test:** Practice Software Testing (Toolshop)
- **Base URL:** https://practicesoftwaretesting.com/

## 1. Original requirements

### User story

As a registered customer,
I want to log in using my email address and password,
so that I can access my account.

### Acceptance criteria

- **AC1:** A registered customer can log in using valid credentials.
- **AC2:** Invalid credentials must result in an error message.
- **AC3:** Email and password are mandatory fields.
- **AC4:** The email address must have a valid format.
- **AC5:** An authenticated customer can log out.

## 2. Scope (demo MVP)

**In scope**
- Login with email and password through the web UI
- Invalid credentials (unknown email)
- Mandatory field validation
- Email format validation
- Logout and access to `/account` after logout
- Functional API testing of login, authenticated customer access and logout, including token invalidation after logout (human-approved scope extension, see section 6)

**Out of scope**
- Registration
- Password recovery
- Social login
- Security testing, including lockout and rate limiting. Token invalidation is in scope only as the functional logout check described in section 6.

## 3. Human-approved expected results (derived from exploration)

These are **not official requirements**. They record behavior observed during exploration on 2026-11-29, which the human QA Engineer approved as expected results for this demo MVP.

| AC | Condition | Approved expected result |
|----|-----------|--------------------------|
| AC1 | Valid login | URL path is `/account`; heading `My account` is visible; user menu is visible |
| AC2 | Invalid credentials | `Invalid email or password` is visible |
| AC3 | Email empty | `Email is required` is visible |
| AC3 | Password empty | `Password is required` is visible |
| AC4 | Malformed email | `Email format is invalid` is visible |
| AC2–AC4 | Any negative scenario | URL path remains `/auth/login` |
| AC5 | Logout | URL path is `/auth/login`; **Sign in** link is visible |
| AC5 | Access `/account` after logout | Redirects to `/auth/login` |

## 4. Assumptions (not confirmed)

1. Registration is outside this story, and test accounts already exist.
2. "Customer" excludes admin and other roles.
3. UI scenarios test login through the web UI. The earlier assumption that login is not tested as a standalone API is superseded by the approved API scope in section 6.
4. The public demo account stays available with unchanged credentials. The site is shared, so others may affect it.

## 5. Open items

The following are undefined by the original requirements:

- Failed-attempt limits and lockout behavior
- Whether a wrong password for a registered email shows the same message as an unknown email
- The definition of a valid email format
- Session expiry, persistence, Back button and multi-tab behavior
- Accessibility, browser support and localization requirements

## 6. API scope (human-approved MVP extension)

- **API base URL:** https://api.practicesoftwaretesting.com/
- **Test plan:** [test-plans/customer-login.md](../test-plans/customer-login.md), API-01 to API-09

### 6.1 Documented API contracts

| Endpoint | Contract | Documented responses |
|----------|----------|----------------------|
| `POST /users/login` | `email` and `password` are required strings. Success body: `access_token` (string), `token_type` (string), `expires_in` (number) | 200, 400, 401, 403, 423 |
| `GET /users/me` | Bearer authentication | 200, 401 |
| `GET /users/logout` | Invalidates the token | 200, 400, 401 |

Swagger examples are not fixed requirements.

### 6.2 Human-approved expected results (derived from manual observation)

These are **not official contractual requirements**. The human QA Engineer approved the observed error messages as expectations for this MVP.

| AC | Condition | Approved expected result |
|----|-----------|--------------------------|
| AC1 | Valid login | 200; non-empty `access_token`; `token_type` equals `bearer`, compared case-insensitively; `expires_in` is a number greater than 0 |
| AC1 | `GET /users/me` with a valid token | 200; `email` matches the account used to log in |
| AC1, AC5 (supporting) | `GET /users/me` without a token | 401; `message` is `Unauthorized`; no customer account data |
| AC2 | Unknown email | 401; `error` is `Unauthorized`; no access token |
| AC3 | Email and/or password empty | 401; `error` is `Invalid login request`; no access token |
| AC4 (partial) | Malformed email | 401; `error` is `Unauthorized`; no access token |
| AC5 | Logout, then reuse of the same token within its declared lifetime | Logout returns 200; reuse returns 401 with `message` `Unauthorized` |

The `message` value for a reused token was not recorded during manual testing. It is a human-required expectation.

### 6.3 Potential documentation discrepancy

The documented login error schema uses `message`, but the observed login error responses use `error`. This is a potential documentation discrepancy, not a confirmed contract violation.

The `/users/me` response observed manually omits `enabled` and `failed_login_attempts`. Neither field is explicitly required, so neither is asserted.

### 6.4 API open items

- Which conditions produce 400 and 403 on login
- Whether the backend validates email format independently of credential checks
- Expected behavior for omitted, null or non-string login properties
- Expected behavior for `GET /users/me` with an invalid token and for logout without a token
- Exact logout response body
