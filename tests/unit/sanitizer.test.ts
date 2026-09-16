import { describe, it, expect } from 'vitest';
import { sanitizeLogMessage } from '@/lib/sanitizer';

describe('Log Sanitizer (Security & PII Masking)', () => {
  it('should mask sensitive passwords and keys in log text', () => {
    const raw = 'Connection failed with password=SuperSecretPassword123! on server';
    const clean = sanitizeLogMessage(raw);
    expect(clean).toContain('password=***MASKED***');
    expect(clean).not.toContain('SuperSecretPassword123!');
  });

  it('should mask Bearer authorization tokens', () => {
    const raw = 'HTTP Request with Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.xyz.abc header';
    const clean = sanitizeLogMessage(raw);
    expect(clean).toContain('Bearer ***MASKED***');
    expect(clean).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.xyz.abc');
  });

  it('should mask internal private IPv4 addresses (10.x, 192.168.x, 172.16-31.x)', () => {
    const raw = 'Socket timeout connecting to 10.10.0.7:5432 and replica 192.168.1.50:6184';
    const clean = sanitizeLogMessage(raw);
    expect(clean).toContain('***MASKED_IP***');
    expect(clean).not.toContain('10.10.0.7');
    expect(clean).not.toContain('192.168.1.50');
  });

  it('should mask domain user accounts in format DOMAIN\\User', () => {
    const raw = 'Guest processing authentication failure for CONTOSO\\administrator';
    const clean = sanitizeLogMessage(raw);
    expect(clean).toContain('CONTOSO\\***MASKED***');
    expect(clean).not.toContain('administrator');
  });

  it('should mask email addresses', () => {
    const raw = 'Notification alert dispatched to backup-admin@company.com';
    const clean = sanitizeLogMessage(raw);
    expect(clean).toContain('***MASKED_EMAIL***');
    expect(clean).not.toContain('backup-admin@company.com');
  });

  it('should handle null or undefined gracefully', () => {
    expect(sanitizeLogMessage(null)).toBe('');
    expect(sanitizeLogMessage(undefined)).toBe('');
  });
});
