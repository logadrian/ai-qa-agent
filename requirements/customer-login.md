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

**Out of scope**
- Registration
- Password recovery
- Social login
- Security testing, including lockout, rate limiting and token invalidation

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
3. Login is tested through the web UI, not as a standalone API.
4. The public demo account stays available with unchanged credentials. The site is shared, so others may affect it.

## 5. Open items

The following are undefined by the original requirements:

- Failed-attempt limits and lockout behavior
- Whether a wrong password for a registered email shows the same message as an unknown email
- The definition of a valid email format
- Session expiry, persistence, Back button and multi-tab behavior
- Accessibility, browser support and localization requirements
