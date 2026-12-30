import { describe, expect, it } from 'vitest';
import { normalizeModerationPath } from '@/lib/paths';

describe('normalizeModerationPath', () => {
  it('accepts every route the admin panel uses', () => {
    const paths = [
      ['me'],
      ['stats'],
      ['analytics'],
      ['actions'],
      ['auth-events'],
      ['reports'],
      ['reports', 'r1'],
      ['reports', 'r1', 'evidence'],
      ['reports', 'r1', 'read'],
      ['reports', 'r1', 'resolve'],
      ['reports', 'r1', 'dismiss'],
      ['appeals'],
      ['appeals', 'a1'],
      ['appeals', 'a1', 'accept'],
      ['appeals', 'a1', 'reject'],
      ['home-cards'],
      ['home-cards', 'image'],
      ['home-cards', 'order'],
      ['home-cards', 'c1'],
      ['home-cards', 'c1', 'delete'],
      ['home-members'],
      ['home-members', 'p1'],
      ['home-members', 'p1', 'delete'],
      ['host-reviews'],
      ['host-reviews', 'h1', 'approve'],
      ['host-reviews', 'h1', 'reject'],
      ['users'],
      ['users', 'u1', 'suspend'],
      ['users', 'u1', 'unsuspend'],
      ['messages', 'm1', 'hide'],
      ['messages', 'm1', 'restore'],
      ['events', 'e1', 'hide'],
      ['events', 'e1', 'restore'],
      ['auth', 'sessions'],
      ['auth', 'sessions', 'revoke-others'],
      ['auth', 'sessions', 's1', 'revoke'],
    ];
    for (const path of paths) {
      expect(normalizeModerationPath(path), path.join('/')).toBe(`/${path.join('/')}`);
    }
  });

  it('rejects empty, dot, unknown and auth bootstrap paths', () => {
    expect(normalizeModerationPath([])).toBeNull();
    expect(normalizeModerationPath([''])).toBeNull();
    expect(normalizeModerationPath(['.'])).toBeNull();
    expect(normalizeModerationPath(['..'])).toBeNull();
    expect(normalizeModerationPath(['auth', 'login'])).toBeNull();
    expect(normalizeModerationPath(['auth', 'mfa'])).toBeNull();
    expect(normalizeModerationPath(['auth', 'logout'])).toBeNull();
    expect(normalizeModerationPath(['reports', 'r1', 'delete'])).toBeNull();
    expect(normalizeModerationPath(['home-cards', 'c1', 'hide'])).toBeNull();
    expect(normalizeModerationPath(['home-members', 'p1', 'hide'])).toBeNull();
    expect(normalizeModerationPath(['users', 'u1'])).toBeNull();
    expect(normalizeModerationPath(['users', 'u1', 'delete'])).toBeNull();
    expect(normalizeModerationPath(['events', 'e1', 'delete'])).toBeNull();
    expect(normalizeModerationPath(['messages', 'm1', 'delete'])).toBeNull();
    expect(normalizeModerationPath(['users', 'u1', 'suspend', 'extra'])).toBeNull();
    expect(normalizeModerationPath(['users', 'a'.repeat(129), 'suspend'])).toBeNull();
    expect(normalizeModerationPath(['reports', '../me'])).toBeNull();
    expect(normalizeModerationPath(['reports', 'r1', 'evidence', 'extra'])).toBeNull();
  });
});
