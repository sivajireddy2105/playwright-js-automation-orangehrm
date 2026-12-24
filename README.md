# OrangeHRM Test Automation Framework

A JavaScript-based end-to-end test automation framework built with **Playwright**, following the **Page Object Model (POM)**. The project combines functional automation, cross-browser execution, accessibility analysis, API validation, CI automation and optional AI-assisted failure diagnostics.

[![Playwright](https://img.shields.io/badge/Playwright-1.62.1-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/) [![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript) [![axe-core](https://img.shields.io/badge/Accessibility-axe--core-6B46C1)](https://github.com/dequelabs/axe-core) [![GitHub Actions](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](https://github.com/features/actions) [![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

## Project Overview

The framework targets **OrangeHRM 5.9.1** and automates key workflows across Authentication, PIM, Leave Management, User Management and Recruitment-related employee lifecycle scenarios.

It is designed to demonstrate maintainable test organisation, reusable page interactions, cross-browser execution, accessibility finding analysis and repeatable CI execution. Playwright assertions determine test outcomes; AI-generated diagnostics are advisory and do not change pass/fail status.

## Key Capabilities

| Area | Implementation |
|---|---|
| Functional UI automation | Authentication, PIM, Leave, User Management and employee lifecycle workflows |
| Framework design | Page Object Model, reusable page methods and shared utilities |
| Cross-browser testing | Chromium, Firefox and WebKit |
| API validation | Leave API helper tests and application integration tests |
| Accessibility testing | axe-core scans across selected OrangeHRM pages |
| Accessibility analysis | Baseline comparison, finding history, triage and summaries |
| AI-assisted diagnostics | Structured analysis of sanitized Playwright failure evidence |
| Evidence security | Diagnostic sanitization, payload allow-listing and security tests |
| Reporting | Playwright HTML reports, Allure results and diagnostic artifacts |
| CI environment | GitHub Actions with isolated Docker-based OrangeHRM and MySQL provisioning |

## Technology Stack

- **Language and runtime:** JavaScript, Node.js, npm
- **Automation:** Playwright Test, Page Object Model
- **Accessibility:** `@axe-core/playwright`, axe-core, axe HTML reporting
- **API testing:** Playwright API capabilities
- **Reporting:** Playwright HTML Reporter, Allure
- **CI/CD and version control:** GitHub Actions, Git, GitHub
- **Environment:** Docker, Docker Compose, OrangeHRM, MySQL
- **AI integration:** OpenAI API (optional)

## Framework Structure

```text
.
├── .github/workflows/       # GitHub Actions workflow
├── ai/                      # Evidence reporter, sanitization and AI analysis
├── config/                  # Test and accessibility configuration
├── docker/orangehrm/        # CI application image and Compose setup
├── docs/                    # Project documentation
├── fixtures/                # Shared Playwright fixtures
├── pages/                   # Page Object Model classes
├── scripts/                 # CI provisioning and analysis scripts
├── tests/                   # Functional, accessibility, API and AI security tests
├── utils/                   # Accessibility and test utilities
├── playwright.config.js
├── package.json
└── README.md
```

The framework separates test scenarios, page interactions, configuration, reporting and supporting utilities to keep responsibilities clear and maintainable.

## Automated Test Coverage

| Area | Coverage |
|---|---|
| Authentication | Valid and invalid login, logout and authentication redirects |
| PIM | Employee creation and employee record workflows |
| Leave Management | Leave application, date validation, duration, submission and related scenarios |
| User Management | User creation, employee login validation and duplicate username validation |
| Employee lifecycle | Employee, system user, vacancy and candidate-related workflows |
| API | Leave API helper validation and integration with the running application |
| Accessibility | Automated scans of Login, Dashboard, Employee List, System Users and Add User pages |

## Accessibility Testing

Accessibility checks use `@axe-core/playwright` and run against selected application pages in Chromium, Firefox and WebKit.

The reporting workflow supports:

- Capturing axe-core scan results.
- Comparing current findings with a stored baseline.
- Tracking finding changes over time.
- Grouping and triaging accessibility findings.
- Generating consolidated summaries.

### Accessibility Commands

| Command | Purpose |
|---|---|
| `npm run test:accessibility` | Run accessibility scan tests |
| `npm run validate:accessibility` | Compare findings against the baseline |
| `npm run triage:accessibility` | Generate finding triage |
| `npm run history:accessibility` | Process accessibility finding history |
| `npm run summary:accessibility` | Generate an execution summary |

Accessibility reporting is informational in the current CI pipeline; functional test failures remain gating. Automated axe scans help identify potential issues but do not establish WCAG conformance or replace manual keyboard and assistive-technology testing.

## AI-Assisted Failure Analysis

An optional diagnostic layer analyses sanitized Playwright execution evidence and produces structured failure insights.

The workflow:

1. Collects test execution metadata and diagnostic information.
2. Sanitizes diagnostic text and removes recognised sensitive values.
3. Applies an explicit allow-list to the AI request payload.
4. Optionally submits approved evidence for structured analysis.
5. Produces JSON and Markdown diagnostic reports.

Supported diagnostic categories include locator, timing, assertion, application, test-data and environment issues.

AI analysis is advisory only. It does not repair tests, modify locators or assertions, or override Playwright results. AI analysis is disabled by default.

### AI Configuration

| Variable | Purpose |
|---|---|
| `AI_ENABLED` | Enable or disable AI analysis |
| `AI_PROVIDER` | Select the AI provider |
| `AI_MODEL` | Select the model |
| `OPENAI_API_KEY` | API authentication |
| `AI_TIMEOUT_MS` | Analysis timeout |
| `AI_MAX_FAILED_TESTS` | Limit failures submitted for analysis |
| `AI_EVIDENCE_OUTPUT_FILE` | Diagnostic evidence output path |
| `AI_EVIDENCE_FILE` | Evidence file used for analysis |

### AI Commands

```bash
npm run test:ai-security
npm run test:ai-analysis
```

The security tests validate evidence sanitization, payload filtering and failure limits.

## Continuous Integration

The GitHub Actions workflow runs on pushes and pull requests targeting `main` or `master`, and supports manual execution.

The pipeline:

1. Installs Node.js dependencies and Playwright browsers.
2. Builds and provisions an isolated OrangeHRM and MySQL environment using Docker Compose.
3. Installs OrangeHRM and provisions functional test data.
4. Runs AI evidence security tests and functional Playwright tests.
5. Executes accessibility scans and generates triage, baseline validation and finding history.
6. Generates diagnostic and Allure reports.
7. Stops and removes the temporary Docker environment.
8. Uploads available reports and evidence as workflow artifacts.

### CI Quality Gates

| Check | Treatment |
|---|---|
| Environment and test-data provisioning | Gating |
| AI evidence security tests | Gating |
| Functional Playwright tests | Gating |
| Accessibility scans and analysis | Informational |
| AI failure analysis and Allure inspection | Informational |

The workflow uses a GitHub-hosted Ubuntu runner. The CI application and database are provisioned for the run and removed during cleanup. Uploaded artifacts are retained for 30 days.

## Local Setup

### Prerequisites

- Node.js (LTS recommended)
- npm
- Git
- A running OrangeHRM 5.9.1 instance
- Docker Desktop with WSL 2 integration, if using the separate local Docker environment

### Clone and Install

```bash
git clone https://github.com/sivajireddy2105/playwright-js-automation-orangehrm.git
cd playwright-js-automation-orangehrm
npm ci
npx playwright install
```

On Ubuntu-based environments, install browser system dependencies with:

```bash
npx playwright install --with-deps
```

### Configure Environment

Create a `.env` file in the project root:

```env
ORANGEHRM_BASE_URL=http://127.0.0.1:8080
ORANGEHRM_ADMIN_USERNAME=your_admin_username
ORANGEHRM_ADMIN_PASSWORD=your_admin_password
```

Use credentials for your own OrangeHRM instance. The `.env` file is excluded from source control. Do not commit credentials, API keys or other secrets.

The automation repository does not contain the local OrangeHRM application environment. The CI workflow provisions its own isolated application and database.

## Running Tests

Run the complete Playwright suite:

```bash
npm test
```

Run selected test files:

```bash
npx playwright test tests/login.spec.js --project=chromium --workers=1
npx playwright test tests/leave.spec.js --project=chromium --workers=1
npx playwright test tests/pim-add-employee.spec.js --project=chromium --workers=1
npx playwright test tests/accessibility.spec.js --project=chromium --workers=1
```

Run the Leave API tests:

```bash
npx playwright test tests/leave-api-helper.spec.js --project=chromium --workers=1
npx playwright test tests/leave-api-integration.spec.js --project=chromium --workers=1
```

View the Playwright HTML report:

```bash
npx playwright show-report
```

The configured browser projects are Chromium, Firefox and WebKit. Test execution uses one worker to support the current shared test-data and application setup.

## Reports and Evidence

| Output | Location |
|---|---|
| Playwright HTML reports | `playwright-report/` |
| Playwright test results | `test-results/` |
| Allure results | `allure-results/` |
| AI evidence and analysis | `reports/ai/` |
| Accessibility reports | `reports/` |
| Allure agent inspection | `agent-output/` |

The CI workflow uploads available reports and diagnostic artifacts to the corresponding GitHub Actions run.

## Design Principles

- **Reliable assertions:** Playwright determines test outcomes.
- **Maintainable structure:** Page objects and utilities promote reuse.
- **Cross-browser coverage:** Tests are configured for Chromium, Firefox and WebKit.
- **Accessibility visibility:** Findings are tracked through baseline comparison and triage.
- **Responsible AI use:** AI provides optional diagnostics without controlling test outcomes.
- **Evidence minimization:** Only approved, sanitized diagnostic fields are prepared for AI analysis.
- **Environment isolation:** CI uses a temporary OrangeHRM and MySQL environment.

## Future Enhancements

Potential areas for further development include AI-assisted accessibility analysis, controlled locator assistance, behavioural analysis of recurring failures and optional MCP-based integrations. These are roadmap items and are not represented as completed capabilities.

## Repository

[GitHub – Playwright JavaScript Automation for OrangeHRM](https://github.com/sivajireddy2105/playwright-js-automation-orangehrm)

For questions, issues or improvements, use GitHub Issues and Pull Requests.
