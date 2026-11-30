# OrangeHRM AI Agent Architecture

## Target architecture

```text
Playwright tests + POM + existing accessibility utilities
                       |
          Playwright reporters / artifacts
                       |
          Sanitized evidence collector
                       |
              AI orchestration service
              /          |            \
       Failure analysis  A11y analysis  Locator repair (later)
              |          |            |
              +----- Provider interface -----+
                           |
                    OpenAI adapter
                           |
                Structured AI recommendations
                           |
            JSON/Markdown + Allure evidence
                           |
               Validation and human review
                           |
             Approved repair-memory records
```

## Boundaries

- Playwright remains the deterministic executor and source of test status.
- The AI analyzes evidence; it does not override assertions or test status.
- Accessibility scan results remain the source of truth for detected axe violations. AI may group/explain/prioritize them, not invent detections.
- AI is non-gating by default. API errors must not change the functional test exit code.
- Locator repair will be introduced only after an isolated worktree/branch, bounded patch format, and independent regression validation exist.
- The initial evidence reporter intentionally does not capture page DOM, screenshots, traces, credentials, or employee data for external transmission.

## Phase roadmap

1. Foundation: configuration, OpenAI adapter, evidence reporter, structured failure analysis, Allure reporter.
2. Accessibility analysis: read existing JSON summaries, preserve finding IDs/nodes, group by behavior, never replace source findings.
3. Behavioral memory: record sanitized page observations and validated/rejected repair outcomes.
4. Locator assistance: inspect current DOM/accessibility snapshot on a failed locator and return a proposal, not a live code edit.
5. Controlled self-healing: generate a patch in a disposable worktree, run the original test and targeted regression, require approval before merge.
6. Optional MCP: add only if the agent needs a reusable browser-tool interface beyond direct Playwright integration.

## Allure Report Agent Mode

Allure Agent Mode is a reporting/evidence interface for a coding agent. It is not itself the model, not a browser MCP server, and not an automatic self-healing engine.

Requirements: Allure Report 3.12.0+ with Agent Mode support, Allure results emitted by the test adapter, and an AI coding agent that can execute commands and inspect generated files. Verify the local CLI with:

```bash
allure --version
allure agent --help
allure agent capabilities --json
```

Run a focused scope:

```bash
allure agent -- npm test -- tests/login.spec.js
```

Inspect existing results:

```bash
allure agent inspect allure-results --output agent-output-<run-id>
```

Use a unique output directory per run. Keep `allure-results`, human HTML report output, and Agent Mode output separate.

## CI integration policy

- Run the normal Playwright test command as usual.
- Always upload Playwright and Allure results even if tests fail.
- Run AI analysis in a separate `if: always()` step after evidence is available.
- Do not expose the API key to untrusted pull-request code from forks.
- Do not fail the functional test job due only to an AI timeout, quota issue, malformed response, or accessibility findings.
- Keep any actual functional test failure gating according to the existing Playwright policy.
