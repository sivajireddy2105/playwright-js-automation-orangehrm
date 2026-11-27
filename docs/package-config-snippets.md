# Integration snippets (merge manually)

## package.json

Merge these scripts into the existing `scripts` object:

```json
{
  "test:ai-analysis": "node scripts/analyze-playwright-results.js",
  "allure:generate": "allure generate allure-results --clean -o allure-report",
  "allure:open": "allure open allure-report"
}
```

Install dependencies with:

```bash
npm install openai dotenv
npm install --save-dev allure-playwright
```

## playwright.config.js

The repository currently uses `line` and Playwright HTML reporting. Preserve both and append:

```js
['allure-playwright', { resultsDir: 'allure-results' }],
['./ai/playwrightEvidenceReporter.js', {
  outputFile: 'reports/ai/playwright-results.json'
}]
```

Do not add a second reporter array; merge these entries into the existing array.

## .gitignore

Add only if not already present:

```gitignore
.env
reports/ai/
allure-results/
allure-report/
agent-output/
```

Keep source code, docs, and lockfiles version-controlled. Do not commit credentials or generated HR/test artifacts.

## GitHub Actions

After the normal test step, run AI analysis in an always-run, non-gating step. Only expose `OPENAI_API_KEY` to trusted branches/workflows; do not expose secrets to untrusted pull-request forks.

```yaml
- name: AI failure analysis (optional, non-gating)
  if: always()
  continue-on-error: true
  env:
    AI_ENABLED: ${{ vars.AI_ENABLED }}
    AI_MODEL: ${{ vars.AI_MODEL }}
    OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}
  run: npm run test:ai-analysis

- name: Upload AI and Allure artifacts
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: ai-allure-playwright-artifacts
    path: |
      reports/ai/
      allure-results/
      playwright-report/
    if-no-files-found: ignore
    retention-days: 14
```

Review the existing workflow before adding this. If the existing artifact step already uploads some of these paths, update it rather than uploading duplicate artifacts.
