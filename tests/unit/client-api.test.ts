import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  actionErrorMessage,
  adminClientRequest,
  ClientApiError,
  isReauthRequired,
} from '@/lib/client-api';

describe('adminClientRequest', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends JSON and returns the envelope', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { ok: 1 } }), { status: 200 })
    );
    await expect(
      adminClientRequest('reports/r1/read', { method: 'POST', body: { a: 1 } })
    ).resolves.toEqual({ success: true, data: { ok: 1 } });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/moderation/reports/r1/read');
    expect(init.credentials).toBe('same-origin');
    expect(init.body).toBe('{"a":1}');
  });

  it('maps network and invalid JSON failures', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(adminClientRequest('me')).rejects.toMatchObject({ code: 'NETWORK' });
    fetchMock.mockResolvedValueOnce(new Response('not-json', { status: 200 }));
    await expect(adminClientRequest('me')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('throws the server code and message', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false, code: 'REAUTH_REQUIRED', message: 'Step up' }), {
        status: 403,
      })
    );
    await expect(adminClientRequest('reports/r1/resolve')).rejects.toMatchObject({
      status: 403,
      code: 'REAUTH_REQUIRED',
      message: 'Step up',
    });
  });

  it('uses fallback code and message when the server gives none', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), { status: 400 })
    );
    await expect(adminClientRequest('me')).rejects.toMatchObject({
      status: 400,
      code: 'REQUEST_FAILED',
      message: 'The request failed.',
    });
  });

  it('returns the parsed envelope even with no success flag on 200', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ data: 1 }), { status: 200 }));
    await expect(adminClientRequest('me')).resolves.toEqual({ data: 1 });
  });
});

describe('actionErrorMessage', () => {
  it('maps the important failures', () => {
    expect(actionErrorMessage(new Error('x'))).toContain('action failed');
    expect(actionErrorMessage(new ClientApiError(401, 'SESSION_EXPIRED', 'x'))).toContain(
      'session expired'
    );
    expect(actionErrorMessage(new ClientApiError(403, 'REAUTH_REQUIRED', 'x'))).toContain(
      'authenticator'
    );
    expect(actionErrorMessage(new ClientApiError(403, 'CSRF_REJECTED', 'x'))).toContain(
      'blocked'
    );
    expect(actionErrorMessage(new ClientApiError(429, 'RATE_LIMITED', 'x'))).toContain('Too many');
    expect(actionErrorMessage(new ClientApiError(404, 'NOT_FOUND', 'x'))).toContain(
      'no longer exists'
    );
    expect(actionErrorMessage(new ClientApiError(409, 'CONFLICT', 'Already decided'))).toBe(
      'Already decided'
    );
    expect(actionErrorMessage(new ClientApiError(502, 'DOWN', 'x'))).toContain('unavailable');
    expect(actionErrorMessage(new ClientApiError(400, 'BAD', 'Fix the field'))).toBe('Fix the field');
  });

  it('recognizes only the reauth code', () => {
    expect(isReauthRequired(new ClientApiError(403, 'REAUTH_REQUIRED', 'x'))).toBe(true);
    expect(isReauthRequired(new ClientApiError(403, 'CSRF_REJECTED', 'x'))).toBe(false);
    expect(isReauthRequired(new Error('x'))).toBe(false);
  });
});
