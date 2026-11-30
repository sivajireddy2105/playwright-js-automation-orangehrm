'use strict';

function sanitizeDiagnosticText(value, maxLength = 700) {
  if (value === null || value === undefined) return '';

  return String(value)
    // Credentials and secrets
    .replace(
      /(password|passwd|token|api[_-]?key|authorization|secret)\s*[:=]\s*["']?([^\s,;"']+)/gi,
      '$1=[REDACTED]'
    )
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')

    // HR and personal information when explicitly labelled
    .replace(
      /(username|user\s*name|employee\s*(?:id|number|name)?|first\s*name|last\s*name|email|phone|mobile)\s*[:=]\s*["']?([^,;\r\n"'|]+)/gi,
      '$1=[REDACTED]'
    )

    // Common personal identifiers
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL REDACTED]')
    .replace(/https?:\/\/[^\s"'<>]+/gi, '[URL REDACTED]')
    .replace(/\b(?:\+?\d[\d ()-]{7,}\d)\b/g, '[PHONE/NUMBER REDACTED]')

    // Remove control characters and normalize whitespace
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLength);
}

module.exports = { sanitizeDiagnosticText };