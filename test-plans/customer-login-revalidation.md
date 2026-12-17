# Implementation Proposal: Customer Login UI Revalidation

- **Workflow:** `795f91ae-9c3c-4b1e-9a06-3a44cdd23e15`
- **Approved plan:** [customer-login.md](customer-login.md) (TC01–TC07, section 3)
- **Type:** Revalidation only. No code, test data or configuration is created or modified. Nothing is executed.

## 1. Scope

Re-run the existing, already implemented UI tests for TC01–TC07 and record the result in the orchestrator. The API suite (`api-tests/auth`) is out of scope.

**Files created or modified:** none, except this proposal.

## 2. Review of existing tests against the approved plan

| Scenario | Implemented in | Matches plan |
|----------|----------------|--------------|
| TC01 | `tests/auth/customer-login.authenticated.spec.ts` | Yes: URL `/account`, `My account` h1, `nav-menu` visible |
| TC02 | `tests/auth/customer-login.spec.ts` | Yes: unknown email, error text, URL `/auth/login` |
| TC03 | same | Yes: both required messages, URL unchanged |
| TC04 | same | Yes: `Email format is invalid`, URL unchanged |
| TC05 | `customer-login.authenticated.spec.ts` | Yes: own login, sign out, `nav-sign-in` visible, `/account` redirects to `/auth/login` |
| TC06 | `customer-login.spec.ts` | Yes: `Password is required`, URL unchanged |
| TC07 | same | Yes: `Email is required`, URL unchanged |

- Helpers and data (`login.helpers.ts`, `login.data.ts`) are reused as they are: public demo credentials only, relative URLs, `data-test` locators, web-first assertions, no hardcoded waits.
- Every test starts from a new browser context and does not depend on another test.
- The authenticated spec disables trace, screenshot and video for the file, so credentials and tokens are not captured. The negative spec follows `playwright.config.ts` (`retain-on-failure`); it uses only fictitious data.
- No coverage gap is addressed. The gaps in plan section 5 stay as they are, including the accepted wrong-password gap.

## 3. Proposed execution (after approvals)

```
submit <id> execution ui tests/auth
```

`tests/auth` contains only the two login specs. `tests/product-search` and `tests/diagnostics` are not targeted.

| Item | Value |
|------|-------|
| Tests | 7 (5 in the negative spec, 2 in the authenticated spec) |
| Projects | Chromium, Firefox, WebKit, as configured |
| Executions | 21 |
| Config | `playwright.config.ts`, unchanged |

## 4. Differences from earlier runs (to be reviewed at the execution gate)

- Plan section 6 states that earlier functional runs used one worker and zero retries, one browser per run. `playwright.config.ts` is unchanged and sets `fullyParallel: true` with default workers and no retries outside CI. This run therefore follows the configured behavior and will not match the earlier one-worker setup. I will not override workers or retries.
- All three browsers run in a single workflow run, unlike the per-browser Runs #002–#004.
- TC01 and TC05 share the public demo account, and parallel execution may increase interference. The intermittent TC01 failure from Run #001 (root cause unknown, investigation open) could recur. A repeat failure would be reported as it is, without automatic rerun or any change to assertions.

## 5. Safety

- Only `https://practicesoftwaretesting.com/` is used, with public demo credentials and fictitious data.
- No destructive actions, security tests, or data changes beyond signing in and out.
- Reports are reviewed for sensitive data before sharing.
- Results are taken only from what the orchestrator records. Passed, failed and skipped counts will be reported from that record.

## 6. Next steps

1. Human approval of this proposal (implementation approval).
2. `submit <id> execution ui tests/auth`, then human execution approval.
3. `run <id>`.
4. On any failure, hand over to `qa-failure-analysis`. No automatic repair or retry.
