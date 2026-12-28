import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_JSON_BODY_BYTES, readBoundedJson } from '@/lib/http';
import type { AdminSession } from '@/lib/types';

const { readSessionMock, backendRequestMock } = vi.hoisted(() => ({
  readSessionMock: vi.fn(),
  backendRequestMock: vi.fn(),
}));

vi.mock('@/lib/session', () => ({
  readSession: readSessionMock,
  createSession: vi.fn(() => session),
  sealSession: vi.fn(() => 'sealed'),
  sessionCookieOptions: vi.fn(() => ({})),
  SESSION_COOKIE: 'tills_admin_session',
}));
vi.mock('@/lib/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/backend')>();
  return { ...actual, backendRequest: backendRequestMock };
});

import { POST as login } from '@/app/api/session/login/route';
import { POST as reauth } from '@/app/api/session/reauth/route';
import { POST as proxyPost } from '@/app/api/moderation/[...path]/route';

const session: AdminSession = {
  token: 'moderator-token',
  exp: Math.floor(Date.now() / 1000) + 600,
  moderator: { id: 'mod-1', name: 'Mona Moderator', email: 'mona@example.test' },
};

const BASE_HEADERS = {
  host: 'admin.test',
  origin: 'http://admin.test',
  'content-type': 'application/json',
};

function jsonRequest(
  url: string,
  body: string,
  headers: Record<string, string> = {}
): Request {
  return new Request(url, {
    method: 'POST',
    headers: { ...BASE_HEADERS, ...headers },
    body,
  });
}

function streamRequest(url: string, chunks: string[]): Request {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  const init = {
    method: 'POST',
    headers: BASE_HEADERS,
    body: stream,
    duplex: 'half',
  } as RequestInit & { duplex: 'half' };
  return new Request(url, init);
}

function context(path: string[]) {
  return { params: Promise.resolve({ path }) };
}

describe('readBoundedJson', () => {
  it('parses a small JSON body, including one spread across chunks', async () => {
    const single = await readBoundedJson(jsonRequest('http://admin.test/api', '{"a":1}'));
    expect(single).toEqual({ ok: true, body: { a: 1 } });

    const multi = await readBoundedJson(
      streamRequest('http://admin.test/api', ['{"a":', '1', ',"b":"x"}'])
    );
    expect(multi).toEqual({ ok: true, body: { a: 1, b: 'x' } });
  });

  it('accepts a body exactly at the cap and ignores a non-numeric Content-Length', async () => {
    const exact = JSON.stringify({ v: 'x'.repeat(MAX_JSON_BODY_BYTES - 8) });
    expect(exact.length).toBe(MAX_JSON_BODY_BYTES);
    const atCap = await readBoundedJson(jsonRequest('http://admin.test/api', exact));
    expect(atCap.ok).toBe(true);

    const nonNumeric = await readBoundedJson(
      jsonRequest('http://admin.test/api', '{"a":1}', { 'content-length': 'abc' })
    );
    expect(nonNumeric).toEqual({ ok: true, body: { a: 1 } });
  });

  it('rejects an oversized Content-Length before reading the body', async () => {
    const result = await readBoundedJson(
      jsonRequest('http://admin.test/api', '{}', {
        'content-length': String(MAX_JSON_BODY_BYTES + 1),
      })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(413);
      expect(result.response.headers.get('cache-control')).toBe('no-store');
      expect(await result.response.json()).toEqual({
        success: false,
        code: 'PAYLOAD_TOO_LARGE',
        message: 'The request body is too large.',
      });
    }
  });

  it('rejects a streamed body that grows past the cap without a Content-Length', async () => {
    const result = await readBoundedJson(
      streamRequest('http://admin.test/api', [
        '{"a":"',
        'x'.repeat(MAX_JSON_BODY_BYTES),
        '"}',
      ])
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(413);
      expect(await result.response.json()).toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
    }
  });

  it('answers 400 for a missing, malformed or unreadable body', async () => {
    const empty = new Request('http://admin.test/api', {
      method: 'POST',
      headers: BASE_HEADERS,
    });
    const missing = await readBoundedJson(empty);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.response.status).toBe(400);
      expect(await missing.response.json()).toMatchObject({ code: 'INVALID_BODY' });
    }

    const malformed = await readBoundedJson(jsonRequest('http://admin.test/api', 'not json'));
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.response.status).toBe(400);
      expect(await malformed.response.json()).toMatchObject({ code: 'INVALID_BODY' });
    }

    const failingStream = new ReadableStream<Uint8Array>({
      pull() {
        throw new Error('stream failed');
      },
    });
    const unreadable = await readBoundedJson(
      new Request('http://admin.test/api', {
        method: 'POST',
        headers: BASE_HEADERS,
        body: failingStream,
        duplex: 'half',
      } as RequestInit & { duplex: 'half' })
    );
    expect(unreadable.ok).toBe(false);
    if (!unreadable.ok) {
      expect(unreadable.response.status).toBe(400);
    }
  });
});

describe('bounded JSON on admin routes', () => {
  beforeEach(() => {
    readSessionMock.mockReset();
    backendRequestMock.mockReset();
    readSessionMock.mockResolvedValue(session);
  });

  it('rejects an oversized login body and accepts a valid login', async () => {
    const tooLarge = await login(
      jsonRequest('http://admin.test/api/session/login', '{}', {
        'content-length': String(MAX_JSON_BODY_BYTES + 100),
      })
    );
    expect(tooLarge.status).toBe(413);
    expect(await tooLarge.json()).toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
    expect(backendRequestMock).not.toHaveBeenCalled();

    backendRequestMock.mockResolvedValueOnce({
      success: true,
      data: {
        token: 'moderator-token',
        moderator: { id: 'mod-1', name: 'Mona Moderator', email: 'mona@example.test' },
      },
    });
    const valid = await login(
      jsonRequest(
        'http://admin.test/api/session/login',
        JSON.stringify({ email: 'mona@example.test', password: 'correct horse battery staple' })
      )
    );
    expect(valid.status).toBe(200);
    expect(backendRequestMock).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'mona@example.test', password: 'correct horse battery staple' },
      userAgent: null,
    });
  });

  it('rejects oversized bodies on reauth and the moderation proxy', async () => {
    const reauthResponse = await reauth(
      streamRequest('http://admin.test/api/session/reauth', ['x'.repeat(20000)])
    );
    expect(reauthResponse.status).toBe(413);
    expect(backendRequestMock).not.toHaveBeenCalled();

    const proxyResponse = await proxyPost(
      streamRequest('http://admin.test/api/moderation/reports/r1/read', ['x'.repeat(20000)]),
      context(['reports', 'r1', 'read'])
    );
    expect(proxyResponse.status).toBe(413);
    expect(await proxyResponse.json()).toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
    expect(backendRequestMock).not.toHaveBeenCalled();
  });

  it('forwards an image larger than the JSON cap as bytes, up to 5 MB', async () => {
    backendRequestMock.mockResolvedValueOnce({ success: true });
    const image = 'x'.repeat(MAX_JSON_BODY_BYTES * 2);
    const url = 'http://admin.test/api/moderation/home-cards/image';
    const sent = await proxyPost(streamRequest(url, [image]), context(['home-cards', 'image']));
    expect(sent.status).toBe(200);
    const [path, options] = backendRequestMock.mock.calls[0];
    expect(path).toBe('/home-cards/image');
    expect(options.body).toBeInstanceOf(Uint8Array);
    expect(options.body.byteLength).toBe(image.length);

    const tooLarge = await proxyPost(
      jsonRequest(url, 'x', { 'content-length': String(5 * 1024 * 1024 + 1) }),
      context(['home-cards', 'image'])
    );
    expect(tooLarge.status).toBe(413);
    expect(backendRequestMock).toHaveBeenCalledTimes(1);
  });
});
