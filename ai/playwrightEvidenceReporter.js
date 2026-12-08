'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { sanitizeDiagnosticText } = require('./security/sanitizeEvidence');

class PlaywrightEvidenceReporter {
  constructor(options = {}) {
    this.outputFile =
      options.outputFile ||
      process.env.AI_EVIDENCE_OUTPUT_FILE ||
      'reports/ai/playwright-results.json';

    this.tests = [];
    this.startedAt = new Date().toISOString();
  }

  onBegin(config, suite) {
    this.runMetadata = {
      projectNames: config.projects.map((project) =>
        sanitizeDiagnosticText(project.name, 60)
      ),
      testCount: suite.allTests().length,
      workers: config.workers
    };
  }

  onTestEnd(test, result) {
    const error = result.error || (result.errors && result.errors[0]) || null;

    // Capture annotations added both before and during test execution.
    const annotations = (result.annotations || []).map((annotation) => ({
      type: sanitizeDiagnosticText(annotation.type, 80),
      description: sanitizeDiagnosticText(
        annotation.description || '',
        500
      )
    }));

    // A test can have a Playwright "passed" status without completing
    // its intended validation. Keep that distinction explicit.
    const hasNotValidatedAnnotation = annotations.some(
      (annotation) =>
        annotation.description.startsWith('NOT VALIDATED:')
    );

    const validationState = hasNotValidatedAnnotation
      ? 'not_validated'
      : result.status === 'passed'
        ? 'validated'
        : result.status;

    // This artifact is local diagnostic evidence.
    // The analyzer applies a second, stricter allow-list before API transmission.
    this.tests.push({
      title: sanitizeDiagnosticText(test.title, 300),
      titlePath: test.titlePath().map((part) =>
        sanitizeDiagnosticText(part, 300)
      ),
      file: path.relative(process.cwd(), test.location.file),
      line: test.location.line,
      project: sanitizeDiagnosticText(
        test.parent && test.parent.project()
          ? test.parent.project().name
          : '',
        60
      ),
      status: result.status,
      validationState,
      annotations,
      retry: result.retry,
      durationMs: result.duration,
      error: error
        ? {
            message: sanitizeDiagnosticText(error.message, 5000),
            stack: sanitizeDiagnosticText(error.stack, 5000)
          }
        : null
    });
  }

  async onEnd(result) {
    const outputPath = path.resolve(process.cwd(), this.outputFile);

    fs.mkdirSync(path.dirname(outputPath), { recursive: true });

    const payload = {
      schemaVersion: 1,
      startedAt: this.startedAt,
      finishedAt: new Date().toISOString(),
      runStatus: sanitizeDiagnosticText(result.status, 40),
      metadata: this.runMetadata || {},
      tests: this.tests
    };

    fs.writeFileSync(
      outputPath,
      JSON.stringify(payload, null, 2),
      'utf8'
    );
  }
}

module.exports = PlaywrightEvidenceReporter;