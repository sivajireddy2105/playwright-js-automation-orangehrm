'use strict';

const { getAiConfig } = require('../config');

class AiService {
  constructor({ config = getAiConfig(), providerFactory } = {}) {
    this.config = config;
    this.providerFactory = providerFactory || ((settings) => {
      if (settings.provider !== 'openai') {
        throw new Error(`Unsupported AI provider: ${settings.provider}`);
      }
      const { OpenAiProvider } = require('../providers/openaiProvider');
      return new OpenAiProvider(settings);
    });
  }

  async analyzeFailureEvidence(evidence) {
    if (!this.config.enabled) {
      return { status: 'disabled', reason: 'AI_ENABLED is not true.' };
    }

    if (this.config.provider === 'openai' && !this.config.apiKey) {
      return { status: 'unavailable', reason: 'OPENAI_API_KEY is not configured.' };
    }

    try {
      const provider = this.providerFactory(this.config);
      const analysis = await provider.analyzeFailureEvidence(evidence);
      return { status: 'completed', provider: this.config.provider, model: this.config.model, analysis };
    } catch (error) {
      // AI is diagnostic and must never alter the Playwright test exit status.
      return {
        status: 'unavailable',
        reason: sanitizeText(error && error.message ? error.message : 'Unknown AI error').slice(0, 500)
      };
    }
  }
}

function sanitizeText(value) {
  return String(value || '')
    .replace(/(password|passwd|token|api[_-]?key|authorization)\s*[:=]\s*([^\s,;]+)/gi, '$1=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/https?:\/\/[^\s"'<>]+/gi, (url) => {
      try {
        const parsed = new URL(url);
        parsed.search = '';
        parsed.hash = '';
        return parsed.toString();
      } catch {
        return '[URL REDACTED]';
      }
    });
}

module.exports = { AiService, sanitizeText };
