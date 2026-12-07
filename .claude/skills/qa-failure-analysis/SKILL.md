---
name: qa-failure-analysis
description: Analyze UI and API test results, investigate
  failures using sanitized evidence, and produce structured
  QA reports without automatically modifying tests.
---

# QA Failure Analysis

## Workflow

1. Review the results recorded by `node orchestrator/cli.ts status <id>`
   and `reports/workflows/<id>/run-<n>/`. If counts are unavailable,
   say so; never infer them from the exit code.
2. Identify failed, skipped, and incomplete tests.
3. Inspect relevant and authorized evidence.
4. Distinguish observed facts from assumptions.
5. Identify potential root causes.
6. Classify failures based on available evidence.
7. Recommend the next investigation or corrective action.
8. Save the report under `reports/`, run
   `node orchestrator/cli.ts submit <id> report <file>`, and present
   findings for human review. The human approves or rejects it.

## Failure Classification

- Application defect
- Test implementation issue
- Test data issue
- Environment or infrastructure issue
- Requirements ambiguity
- Inconclusive

## Evidence and Safety

- Use existing evidence before requesting additional investigation.
- Inspect only relevant files and artifacts.
- Use sanitized evidence for API failure analysis.
- Never expose credentials, tokens, or sensitive response data.
- Never bypass existing safety controls.
- Request explicit human approval before rerunning tests: use
  `rerun <id>`, then wait for a fresh execution approval.
- Do not create or modify automated tests.

## Output Format

- Test Case ID
- Execution Status
- Observed Failure
- Available Evidence
- Failure Classification
- Potential Root Cause
- Confidence Level (High, Medium, or Low)
- Recommended Next Action

## Completion Criteria

- Support conclusions with available evidence.
- Clearly identify missing or insufficient evidence.
- Never classify an unconfirmed failure as a confirmed defect.
- Never weaken assertions to make tests pass.
- Never automatically repair failing tests.
- Stop and wait for human review.