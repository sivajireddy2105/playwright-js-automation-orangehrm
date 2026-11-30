'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { AiService } = require('../ai/services/aiService');
const { getAiConfig } = require('../ai/config');
const { sanitizeDiagnosticText } = require('../ai/security/sanitizeEvidence');

const ROOT = process.cwd();
const INPUT_FILE = path.resolve(
  ROOT,
  process.env.AI_EVIDENCE_FILE || 'reports/ai/playwright-results.json'
);
const OUTPUT_DIR = path.resolve(ROOT, 'reports/ai');
const JSON_OUTPUT = path.join(OUTPUT_DIR, 'ai-analysis.json');
const MARKDOWN_OUTPUT = path.join(OUTPUT_DIR, 'ai-analysis.md');

const FAILED_STATUSES = new Set(['failed', 'timedOut', 'interrupted']);

function writeOutputs(result) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(JSON_OUTPUT, JSON.stringify(result, null, 2), 'utf8');
  fs.writeFileSync(MARKDOWN_OUTPUT, renderMarkdown(result), 'utf8');
}

function renderMarkdown(result) {
  const lines = [
    '# OrangeHRM AI Failure Analysis',
    '',
    `- Status: **${result.status}**`,
    `- Generated: ${result.generatedAt}`,
    `- Provider: ${result.provider || 'not called'}`,
    `- Model: ${result.model || 'not called'}`,
    '',
    result.reason ? `Reason: ${result.reason}` : '',
    ''
  ];

  if (result.analysis) {
    lines.push(
      '## Summary',
      '',
      result.analysis.summary || 'No summary returned.',
      '',
      '## Findings',
      ''
    );

    for (const item of result.analysis.findings || []) {
      lines.push(
        `### ${item.testTitle}`,
        '',
        `- Likely category: ${item.likelyCategory}`,
        `- Confidence: ${item.confidence}`,
        '- Evidence:'
      );

      for (const evidence of item.evidence || []) {
        lines.push(`  - ${evidence}`);
      }

      lines.push(
        `- Recommended next step: ${item.recommendedNextStep}`,
        '- Automatic repair: disabled in this phase',
        ''
      );
    }

    if ((result.analysis.limitations || []).length) {
      lines.push(
        '## Limitations',
        '',
        ...result.analysis.limitations.map((item) => `- ${item}`),
        ''
      );
    }
  }

  lines.push(
    '> AI output is advisory. It does not change test status, assertions, source code, or CI gating.'
  );

  return lines.join('\n');
}

function toMinimalAiEvidence(evidence, failed, maxFailedTests) {
  const safeFailed = failed
    .filter((test) => test && typeof test === 'object')
    .slice(0, maxFailedTests);

  const allFailedCount = Array.isArray(evidence.tests)
    ? evidence.tests.filter((test) => test && FAILED_STATUSES.has(test.status)).length
    : 0;

  return {
    schemaVersion: 1,
    runStatus: sanitizeDiagnosticText(evidence.runStatus || 'unknown', 40),
    projectNames: [
      ...new Set(
        safeFailed.map((test) =>
          sanitizeDiagnosticText(test.project || 'unknown', 60)
        )
      )
    ],
    failedTestCount: allFailedCount,
    truncated: allFailedCount > safeFailed.length,
    tests: safeFailed.map((test) => ({
      title: sanitizeDiagnosticText(test.title, 180),
      project: sanitizeDiagnosticText(test.project || 'unknown', 60),
      status: FAILED_STATUSES.has(test.status) ? test.status : 'unknown',
      durationMs: Number.isFinite(test.durationMs) ? test.durationMs : null,
      errorMessage: sanitizeDiagnosticText(
        test.error && test.error.message,
        700
      )
    }))
  };
}

async function main() {
  const config = getAiConfig();

  if (!fs.existsSync(INPUT_FILE)) {
    const result = {
      schemaVersion: 1,
      status: 'unavailable',
      reason: 'Evidence file not found. Run Playwright first.',
      generatedAt: new Date().toISOString()
    };
    writeOutputs(result);
    console.log(`AI analysis skipped: ${result.reason}`);
    return;
  }

  let evidence;

  try {
    evidence = JSON.parse(fs.readFileSync(INPUT_FILE, 'utf8'));
  } catch {
    const result = {
      schemaVersion: 1,
      status: 'unavailable',
      reason: 'Evidence file is not valid JSON.',
      generatedAt: new Date().toISOString()
    };
    writeOutputs(result);
    console.log(result.reason);
    return;
  }

  const allFailed = (
    Array.isArray(evidence.tests) ? evidence.tests : []
  ).filter((test) => test && FAILED_STATUSES.has(test.status));

  const failed = allFailed.slice(0, config.maxFailedTests);

  if (!config.enabled) {
    const result = {
      schemaVersion: 1,
      status: 'disabled',
      reason: 'Set AI_ENABLED=true to enable model requests.',
      generatedAt: new Date().toISOString(),
      failedTestCount: allFailed.length,
      selectedTestCount: failed.length
    };

    writeOutputs(result);
    console.log('AI analysis disabled; Playwright results are unchanged.');
    return;
  }

  if (failed.length === 0) {
    const result = {
      schemaVersion: 1,
      status: 'completed',
      reason: 'No failed, timed-out, or interrupted tests were found; no model request was made.',
      generatedAt: new Date().toISOString(),
      failedTestCount: 0
    };

    writeOutputs(result);
    console.log('No failed tests to analyze.');
    return;
  }

  // Strict allow-list: no paths, line numbers, titlePath, stacks,
  // attachments, raw test objects, or reporter metadata are transmitted.
  const sanitizedEvidence = toMinimalAiEvidence(
    evidence,
    failed,
    config.maxFailedTests
  );

  const service = new AiService({ config });
  const analysis = await service.analyzeFailureEvidence(sanitizedEvidence);

  const result = {
    schemaVersion: 1,
    ...analysis,
    generatedAt: new Date().toISOString(),
    failedTestCount: allFailed.length,
    selectedTestCount: failed.length
  };

  writeOutputs(result);
  console.log(`AI analysis status: ${result.status}. See reports/ai/ai-analysis.md`);
}

if (require.main === module) {
  main().catch((error) => {
    const reason = sanitizeDiagnosticText(
      error && error.message ? error.message : 'Unexpected AI analyzer error',
      500
    );

    const result = {
      schemaVersion: 1,
      status: 'unavailable',
      reason,
      generatedAt: new Date().toISOString()
    };

    try {
      writeOutputs(result);
    } catch (writeError) {
      console.error(
        `AI report could not be written: ${sanitizeDiagnosticText(writeError.message, 300)}`
      );
    }

    console.error(`AI analysis unavailable: ${reason}`);
  });
}

module.exports = {
  redactText: sanitizeDiagnosticText,
  toMinimalAiEvidence,
  renderMarkdown,
  main
};