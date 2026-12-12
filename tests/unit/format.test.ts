import { describe, expect, it, vi, afterEach } from 'vitest';
import { formatDate, formatRelative, personName, shortId } from '@/lib/format';

afterEach(() => vi.useRealTimers());

describe('format helpers', () => {
  it('formats valid dates and rejects empty or invalid values', () => {
    expect(formatDate('2026-12-12T10:30:00.000Z')).toContain('12 Dec 2026');
    expect(formatDate(null)).toBe('—');
    expect(formatDate('not-a-date')).toBe('—');
  });

  it('formats relative minutes, hours and days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T10:00:00.000Z'));
    expect(formatRelative('2026-12-12T10:30:00.000Z')).toBe('in 30 minutes');
    expect(formatRelative('2026-12-12T13:00:00.000Z')).toBe('in 3 hours');
    expect(formatRelative('2026-12-10T10:00:00.000Z')).toBe('2 days ago');
    expect(formatRelative(null)).toBe('—');
    expect(formatRelative('bad')).toBe('—');
  });

  it('shortens ids and chooses a person label', () => {
    expect(shortId('short')).toBe('short');
    expect(shortId('1234567890abcdef')).toBe('12345678…');
    expect(personName({ name: 'Mona', email: 'm@test' })).toBe('Mona');
    expect(personName({ name: null, email: 'm@test' })).toBe('m@test');
    expect(personName(null)).toBe('Unknown member');
  });
});
