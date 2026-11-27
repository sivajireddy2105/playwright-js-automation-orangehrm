'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ALLOWED_OUTCOMES = new Set(['validated', 'rejected']);

function recordRepairOutcome(record, filePath = 'reports/ai/memory/repair-history.jsonl') {
  if (!record || !ALLOWED_OUTCOMES.has(record.outcome)) {
    throw new Error('Repair memory accepts only outcome="validated" or outcome="rejected".');
  }
  if (!record.failureFingerprint || !record.summary) {
    throw new Error('failureFingerprint and summary are required.');
  }

  const destination = path.resolve(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const safeRecord = {
    schemaVersion: 1,
    recordedAt: new Date().toISOString(),
    failureFingerprint: String(record.failureFingerprint).slice(0, 300),
    summary: String(record.summary).slice(0, 1000),
    outcome: record.outcome,
    validationRunId: String(record.validationRunId || '').slice(0, 200),
    approvedBy: String(record.approvedBy || '').slice(0, 200)
  };
  fs.appendFileSync(destination, `${JSON.stringify(safeRecord)}\n`, 'utf8');
}

function findSimilarOutcomes(failureFingerprint, filePath = 'reports/ai/memory/repair-history.jsonl', limit = 5) {
  const source = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(source)) return [];
  return fs.readFileSync(source, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    })
    .filter((item) => item && item.failureFingerprint === failureFingerprint)
    .slice(-Math.max(1, limit));
}

module.exports = { recordRepairOutcome, findSimilarOutcomes };
