# OrangeHRM Test Automation Framework

**End-to-end test automation using JavaScript, Playwright, Page Object Model, Accessibility Testing and AI-assisted test analysis.**

[![Playwright](https://img.shields.io/badge/Playwright-1.62.1-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/) [![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript) [![axe-core](https://img.shields.io/badge/Accessibility-axe--core-6B46C1)](https://github.com/dequelabs/axe-core) [![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](https://github.com/features/actions)

---

## Project Overview

This project automates key business workflows in **OrangeHRM 5.9.1**, with a focus on functional reliability, accessibility validation, maintainability and diagnostic reporting.

The framework uses Playwright with JavaScript and the Page Object Model (POM). It includes functional test scenarios across authentication, employee management, leave management and related workflows, alongside automated accessibility checks.

An additional AI-assisted analysis layer processes sanitized test evidence to provide structured failure diagnostics. Playwright assertions remain the source of truth for test outcomes; AI analysis does not override test results.

### Key Capabilities

| Area | What it provides |
|---|---|
| Functional automation | End-to-end validation of core OrangeHRM workflows |
| Page Object Model | Reusable page-level methods and locators |
| Cross-browser testing | Chromium, Firefox and WebKit |
| Accessibility testing | Automated axe-core scans across selected application pages |
| Accessibility reporting | Baseline comparison, finding history, triage and summaries |
| API testing | Leave API helper validation and live API integration |
| AI-assisted analysis | Structured analysis of failed-test evidence |
| Evidence security | Diagnostic sanitization and an explicit AI payload allow-list |
| Reporting | Playwright HTML reports, Allure results and AI evidence |
| CI/CD | GitHub Actions workflow for automated validation |

---

## Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Test implementation |
| Node.js | Runtime environment |
| Playwright Test | Browser automation and assertions |
| Playwright Page Object Model | Page-level abstraction |
| axe-core / `@axe-core/playwright` | Accessibility scanning |
| Allure | Test result reporting |
| GitHub Actions | CI/CD execution |
| Docker Compose | Local OrangeHRM environment |
| MySQL 8.4 | Application database |
| OpenAI API | Optional AI-assisted failure analysis |

---

## Framework Architecture

The framework follows a layered structure to separate test scenarios, page interactions, reporting and supporting utilities.

```text
OrangeHRM Playwright Framework
│
├── tests/
│   ├── Functional test scenarios
│   ├── Accessibility test scenarios
│   ├── Leave API tests
│   └── AI security tests
│
├── pages/
│   ├── LoginPage.js
│   ├── DashboardPage.js
│   ├── PIMPage.js
│   ├── LeavePage.js
│   ├── CandidatePage.js
│   ├── RecruitmentPage.js
│   └── UserManagementPage.js
│
├── fixtures/
├── config/
├── utils/
├── ai/
├── scripts/
├── docs/
├── reports/
├── test-results/
├── playwright-report/
├── allure-results/
│
├── playwright.config.js
├── package.json
└── README.md
```

### Architectural Responsibilities

- **Tests:** Define scenarios, execution steps and expected outcomes.
- **Page objects:** Encapsulate locators and reusable application interactions.
- **Utilities:** Support accessibility reporting, baseline validation, finding history and test data.
- **AI layer:** Collects diagnostic evidence, sanitizes it and optionally requests structured analysis.
- **Reporters:** Produce execution evidence and reporting artifacts.
- **Configuration:** Controls browser projects, environment variables, reporters and execution settings.

The framework keeps test logic separate from page interactions and supporting services, making individual components easier to maintain.

---

## Automated Test Coverage

The current test suite covers the following functional areas.

| Test ID | Scenario | Coverage |
|---|---|---|
| TC01 | Valid login and logout | Authentication |
| TC02 | Invalid login credentials | Authentication validation |
| TC03 | Employee CRUD | Employee creation, update and deletion |
| TC04 | Leave module | Leave application, validation, submission and related workflows |
| TC05 | Employee, system user, vacancy and candidate association | Recruitment and employee lifecycle |
| TC06 | Protected-page authentication redirect | Authorization |
| TC07 | Employee creation with login details and ESS authentication | Employee and user management |
| TC08 | Duplicate username validation | User management |
| TC09–TC13 | Accessibility scans | Login, Dashboard, Employee List, System Users and Add User |

### Leave API Coverage

The Leave module also includes API-level validation.

**API helper tests**
- Validates pagination across multiple API response pages.
- Checks the expected page size and pagination offsets.
- Validates date-range query parameters.
- Checks the occupied leave statuses: Pending, Scheduled and Taken.
- Verifies the conversion of leave records into occupied date ranges.

**API integration test**
- Authenticates against the local OrangeHRM application.
- Retrieves occupied leave date ranges through the application API.
- Validates the returned data structure, ISO date format and chronological ordering.

The helper tests use mocked API responses. The integration test communicates with the running OrangeHRM application.

---

## Accessibility Testing

Accessibility validation is integrated into the Playwright framework using `@axe-core/playwright`.

The current automated scans cover five application pages:

1. Login
2. Dashboard
3. Employee List
4. System Users
5. Add User

The accessibility suite executes these scans across Chromium, Firefox and WebKit.

### Accessibility Reporting Workflow

| Component | Responsibility |
|---|---|
| Accessibility reporter | Captures scan results |
| Baseline | Stores the accepted reference findings |
| Finding history | Tracks changes in accessibility findings |
| Triage utility | Groups and classifies findings |
| Summary generator | Produces consolidated scan summaries |
| Baseline validator | Compares current findings with the baseline |

### Accessibility Commands

| Command | Purpose |
|---|---|
| `npm run test:accessibility` | Executes accessibility tests |
| `npm run validate:accessibility` | Validates findings against the baseline |
| `npm run triage:accessibility` | Generates accessibility triage |
| `npm run history:accessibility` | Processes finding history |
| `npm run summary:accessibility` | Generates an accessibility summary |

**Execution philosophy:** Functional test failures are treated as release-blocking in CI. Accessibility analysis and reporting are executed separately and remain informational in the current pipeline.

Automated axe scans support accessibility assessment but do not replace manual keyboard, screen-reader or assistive-technology testing.

---

## AI-Assisted Test Analysis

The framework includes an optional AI-assisted diagnostic layer designed to help analyze failed Playwright executions.

It uses a separate evidence collection and analysis workflow.

### How It Works

```text
Playwright Test Execution
          |
          v
Evidence Reporter
          |
          v
Local Diagnostic Evidence
          |
          v
Evidence Sanitization
          |
          v
Approved Evidence Fields
          |
          v
Optional OpenAI Analysis
          |
          v
Structured Failure Analysis
          |
          v
JSON and Markdown Reports
```

### Implemented Capabilities

- Captures test execution status, duration, project and diagnostic information.
- Distinguishes validated, partially validated and not-validated scenarios using test annotations.
- Sanitizes diagnostic text before AI analysis.
- Redacts recognised credentials, bearer tokens, labelled HR information, email addresses, URLs and phone numbers.
- Uses an explicit allow-list when preparing the AI request.
- Limits the number of failed tests submitted for analysis.
- Uses structured JSON output for diagnostic findings.
- Handles AI errors without changing Playwright test status.

### Failure Classification

The AI analysis layer supports categories such as:

- Locator issues
- Timing issues
- Assertion issues
- Application issues
- Test-data issues
- Environment issues
- Unknown issues

AI recommendations are diagnostic only. The current implementation does not automatically repair locators, modify assertions or change test outcomes.

### AI Security and Privacy

The evidence reporter creates a local diagnostic artifact. A second, stricter filtering stage prepares the minimal evidence permitted for AI transmission.

The AI payload is limited to approved fields such as test title, project, status, duration and sanitized error message. Stack traces, attachments, source file paths and other unapproved metadata are excluded from the AI payload.

The framework also includes dedicated Node.js security tests for sanitization, payload filtering and failure limits.

AI analysis is **disabled by default** and can be enabled explicitly through configuration.

### AI Configuration

| Variable | Purpose |
|---|---|
| `AI_ENABLED` | Enables or disables AI analysis |
| `AI_PROVIDER` | Selects the AI provider |
| `AI_MODEL` | Specifies the model |
| `OPENAI_API_KEY` | API authentication |
| `AI_TIMEOUT_MS` | Analysis timeout |
| `AI_MAX_FAILED_TESTS` | Maximum failures submitted for analysis |
| `AI_EVIDENCE_OUTPUT_FILE` | Evidence output location |
| `AI_EVIDENCE_FILE` | Evidence input for analysis |

The default configuration uses the OpenAI provider and `gpt-4.1-mini`, with AI disabled unless explicitly enabled.

### AI Commands

```bash
# Execute AI evidence security tests
npm run test:ai-security

# Analyse existing Playwright execution evidence
npm run test:ai-analysis
```

AI analysis is optional and should not be treated as a substitute for debugging, assertions or independent validation.

---

## Test Reports and Evidence

The framework uses multiple reporting mechanisms.

| Report | Output |
|---|---|
| Playwright HTML report | `playwright-report/` |
| Playwright execution results | `test-results/` |
| Allure results | `allure-results/` |
| AI execution evidence | `reports/ai/` |
| AI analysis | JSON and Markdown under `reports/ai/` |
| Accessibility reports | `reports/` and configured output locations |
| AI agent inspection | `agent-output/` |

Generated output locations can be overridden through the reporter environment variables.

The CI workflow also uploads the relevant reports and evidence as GitHub Actions artifacts.

---

## Local Setup

### Prerequisites

Install the following before running the framework:

- Node.js
- npm
- Git
- Visual Studio Code or another code editor
- Docker Desktop with WSL 2 integration, if using the local OrangeHRM environment

### Clone the Repository

```bash
git clone https://github.com/sivajireddy2105/playwright-js-automation-orangehrm.git

cd playwright-js-automation-orangehrm
```

### Install Dependencies

```bash
npm install
```

For reproducible dependency installation in CI or a clean checkout:

```bash
npm ci
```

### Install Playwright Browsers

```bash
npx playwright install
```

On Ubuntu-based CI environments:

```bash
npx playwright install --with-deps
```

---

## Environment Configuration

Create a `.env` file in the automation project root.

```env
ORANGEHRM_BASE_URL=http://127.0.0.1:8080
ORANGEHRM_ADMIN_USERNAME=your_admin_username
ORANGEHRM_ADMIN_PASSWORD=your_admin_password
```

Replace the example values with the credentials for your OrangeHRM environment.

The `.env` file is excluded from Git. Never commit credentials, API keys or other secrets.

The framework requires `ORANGEHRM_BASE_URL` during Playwright configuration. The administrator credentials are used by the relevant test scenarios.

---

## Running Tests

### Execute the Complete Playwright Suite

```bash
npm test
```

This command resets the accessibility summary and runs the Playwright suite using one worker.

### Run Specific Test Files

```bash
npx playwright test tests/login.spec.js --project=chromium --workers=1

npx playwright test tests/leave.spec.js --project=chromium --workers=1

npx playwright test tests/pim-add-employee.spec.js --project=chromium --workers=1

npx playwright test tests/accessibility.spec.js --project=chromium --workers=1
```

### Execute AI Security Tests

```bash
npm run test:ai-security
```

### View the Playwright HTML Report

```bash
npx playwright show-report
```

### Browser Projects

The Playwright configuration defines three browser projects:

| Project | Browser |
|---|---|
| chromium | Desktop Chrome |
| firefox | Desktop Firefox |
| webkit | Desktop Safari |

The local configuration supports all three projects. The CI workflow executes the functional and accessibility suites as separate stages.

---

## Local OrangeHRM Environment – Docker

The application under test is maintained separately from the Playwright automation repository.

The local environment uses WSL Ubuntu and Docker Compose.

**Current environment location:**

```text
/home/ubuntu/orangehrm-local
```

### Environment Components

| Component | Configuration |
|---|---|
| Application | OrangeHRM 5.9.1 |
| Application image | Locally built OrangeHRM image |
| Database | MySQL 8.4 |
| Web server | Apache |
| PHP | PHP 8.5 |
| Application port | `127.0.0.1:8080` |
| Application storage | Docker named volume |
| Database storage | Docker named volume |

The application is bound to the local loopback interface rather than exposed on all network interfaces.

### Project Structure

```text
orangehrm-local/
│
├── app-image/
│   └── Dockerfile
│
├── backups/
│   ├── Database backup
│   ├── Application data backup
│   └── Encryption key backup
│
├── compose.yaml
├── .env
├── .env.example
└── .gitignore
```

### Docker Configuration

The Docker Compose environment defines two services:

- **app:** OrangeHRM application container.
- **db:** MySQL database container.

Persistent named volumes retain application and database data across container restarts.

The application image is built from a Dockerfile that retrieves and validates the OrangeHRM release archive before configuring the PHP and Apache environment.

### Start the Environment

Open the WSL Ubuntu terminal:

```bash
cd ~/orangehrm-local
```

Create or verify the `.env` file using `.env.example` as a reference. Set strong, separate database passwords.

Start the containers:

```bash
docker compose up -d --build
```

Check container status:

```bash
docker compose ps
```

Open OrangeHRM:

```text
http://127.0.0.1:8080
```

### Stop the Environment

```bash
cd ~/orangehrm-local
docker compose stop
```

To shut down WSL after stopping the Docker environment, run this from Windows PowerShell:

```powershell
wsl --shutdown
```

To start the environment again, start WSL and Docker as required, then run:

```bash
cd ~/orangehrm-local
docker compose up -d
```

**Important:** `docker compose stop` stops the containers but preserves the named volumes. Avoid `docker compose down -v` unless you explicitly intend to delete the persistent volumes and their data.

---

## Backup and Recovery

The local OrangeHRM environment maintains backups separately from the automation repository.

**Backup location:**

```text
/home/ubuntu/orangehrm-local/backups/
```

The backup set contains three important components:

| Backup type | Purpose |
|---|---|
| Database dump | Preserves application database records and configuration |
| Application data archive | Preserves application files and stored data |
| Encryption key | Required to retain access to encrypted application data |

### Backup Handling

- Keep database and application data backups together.
- Preserve the encryption key securely.
- Maintain restrictive file permissions.
- Do not commit backups or encryption keys to Git.
- Keep a separate copy of important backups outside the active WSL environment.

The backup directory is excluded from Git through `.gitignore`.

### Recovery Considerations

A complete recovery may require restoring the database, application data and matching encryption key. These components should be treated as a coordinated backup set.

The actual restore procedure must account for the OrangeHRM version, database configuration, file ownership and encryption configuration. Validate recovery in a separate environment before replacing an existing working installation.

---

## Continuous Integration – GitHub Actions

The project includes a GitHub Actions workflow for automated execution on pushes and pull requests targeting the configured main and master branches.

### CI Workflow

```text
GitHub Push / Pull Request
          |
          v
Environment Preflight
          |
          v
AI Security Tests
          |
          v
Functional Playwright Tests
          |
          v
Accessibility Test Suite
          |
          v
Accessibility Triage
          |
          v
Baseline Validation
          |
          v
Accessibility Summary
          |
          v
AI Evidence Analysis
          |
          v
Allure Agent Inspection
          |
          v
Upload Execution Artifacts
          |
          v
Final CI Result
```

### CI Execution Details

- Installs the configured Node.js LTS runtime and npm dependencies.
- Installs Playwright browsers and required operating-system dependencies.
- Checks the required OrangeHRM environment secrets.
- Rejects the shared public OrangeHRM demo environment as the configured CI target.
- Executes AI evidence security tests as a gating step.
- Runs functional tests separately from accessibility scenarios.
- Executes the accessibility suite independently.
- Uses one worker for Playwright execution.
- Keeps AI analysis disabled in CI.
- Generates accessibility triage, baseline validation and summaries.
- Runs AI analysis and Allure agent inspection as informational steps.
- Uploads test reports and supporting artifacts.

### CI Quality Gates

| Validation | CI treatment |
|---|---|
| Environment preflight | Gating |
| AI security tests | Gating |
| Functional Playwright tests | Gating |
| Accessibility triage | Informational |
| Accessibility baseline validation | Informational |
| AI analysis | Informational |
| Allure agent inspection | Informational |

The CI workflow retains uploaded artifacts for 30 days.

Required application credentials and configuration should be supplied through GitHub Actions secrets rather than committed configuration files.

---

## Current Implementation and Future Scope

The framework intentionally separates implemented functionality from planned enhancements.

### Implemented

- JavaScript and Playwright automation.
- Page Object Model architecture.
- Functional test coverage for authentication, PIM, Leave and recruitment-related workflows.
- Cross-browser Playwright configuration.
- axe-core accessibility scans.
- Accessibility baseline and finding-history utilities.
- Accessibility triage and summary generation.
- Leave API helper and integration tests.
- AI evidence reporter and sanitization.
- Structured AI-assisted failure analysis.
- AI evidence security tests.
- Playwright, Allure and GitHub Actions reporting integration.
- Dockerized local OrangeHRM environment.

### Future Enhancements

The following are architectural or roadmap directions, not claims of completed functionality:

- AI-assisted accessibility analysis.
- Behavioral memory for recurring test failures.
- Locator assistance.
- Controlled self-healing with isolated changes and independent regression validation.
- Optional MCP-based integrations.

Any future repair capability should preserve deterministic Playwright execution, require bounded changes and retain human review.

---

## Important Design Principles

1. **Deterministic test execution:** Playwright remains responsible for executing tests and determining pass/fail outcomes.
2. **Maintainability:** Page objects and utilities separate application interactions from test scenarios.
3. **Accessibility visibility:** Findings are tracked through baseline comparison, history and triage.
4. **Responsible AI integration:** AI provides diagnostic assistance without overriding test assertions.
5. **Evidence minimization:** Only approved diagnostic fields are prepared for external AI analysis.
6. **Non-destructive test data handling:** Test scenarios should clean up the data they create wherever applicable.
7. **Environment separation:** The automation repository and local OrangeHRM Docker environment are maintained independently.

---

## Repository

**GitHub:** https://github.com/sivajireddy2105/playwright-js-automation-orangehrm

For questions, issues or improvements, use the repository's issue tracking and pull-request workflow.

---

*This README describes the current project configuration and implemented capabilities. Generated reports, local environment data, credentials and backup files are maintained separately from the source-controlled automation framework.*