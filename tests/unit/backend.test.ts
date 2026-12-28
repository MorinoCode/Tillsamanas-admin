import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiError, backendRequest } from '@/lib/backend';

function response(status: number, body: unknown, raw = false): Response {
  return new Response(raw ? String(body) : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('backendRequest', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('ADMIN_API_URL', 'http://api.test/moderation/');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends raw bytes unchanged', async () => {
    fetchMock.mockResolvedValueOnce(response(201, { success: true }));
    const body = new Uint8Array([1, 2]);
    await backendRequest('/home-cards/image', { token: 'tok', method: 'POST', body });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.body).toBe(body);
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/octet-stream');
  });

  it('forwards the bearer token, body and user agent', async () => {
    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: { id: 'r1' } }));
    await expect(
      backendRequest('/reports/r1/read', {
        token: 'tok',
        method: 'POST',
        body: { value: 1 },
        userAgent: 'Browser/1',
      })
    ).resolves.toEqual({ success: true, data: { id: 'r1' } });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://api.test/moderation/reports/r1/read');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"value":1}');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect((init.headers as Record<string, string>)['User-Agent']).toBe('Browser/1');
  });

  it('rejects a path without a leading slash and a non-http base', async () => {
    await expect(backendRequest('reports')).rejects.toThrow('must start with /');
    vi.stubEnv('ADMIN_API_URL', 'ftp://api.test');
    await expect(backendRequest('/me')).rejects.toThrow('http(s)');
    vi.stubEnv('ADMIN_API_URL', '');
    fetchMock.mockResolvedValueOnce(response(200, { success: true }));
    await expect(backendRequest('/me')).resolves.toEqual({ success: true });
  });

  it('requires HTTPS for a remote API in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ADMIN_API_URL', 'http://api.test/moderation');
    await expect(backendRequest('/me')).rejects.toThrow('must use HTTPS');

    vi.stubEnv('ADMIN_API_URL', 'http://127.0.0.1:4000/moderation');
    fetchMock.mockResolvedValueOnce(response(200, { success: true }));
    await expect(backendRequest('/me')).resolves.toEqual({ success: true });
  });

  it('maps HTTP refusals to stable codes', async () => {
    const cases: [number, unknown, string][] = [
      [401, { message: 'no' }, 'SESSION_EXPIRED'],
      [403, { message: 'no' }, 'FORBIDDEN'],
      [429, { message: 'slow' }, 'RATE_LIMITED'],
      [500, {}, 'ADMIN_API_ERROR'],
      [400, {}, 'REQUEST_FAILED'],
      [400, { code: 'CUSTOM' }, 'CUSTOM'],
    ];
    for (const [status, body, code] of cases) {
      fetchMock.mockResolvedValueOnce(response(status, body));
      await expect(backendRequest('/me')).rejects.toMatchObject({ status, code });
    }
  });

  it('rejects a 200 with success false', async () => {
    fetchMock.mockResolvedValueOnce(response(200, { success: false, message: 'no' }));
    await expect(backendRequest('/me')).rejects.toMatchObject({
      status: 200,
      code: 'REQUEST_FAILED',
      message: 'no',
    });
  });

  it('rejects invalid JSON and network failures', async () => {
    fetchMock.mockResolvedValueOnce(response(200, 'not-json', true));
    await expect(backendRequest('/me')).rejects.toMatchObject({ code: 'INVALID_ADMIN_RESPONSE' });
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(backendRequest('/me')).rejects.toMatchObject({ code: 'ADMIN_API_UNAVAILABLE' });
  });

  it('accepts an empty successful response', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 200 }));
    await expect(backendRequest('/me')).resolves.toEqual({});
  });

  it('exposes a typed error', () => {
    const error = new AdminApiError(409, 'CONFLICT', 'Already done');
    expect(error.name).toBe('AdminApiError');
    expect(error.message).toBe('Already done');
  });
});
