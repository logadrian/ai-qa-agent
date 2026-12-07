---
name: qa-test-automation
description: Implement and execute approved Playwright UI
  and API test scenarios using existing project conventions
  and deterministic safety controls.
---

# QA Test Automation

## Workflow

1. Verify that the current test plan has explicit human approval.
   If approval is missing, unclear, or no longer valid,
   stop immediately and request approval.
   Do not inspect additional project files, modify files,
   or execute tests before this gate is satisfied.
2. Review existing tests, helpers, fixtures, and configurations.
3. Identify reusable components and coverage gaps.
4. Present proposed implementation changes.
5. Wait for explicit human approval before modifying files.
6. Implement maintainable tests with meaningful assertions.
7. Request human approval before test execution.
8. Execute the approved tests using the appropriate configuration.
9. Report actual results and available evidence.

## UI Testing

- Test directory: `tests/`.
- Configuration: `playwright.config.ts`.
- Execution: `npx.cmd playwright test`.
- Reuse existing test data and helpers.
- Prefer resilient locators and web-first assertions.

## API Testing

- Test directory: `api-tests/`.
- Configuration: `playwright.api.config.ts`.
- Execution: `npm.cmd run test:api`.
- Reuse existing API clients and fixtures.
- Preserve environment safety checks and session cleanup.
- Keep API results separate from UI reports.

## Test Reliability and Isolation

- Avoid hardcoded waits such as `page.waitForTimeout()`.
- Use condition-based waits and web-first assertions.
- Keep tests independent of execution order.
- Isolate browser state and server-side test data where possible.
- Reuse approved fixtures and preserve cleanup mechanisms.
- Report isolation limitations in shared environments.
- Do not create, modify, or delete unauthorized test data.

## Completion Criteria

- Maintain traceability to approved test scenarios.
- Preserve existing safety controls.
- Report passed, failed, and skipped tests accurately.
- Identify unimplemented or unexecuted scenarios.
- Refer failures to the failure analysis workflow.
- Never automatically repair failing tests.