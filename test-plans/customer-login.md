# Test Plan: Customer Login (MVP)

| Item | Status |
|------|--------|
| Approval | **Human-approved** (TC01–TC07 and priorities) |
| Automation | **Automated** (7/7 test scenarios implemented in Playwright with TypeScript) |
| Formal execution | **Executed** (28 test executions: 27 passed, 1 failed) |
| Cross-browser validation | **Completed** (21/21 passed across Chromium, Firefox and WebKit in Runs #002–#004) |
| Failure investigation | **Open** (Run #001, TC01: intermittent failure, root cause unknown) |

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
- Security testing, including lockout, rate limiting and token invalidation, which needs separate authorization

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
