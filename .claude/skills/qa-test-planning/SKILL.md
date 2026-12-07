---
name: qa-test-planning
description: Analyze software requirements, identify risks,
  and design evidence-based test scenarios for UI and API testing.
---

# QA Test Planning

## Workflow

1. Analyze requirements and acceptance criteria.
2. Identify ambiguities, missing information, and risks.
3. Request clarification if requirements are ambiguous.
4. Identify relevant UI and API test coverage.
5. Design positive, negative, and boundary scenarios.
6. Define expected results based on confirmed requirements.
7. Prioritize scenarios based on risk.
8. Save the plan under `test-plans/`, then run
   `node orchestrator/cli.ts init` (new workflow only) and
   `node orchestrator/cli.ts submit <id> plan <file>`.
9. Present the plan and ask the human to run
   `node orchestrator/cli.ts approve <id>` in their own terminal.

## Requirements and Test Oracles

- Distinguish explicit requirements from inferred requirements.
- Mark scenarios based on unconfirmed requirements as conditional.
- Identify the source or mechanism used to determine
  whether each expected result is correct.
- Use confirmed requirements, acceptance criteria,
  or approved API contracts as test oracles.
- Request clarification when a reliable test oracle
  is unavailable.

## Output Format

For each test scenario, provide:

- Test Case ID
- Requirement Reference
- Title
- Test Type (UI or API)
- Priority
- Preconditions
- Test Steps
- Expected Results

## Completion Criteria

- Cover all relevant confirmed requirements.
- Identify assumptions and coverage gaps.
- Stop and wait for explicit human approval.
- Do not create or modify automated tests.