import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminClientRequest,
  ClientApiError,
  errorMessage,
  isReauthRequired,
  type ErrorMessageKey,
} from '@/lib/client-api';
import en from '../../messages/en.json';
import fa from '../../messages/fa.json';

const tEn = (key: ErrorMessageKey) => en.errors[key];
const tFa = (key: ErrorMessageKey) => fa.errors[key];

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

  it('sends a file as raw bytes', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"success":true}', { status: 201 }));
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    await adminClientRequest('home-cards/image', { method: 'POST', body: file });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.body).toBe(file);
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/octet-stream');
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

describe('errorMessage', () => {
  it('maps a missing or non-coded error to the generic action failure', () => {
    expect(errorMessage(new Error('x'), tEn)).toBe(en.errors.actionFailed);
    expect(errorMessage(null, tEn)).toBe(en.errors.actionFailed);
    expect(errorMessage('boom', tEn)).toBe(en.errors.actionFailed);
    expect(errorMessage({ status: 'nope', code: 'X', message: 'y' }, tEn)).toBe(en.errors.actionFailed);
    expect(errorMessage({ status: 400, code: 'X' }, tEn)).toBe(en.errors.actionFailed);
  });

  it('maps the important failures', () => {
    expect(errorMessage(new ClientApiError(401, 'SESSION_EXPIRED', 'x'), tEn)).toBe(
      en.errors.sessionExpired
    );
    expect(errorMessage(new ClientApiError(401, 'OTHER', 'x'), tEn)).toBe(en.errors.sessionExpired);
    expect(errorMessage(new ClientApiError(403, 'REAUTH_REQUIRED', 'x'), tEn)).toBe(
      en.errors.reauthRequired
    );
    expect(errorMessage(new ClientApiError(0, 'NETWORK', 'x'), tEn)).toBe(en.errors.network);
    expect(errorMessage(new ClientApiError(502, 'INVALID_RESPONSE', 'x'), tEn)).toBe(
      en.errors.invalidResponse
    );
    expect(errorMessage(new ClientApiError(400, 'INVALID_BODY', 'x'), tEn)).toBe(
      en.errors.invalidInput
    );
    expect(errorMessage(new ClientApiError(403, 'CSRF_REJECTED', 'x'), tEn)).toBe(
      en.errors.blocked
    );
    expect(errorMessage(new ClientApiError(429, 'RATE_LIMITED', 'x'), tEn)).toBe(
      en.errors.tooManyAttempts
    );
    expect(errorMessage(new ClientApiError(404, 'NOT_FOUND', 'x'), tEn)).toBe(
      en.errors.notFoundRecord
    );
    expect(errorMessage(new ClientApiError(502, 'DOWN', 'x'), tEn)).toBe(en.errors.apiUnavailable);
    expect(errorMessage(new ClientApiError(409, 'CONFLICT', 'Already decided'), tEn)).toBe(
      en.errors.conflict
    );
    expect(errorMessage(new ClientApiError(400, 'BAD', 'Fix the field'), tEn)).toBe(
      en.errors.invalidInput
    );
    expect(errorMessage(new ClientApiError(0, 'REAUTH_CANCELLED', 'x'), tEn)).toBe(
      en.errors.cancelled
    );
    expect(errorMessage(new ClientApiError(418, 'TEAPOT', 'x'), tEn)).toBe(en.errors.actionFailed);
  });

  it('returns the same failures in Persian and never leaks English server text', () => {
    expect(errorMessage(new ClientApiError(429, 'RATE_LIMITED', 'x'), tFa)).toBe(
      fa.errors.tooManyAttempts
    );
    expect(errorMessage(new ClientApiError(0, 'NETWORK', 'x'), tFa)).toBe(fa.errors.network);
    expect(errorMessage(new Error('x'), tFa)).toBe(fa.errors.actionFailed);
    expect(errorMessage(new ClientApiError(409, 'CONFLICT', 'Report is already resolved'), tFa)).toBe(
      fa.errors.conflict
    );
    expect(errorMessage(new ClientApiError(400, 'BAD', 'A reason is required.'), tFa)).toBe(
      fa.errors.invalidInput
    );
  });

  it('recognizes only the reauth code', () => {
    expect(isReauthRequired(new ClientApiError(403, 'REAUTH_REQUIRED', 'x'))).toBe(true);
    expect(isReauthRequired(new ClientApiError(403, 'CSRF_REJECTED', 'x'))).toBe(false);
    expect(isReauthRequired(new Error('x'))).toBe(false);
  });
});
