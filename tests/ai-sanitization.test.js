'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  sanitizeDiagnosticText
} = require('../ai/security/sanitizeEvidence');

const {
  toMinimalAiEvidence
} = require('../scripts/analyze-playwright-results');

test('redacts credentials and bearer tokens', () => {
  const input =
    'password=Secret123 api_key:abc123 Bearer eyJhbGciOiJIUzI1NiJ9';

  const output = sanitizeDiagnosticText(input);

  assert.doesNotMatch(output, /Secret123|abc123|eyJhbGci/);
  assert.match(output, /REDACTED/);
});

test('redacts labelled HR information', () => {
  const input =
    'username: sivaji employee id: 0464 first name: Ravi last name: Kumar';

  const output = sanitizeDiagnosticText(input);

  assert.doesNotMatch(output, /sivaji|0464|Ravi|Kumar/);
});

test('redacts email addresses, URLs and phone numbers', () => {
  const input =
    'Contact test@example.com at https://example.com/profile?id=123 or 9876543210';

  const output = sanitizeDiagnosticText(input);

  assert.doesNotMatch(output, /test@example.com|example.com|9876543210/);
});

test('enforces the maximum output length', () => {
  const output = sanitizeDiagnosticText('A'.repeat(1000), 100);

  assert.equal(output.length, 100);
});

test('AI evidence contains only explicitly approved fields', () => {
  const evidence = {
    runStatus: 'failed',
    tests: [
      {
        title: 'TC03 - Create employee',
        project: 'chromium',
        status: 'failed',
        durationMs: 30000,
        error: {
          message: 'Employee Id: 0464 was not found',
          stack: 'Sensitive stack information'
        },
        file: 'tests/pim-add-employee.spec.js',
        line: 42,
        titlePath: ['Sensitive title path'],
        attachments: ['screenshot.png']
      }
    ]
  };

  const result = toMinimalAiEvidence(evidence, evidence.tests, 20);

  assert.deepEqual(
    Object.keys(result.tests[0]).sort(),
    ['durationMs', 'errorMessage', 'project', 'status', 'title'].sort()
  );

  assert.doesNotMatch(JSON.stringify(result), /0464|Sensitive stack|screenshot|spec\.js/);
});

test('limits the number of failures sent to AI', () => {
  const tests = Array.from({ length: 5 }, (_, index) => ({
    title: `Failure ${index}`,
    status: 'failed',
    durationMs: 1000,
    error: { message: 'Test failed' }
  }));

  const result = toMinimalAiEvidence(
    { runStatus: 'failed', tests },
    tests,
    2
  );

  assert.equal(result.tests.length, 2);
  assert.equal(result.failedTestCount, 5);
  assert.equal(result.truncated, true);
});