'use strict';

require('dotenv').config();

function getAiConfig(env = process.env) {
  return {
    enabled: String(env.AI_ENABLED || 'false').toLowerCase() === 'true',
    provider: env.AI_PROVIDER || 'openai',
    model: env.AI_MODEL || 'gpt-4.1-mini',
    apiKey: env.OPENAI_API_KEY || '',
    timeoutMs: parsePositiveInt(env.AI_TIMEOUT_MS, 15000),
    maxFailedTests: parsePositiveInt(env.AI_MAX_FAILED_TESTS, 20)
  };
}

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

module.exports = { getAiConfig };
