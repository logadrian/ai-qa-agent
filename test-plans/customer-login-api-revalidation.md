# Implementation Proposal: Customer Login API Revalidation

- **Workflow:** `87f54a64-965c-406d-a797-f03ab4ea3d7b`
- **Approved plan:** [customer-login.md](customer-login.md), section 7 (API-01 to API-09)
- **Type:** Revalidation only. No test code, test data, requirements or configuration is created or modified. Nothing is executed.

## 1. Files reviewed

| File | Role |
|------|------|
| `api-tests/auth/customer-login.api.spec.ts` | The 9 scenarios (157 lines) |
| `api-tests/auth/api.client.ts` | Request helpers, response sanitizing, debug environment guard |
| `api-tests/auth/api.fixtures.ts` | `api` fixture: own context and token registry, cleanup |
| `api-tests/auth/api.data.ts` | Expected messages, customer field list |
| `tests/auth/login.data.ts` | Shared demo data (reused by import) |
| `playwright.api.config.ts` | API configuration |

Files created or modified: none, except this proposal.

## 2. Traceability and assertions

| ID | Implemented as | Assertions in code | Matches plan |
|----|----------------|--------------------|--------------|
| API-01 | Spec, `API-01` | Login 200; `access_token` non-empty string; `token_type` is `bearer` (case-insensitive); `expires_in` finite number above 0 | Yes |
| API-02 | Spec, `API-02` | Own token; `GET /users/me` 200; `email` matches the valid account | Yes |
| API-03 | Spec, `API-03` | Login; me 200; logout 200; same token on me gives 401, `message` is `Unauthorized`, no customer fields; elapsed time (monotonic) is below `expires_in` | Yes: all five steps |
| API-04 | Table-driven loop | 401; `error` is `Unauthorized`; no `access_token` | Yes |
| API-05 | Spec, `API-05` | No token; 401; `message` is `Unauthorized`; none of `id, email, first_name, last_name, address, phone, dob` anywhere in the body | Yes |
| API-06 | Loop | Both empty; 401; `error` is `Invalid login request`; no `access_token` | Yes |
| API-07 | Loop | Malformed email; 401; `error` is `Unauthorized`; no `access_token` | Yes |
| API-08 | Loop | Empty email, fictitious password; same expectations as API-06 | Yes |
| API-09 | Loop | Unknown email, empty password; same expectations as API-06 | Yes |

- Absence checks use `isObjectWithoutKeys`, which fails when the body is not an object, so they cannot pass vacuously.
- Each assertion carries a fixed message, so a failure does not print values.
- The 9 scenarios are not weakened or skipped. There is no `skip`, `fixme` or `fail`.

## 3. Token and credential handling

- Tokens stay in memory only (fixture `Set`, local variables). Nothing is written to files, storage state or environment.
- The demo credentials are public values from `tests/auth/login.data.ts`, imported as they are. No real credentials are used.
- Sensitive values are reduced to booleans before asserting. Only numeric status codes are compared directly.
- The valid account's email is never combined with a wrong or empty password (a comment in the spec states the rule, and the data table respects it).

## 4. Test data and cleanup

- No server-side data is created, changed or deleted. The only state is the login sessions, and each test gets its own request context and token registry.
- A token is registered as soon as login returns one, including an unexpected token in a negative test.
- Cleanup in the fixture `finally` block logs out each remaining token. API-03 removes its token on a successful explicit logout, so it is not logged out twice.
- A cleanup failure never throws. It adds a `cleanup-warning` annotation with fixed text and a console warning, so the original test failure is not masked. Plan section 7.4 describes this behavior.
- API-02 does not call logout inside the test. Its token is closed by the fixture cleanup, which satisfies the plan's cleanup rule.

## 5. API safety controls

| Control | Where | Status |
|---------|-------|--------|
| Debug logging guard (`DEBUG` matching `pw` or `*`, `PWDEBUG`, `NODE_DEBUG`) | `assertSafeEnvironment`, called by the config and each fixture | Present. At the time of review none of these variables is set in this shell. |
| Trace, screenshot, video off | `playwright.api.config.ts`; the fixture also throws if `trace !== 'off'` | Present |
| Reporter | `list` only, so no HTML or JSON report holds API data | Present |
| Workers, retries | `workers: 1`, `retries: 0`, `fullyParallel: false`, `forbidOnly` | Present. Not overridden. |
| Request settings | 10 s timeout, `maxRedirects: 0`, so credentials are not forwarded | Present |
| Error sanitizing | Request errors are replaced by a fixed message without `cause`; JSON parse errors are dropped; response disposal failures are swallowed | Present |
| Host | `baseURL` is `https://api.practicesoftwaretesting.com/` only | Present |
| Destructive actions, lockout, rate limiting | None attempted | Compliant |

## 6. Execution scope and configuration

```
submit <id> execution api api-tests/auth
```

| Item | Value |
|------|-------|
| Target | `api-tests/auth`, which holds one spec, `customer-login.api.spec.ts` |
| Tests | 9 |
| Project | `api` (single) |
| Executions | 9 |
| Config | `playwright.api.config.ts`, unchanged; no CLI overrides |

`api-tests/product-search` and `api-tests/diagnostics` are not targeted. Results will be reported only from what the orchestrator records, kept separate from UI reports.

## 7. Known limitations

- **Plan gaps stay as they are:** AC2 wrong password for a registered account (accepted); AC4 only partially covered, because API-07 returns the same response as an unknown email; deferred API-10 to API-12; response codes 400, 403 and 423; token expiry, tampering and concurrent sessions are not covered.
- **Possible documentation discrepancy:** login errors use `error` while the documented schema uses `message`. This is not a confirmed contract violation.
- **Shared dependencies:** API-01 to API-03 depend on the shared public demo account and on the availability of the public API. Parallel use of the account by others cannot be excluded.
- **API-03 timing:** `expires_in` is assumed to be in seconds, an observation and not a documented guarantee. The earlier observed value was 300.
- **Reporter limit:** the `list` reporter prints test titles and fixed assertion messages. The offline leak check from API Run 001 was a one-time check and is not repeated by this run. Output should be reviewed before it is shared.
- **Static checks only:** the orchestrator's target and import checks are static scans. They do not detect URLs built at runtime.
- **Run history:** API Run 001 (2026-12-03) recorded 9 of 9 passed. A pass in this run would not prove stability over time.

## 8. Next steps

1. Human approval of this proposal (implementation approval).
2. `submit <id> execution api api-tests/auth`, then execution approval, then `run <id>`.
3. Report only the recorded results. On any failure, use `qa-failure-analysis` with sanitized evidence, with no automatic rerun or repair.
