import { describe, expect, it } from 'vitest';
import { classifyOrderLoadError } from './loadErrorKind';

describe('classifyOrderLoadError', () => {
  it('treats a missing order as not found', () => {
    expect(classifyOrderLoadError(new Error('Order not found.'))).toBe('not_found');
  });
  it('treats a refusal as forbidden', () => {
    expect(classifyOrderLoadError(new Error('You do not have access to this order.'))).toBe('forbidden');
    expect(classifyOrderLoadError(new Error('Forbidden'))).toBe('forbidden');
  });
  it('treats a timeout or anything else as a load failure', () => {
    const timeout = new Error('The request timed out.');
    timeout.name = 'TimeoutError';
    expect(classifyOrderLoadError(timeout)).toBe('failed');
    expect(classifyOrderLoadError(new Error('Gateway error (HTTP 522).'))).toBe('failed');
    expect(classifyOrderLoadError('boom')).toBe('failed');
  });
});
