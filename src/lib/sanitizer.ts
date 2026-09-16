/**
 * Log sanitization utility to mask passwords, tokens, credentials, and internal IP addresses.
 */

const PASSWORD_PATTERNS = [
  /(password|passwd|pwd|pass|secret|token|apikey|api_key|auth_token)\s*[:=]\s*['"]?([^'"\s,;]+)['"]?/gi,
];

const BEARER_PATTERN = /Bearer\s+([A-Za-z0-9\-._~+/]+=*)/gi;

const PRIVATE_IP_PATTERN = /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/g;

const DOMAIN_USER_PATTERN = /\b([a-zA-Z0-9_\-\.]+)\\(administrator|admin|root|[a-zA-Z0-9_\-\.]+)\b/gi;

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;

export function sanitizeLogMessage(rawLog: string | null | undefined): string {
  if (!rawLog) {
    return '';
  }

  let sanitized = rawLog;

  // Mask password/secret/token key-values
  for (const pattern of PASSWORD_PATTERNS) {
    sanitized = sanitized.replace(pattern, (_match, key) => `${key}=***MASKED***`);
  }

  // Mask Bearer tokens
  sanitized = sanitized.replace(BEARER_PATTERN, 'Bearer ***MASKED***');

  // Mask domain user credentials
  sanitized = sanitized.replace(DOMAIN_USER_PATTERN, '$1\\***MASKED***');

  // Mask emails
  sanitized = sanitized.replace(EMAIL_PATTERN, '***MASKED_EMAIL***');

  // Mask private IPs
  sanitized = sanitized.replace(PRIVATE_IP_PATTERN, '***MASKED_IP***');

  return sanitized;
}
