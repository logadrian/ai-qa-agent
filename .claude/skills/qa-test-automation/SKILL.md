---
name: qa-test-automation
description: Implement and execute approved Playwright UI
  and API test scenarios using existing project conventions
  and deterministic safety controls.
---

# QA Test Automation

## Workflow

Run commands as `node orchestrator/cli.ts <command>`.
Approvals are run by the human in their own terminal, never by you.

1. Run `status <id>`. Unless it lists a valid `testPlan` approval,
   stop immediately and request approval. Do not inspect additional
   project files, modify files, or execute tests before this gate
   is satisfied.
2. Review existing tests, helpers, fixtures, and configurations.
3. Identify reusable components and coverage gaps.
4. Save the proposed changes under `test-plans/` and run
   `submit <id> proposal <file>`.
5. Wait until `status` shows `IMPLEMENTING` before modifying files.
6. Implement maintainable tests with meaningful assertions.
7. Run `submit <id> execution <ui|api> [targets]` and request
   execution approval. One workflow run covers one suite.
8. Run `run <id>`. Do not call Playwright directly.
9. Report the recorded results and available evidence.

## UI Testing

- Test directory: `tests/`.
- Configuration: `playwright.config.ts`.
- Execution: `submit <id> execution ui tests/<feature>`.
- Reuse existing test data and helpers.
- Prefer resilient locators and web-first assertions.

## API Testing

- Test directory: `api-tests/`.
- Configuration: `playwright.api.config.ts`.
- Execution: `submit <id> execution api api-tests/<feature>`.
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