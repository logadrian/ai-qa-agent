# AI QA Agent

## 1. Project Overview

An AI-assisted QA workflow built on Claude Code. The agent plans tests, writes Playwright automation, and analyzes results, while a human QA Engineer approves each critical step. A small local orchestrator records the workflow state and enforces those approvals.

The application under test is the public demo [Practice Software Testing (Toolshop)](https://practicesoftwaretesting.com/) and its [API](https://api.practicesoftwaretesting.com/).

| Status | Capabilities |
|--------|--------------|
| **Implemented** | Three QA skills; orchestrator with state machine, hash-bound approvals and execution manifests; Playwright UI and API suites; Playwright MCP configuration; GitHub Actions workflow for UI tests |
| **Validated** | Customer Login (UI and API) and Product Search (UI and API) test runs; one complete orchestrated workflow for Product Search; orchestrator component tests. See [Validation Results](#8-validation-results) |
| **Planned** | Not implemented. See [Future Improvements](#10-future-improvements) |

## 2. Technology Stack

| Area | Technology |
|------|------------|
| AI agent | Claude Code with project instructions and custom skills |
| Test automation | Playwright Test (`@playwright/test` ^1.65.1) |
| Browser exploration | Playwright MCP (`@playwright/mcp` ^0.0.86), isolated mode |
| Language | TypeScript |
| Orchestrator | Node.js, built-in modules and `node:test`, no runtime dependencies |
| CI | GitHub Actions |

## 3. Architecture

```mermaid
flowchart TD
    Human([Human QA Engineer])
    Agent["Claude Code agent<br/>CLAUDE.md + QA skills"]
    MCP[Playwright MCP]
    Orch["Orchestrator CLI<br/>state, approvals, manifest"]
    Docs[("requirements/<br/>test-plans/")]
    Tests[("tests/<br/>api-tests/")]
    PW[Playwright Test]
    App[["Toolshop UI and API"]]
    Reports[("reports/<br/>local, not in Git")]

    Human -- approves or rejects --> Orch
    Agent -- submits artifacts --> Orch
    Agent -- explores --> MCP
    MCP --> App
    Agent -- writes plans --> Docs
    Agent -- writes tests --> Tests
    Orch -- hashes and verifies --> Docs
    Orch -- hashes and verifies --> Tests
    Orch -- runs approved targets --> PW
    PW -- executes --> Tests
    PW --> App
    Orch -- records state and results --> Reports
    Agent -- writes QA report --> Reports
    Reports -- reviewed by --> Human
```

| Component | Responsibility |
|-----------|----------------|
| [`cli.ts`](orchestrator/cli.ts) | Commands, Playwright execution, result parsing |
| [`state-machine.ts`](orchestrator/state-machine.ts) | Allowed workflow transitions |
| [`approval-manager.ts`](orchestrator/approval-manager.ts) | Approval records and invalidation |
| [`execution-guard.ts`](orchestrator/execution-guard.ts) | Pre-execution checks, file manifest, host and import scans |
| [`artifact-hash.ts`](orchestrator/artifact-hash.ts) | Content hashing of approved artifacts |
| [`state-store.ts`](orchestrator/state-store.ts), [`state-validator.ts`](orchestrator/state-validator.ts) | Persistence and validation of workflow state |

Agent behavior rules are defined in [CLAUDE.md](CLAUDE.md).

## 4. QA Skills

| Skill | Purpose | Output |
|-------|---------|--------|
| [`qa-test-planning`](.claude/skills/qa-test-planning/SKILL.md) | Analyze requirements and risks, design scenarios | Test plan in `test-plans/` |
| [`qa-test-automation`](.claude/skills/qa-test-automation/SKILL.md) | Propose, implement and run approved scenarios | Proposal, Playwright tests, recorded run |
| [`qa-failure-analysis`](.claude/skills/qa-failure-analysis/SKILL.md) | Investigate results using sanitized evidence | QA report in `reports/` |

## 5. Workflow and Human Approval Gates

```mermaid
flowchart LR
    P[Test plan] --> G1{Gate 1<br/>Plan}
    G1 --> I[Implementation<br/>proposal]
    I --> G2{Gate 2<br/>Implementation}
    G2 --> C[Write tests]
    C --> G3{Gate 3<br/>Execution}
    G3 --> R[Run]
    R --> A[Analysis<br/>and report]
    A --> G4{Gate 4<br/>Report review}
    G4 --> D[Completed]
    A -. rerun .-> G3
    G4 -. rejected .-> A
```

| Gate | The human approves | Effect |
|------|--------------------|--------|
| 1. Test plan | Scenarios and expected results | Allows an implementation proposal |
| 2. Implementation | Proposed code changes | Allows writing tests |
| 3. Execution | Suite, targets and hashed files | Allows exactly one run |
| 4. Report review | The QA report and latest recorded result | Completes the workflow |

- Approval is interactive: the human enters a name and a confirmation code derived from the artifact hash.
- Gates 1 to 3 are bound to content hashes. Changing an approved artifact invalidates that approval and those that depend on it.
- A rerun needs a new execution approval. Nothing is retried automatically by the orchestrator.
- If test counts cannot be read from reporter output, the workflow is marked `FAILED`. Counts are never inferred from the exit code.

## 6. Project Structure

```text
.
├── .claude/              # QA skills and permission settings
├── .github/workflows/    # CI for UI tests
├── api-tests/            # API tests (auth, product-search)
├── orchestrator/         # Workflow CLI and its component tests
├── requirements/         # Feature requirements
├── test-plans/           # Test plans and implementation proposals
├── tests/                # UI tests (auth, product-search)
├── reports/              # Generated evidence and workflow state (ignored by Git)
├── .mcp.json             # Playwright MCP server
├── playwright.config.ts      # UI: Chromium, Firefox, WebKit
├── playwright.api.config.ts  # API: one worker, no retries, tracing off
├── CLAUDE.md             # Agent instructions
└── README.md             # Project documentation
```

## 7. Setup and Usage

### Prerequisites

- Node.js with native TypeScript execution and `import.meta.main` support (developed on Node 24)
- Claude Code, for the agent workflow
- Network access to the application under test
- The committed [`.mcp.json`](.mcp.json) starts Playwright MCP through `cmd`, so it is Windows-specific

### Install

Commands are for Windows PowerShell.

```powershell
npm.cmd ci
npx.cmd playwright install
```

### Run an agent workflow

Open the project in Claude Code and start with the planning skill, for example:

```text
/qa-test-planning Plan UI and API tests based on requirements/product-search.md
```

The agent follows the skills and stops at each gate. The underlying commands are:

```powershell
node orchestrator/cli.ts init                                  # prints the workflow ID
node orchestrator/cli.ts submit <id> plan test-plans/<file>.md
node orchestrator/cli.ts approve <id>                          # human, interactive terminal
node orchestrator/cli.ts submit <id> proposal test-plans/<file>.md
node orchestrator/cli.ts approve <id>                          # human
# implement the approved tests
node orchestrator/cli.ts submit <id> execution <ui|api> [targets]
node orchestrator/cli.ts approve <id>                          # human
node orchestrator/cli.ts run <id>
node orchestrator/cli.ts submit <id> report reports/<file>.md
node orchestrator/cli.ts approve <id>                          # human
```

Other commands: `status <id>`, `reject <id>`, `rerun <id>`. One run covers one suite (`ui` or `api`).

### Orchestrator component tests

```powershell
npm.cmd run test:orchestrator
```

## 8. Validation Results

These are historical results from specific dates against a shared public demo, not a statement about current behavior. The source reports are kept locally under `reports/` and are not part of the repository.

### Customer Login

Run before the orchestrator was introduced. [Requirements](requirements/customer-login.md) · [Test plan](test-plans/customer-login.md)

| Suite | Date | Scope | Result |
|-------|------|-------|--------|
| UI, all functional runs | 2026-11-30 | TC01–TC07, 28 executions | 27 passed, 1 failed |
| UI, final cross-browser runs (subset of the above) | 2026-11-30 | Chromium, Firefox, WebKit | 21 of 21 passed |
| API | 2026-12-03 | API-01 to API-09 | 9 of 9 passed |

- The one failure (TC01, first Chromium run) was not reproduced and its **root cause is unknown**. It is classified neither as an application defect nor as confirmed flakiness.
- API coverage of email format validation (AC4) is partial.
- API results rest on manually transcribed terminal output.

### Product Search

Run through the orchestrator on 2026-12-09. [Requirements](requirements/product-search.md) · [Test plan](test-plans/product-search.md) · [Implementation proposal](test-plans/product-search-implementation.md)

| Suite | Scenarios | Executions | Passed | Failed |
|-------|-----------|------------|--------|--------|
| UI (3 browsers) | UI-01 to UI-08 | 36 | 33 | 3 |
| API | API-01 to API-06 | 12 | 12 | 0 |
| **Total** | 14 | **48** | **45** | **3** |

All three failures are UI-05 (whitespace-only query), one per browser: the query is sent and the result list is emptied. This is a **suspected defect (D-01, proposed severity Minor), pending Product Owner confirmation**. The expected behavior is a provisional QA decision, and the assertion was deliberately kept unchanged.

### Orchestrator component tests

Independently executed on 2026-12-11: **32 passed, 0 failed, 0 skipped** (duration 1418.4848 ms). The tests cover state transitions, approval validity and invalidation, artifact integrity, state persistence and validation, target and command restrictions, and result parsing.

### Demonstrated end-to-end workflow

The Product Search workflow reached `COMPLETED` and demonstrated:

- Human approval of the plan, the implementation and each execution
- Revision of the implementation proposal after code review, followed by a fresh approval
- Separate approved UI and API runs, each with its own recorded result
- A failing run carried through analysis to a reviewed report

No productivity or time-saving effect was measured.

## 9. Safety Controls and Limitations

### Controls

- Approval gates with content hashes, re-verified before and after each run
- A manifest of test files and configuration; changed, added or removed files invalidate execution approval
- Static checks limiting test URLs to the two authorized hosts and relative imports to the test directories
- Execution refused when debug logging variables are set; variables that could override a run are removed
- API tests run with traces, screenshots and video off, sanitized request errors, in-memory tokens and logout cleanup
- Claude Code permission rules that prompt before approval and test execution commands and deny edits to workflow state

### Limitations

**These are local guardrails, not a security boundary.** Anyone with shell or file access under the same user can bypass them. The full list is in [CLAUDE.md](CLAUDE.md#limitations). In summary:

- State, approvals and results are unsigned, and approver names are self-declared
- Playwright can be run outside the orchestrator, including by CI
- URL and import checks are static text scans
- Reports are not automatically checked against recorded results
- An interrupted run cannot be resumed

Testing limitations:

- Many expected results are human-approved or provisional, not official product requirements
- The demo site and its demo account are shared and can change without notice
- Performance, accessibility and security testing are not covered
- Leak protection for API tests was checked only for a limited scenario set and the `list` reporter

Use only against applications you are authorized to test, and review all evidence for sensitive data before sharing it.

## 10. Future Improvements

Proposed, **not implemented**. Each requires human approval.

**Open QA questions**
- Confirm or reject FR-09 and D-01 with a Product Owner
- Decide expected behavior for a missing, empty or whitespace-only API search query, and for mid-word matching
- Investigate the Customer Login TC01 failure if it recurs

**Coverage**
- Search result pagination
- Wrong password for a registered account, and the deferred API-10 to API-12 login scenarios
- A dedicated test account instead of the shared one

**Tooling**
- A sanitized machine-readable report for API runs
- Review of CI: it runs only the UI suite, with retries and report upload, outside the approval gates, and would fail while the D-01 behavior persists
- Run the orchestrator component tests in CI
- A cross-platform Playwright MCP configuration
