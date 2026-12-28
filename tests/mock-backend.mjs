import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT || 4999);
const TOKEN = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(
  JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: 'mod-1' })
).toString('base64url')}.test-signature`;

const moderator = { id: 'mod-1', name: 'Mona Moderator', email: 'mona@example.test' };
const report = {
  id: 'r1',
  reporterId: 'u1',
  targetType: 'PROFILE',
  targetId: 'u2',
  targetUserId: 'u2',
  reason: 'Harassment in a direct message',
  details: 'The member sent repeated hostile messages after a declined invite.',
  status: 'PENDING',
  readAt: null,
  createdAt: '2026-12-12T09:00:00.000Z',
  resolvedAt: null,
  resolvedBy: null,
  resolutionNote: null,
  reporter: { id: 'u1', name: 'Sara Reporter', email: 'sara@example.test', deletedAt: null },
  targetUser: { id: 'u2', name: 'Nima Target', email: 'nima@example.test', deletedAt: null },
};

const appeal = {
  id: 'a1',
  userId: 'u2',
  suspensionReason: 'Repeated harassment',
  suspendedUntil: '2026-12-19T09:00:00.000Z',
  message: 'Please review this suspension.',
  status: 'PENDING',
  createdAt: '2026-12-12T09:00:00.000Z',
  decidedAt: null,
  decidedBy: null,
  decisionNote: null,
  user: { id: 'u2', name: 'Nima Target', email: 'nima@example.test', deletedAt: null },
};

const hostReview = {
  id: 'h1',
  userId: 'u2',
  note: 'Please verify my hosting request.',
  status: 'PENDING',
  reviewedAt: null,
  reviewedBy: null,
  createdAt: '2026-12-12T09:00:00.000Z',
  user: {
    id: 'u2',
    name: 'Nima Target',
    email: 'nima@example.test',
    city: 'Stockholm',
    isVerified: false,
    canHostOverride: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
  },
};

const member = {
  id: 'u2',
  name: 'Nima Target',
  email: 'nima@example.test',
  city: 'Stockholm',
  isVerified: true,
  isDemo: false,
  deletedAt: null,
  suspendedAt: null,
  suspendedUntil: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const auditAction = {
  id: 'act-1',
  moderatorId: 'mod-1',
  action: 'USER_SUSPENDED',
  targetType: 'USER',
  targetId: 'u2',
  reason: 'Repeated harassment',
  metadata: null,
  createdAt: '2026-12-12T10:00:00.000Z',
  moderator: { name: moderator.name, email: moderator.email },
};

const authEvent = {
  id: 'evt-1',
  moderatorId: 'mod-1',
  email: moderator.email,
  event: 'LOGIN_SUCCEEDED',
  sessionId: 's1',
  ip: '127.0.0.1',
  userAgent: 'Playwright',
  reason: null,
  metadata: null,
  createdAt: '2026-12-12T10:00:00.000Z',
};

let reauthenticated = false;
let read = false;
let resolved = false;
let memberSuspended = false;
let hiddenContent = null;

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function body(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function authorized(req) {
  return req.headers.authorization === `Bearer ${TOKEN}`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);
  const path = url.pathname;
  const method = req.method || 'GET';

  if (path === '/health') return json(res, 200, { ok: true });
  if (path === '/__state') {
    return json(res, 200, { reauthenticated, read, resolved, memberSuspended, hiddenContent });
  }

  if (path === '/auth/login' && method === 'POST') {
    const input = await body(req);
    if (input.email !== 'mona@example.test' || input.password !== 'correct horse') {
      return json(res, 401, { success: false, message: 'Invalid moderator credentials' });
    }
    reauthenticated = false;
    read = false;
    resolved = false;
    memberSuspended = false;
    hiddenContent = null;
    return json(res, 200, {
      success: true,
      data: { mfaRequired: true, challengeToken: 'challenge-token-value-123456', expiresInSeconds: 300 },
    });
  }

  if (path === '/auth/mfa' && method === 'POST') {
    const input = await body(req);
    if (input.challengeToken !== 'challenge-token-value-123456' || input.code !== '123456') {
      return json(res, 401, { success: false, message: 'The authenticator code was not accepted.' });
    }
    return json(res, 200, {
      success: true,
      data: {
        token: TOKEN,
        moderator,
        session: { absoluteExpiresAt: new Date(Date.now() + 3600_000).toISOString() },
      },
    });
  }

  if (!authorized(req)) {
    return json(res, 401, { success: false, code: 'SESSION_EXPIRED', message: 'Moderator token required' });
  }

  if (path === '/auth/logout' && method === 'POST') return json(res, 200, { success: true });
  if (path === '/auth/reauth' && method === 'POST') {
    const input = await body(req);
    if (input.password !== 'correct horse' || input.code !== '123456') {
      return json(res, 401, { success: false, message: 'Re-authentication failed.' });
    }
    reauthenticated = true;
    return json(res, 200, { success: true, data: { validUntil: new Date(Date.now() + 300_000).toISOString() } });
  }
  if (path === '/me') {
    return json(res, 200, {
      success: true,
      data: {
        ...moderator,
        session: { id: 's1', reauthenticatedAt: null, idleExpiresAt: new Date().toISOString(), absoluteExpiresAt: new Date().toISOString() },
      },
    });
  }
  if (path === '/stats') {
    return json(res, 200, {
      success: true,
      data: {
        pendingReports: resolved ? 0 : 1,
        unreadReports: read ? 0 : 1,
        overdueReports: 0,
        urgentReports: 0,
        oldestPendingReportAt: '2026-12-12T09:00:00.000Z',
        pendingHostReviews: 0,
        pendingAppeals: 0,
        sla: {
          owner: 'Safety owner',
          backup: 'Safety backup',
          escalationEmail: 'safety@example.test',
          firstResponseHours: 24,
          urgentHours: 4,
          consoleUrl: 'http://127.0.0.1:3355',
        },
      },
    });
  }
  if (path === '/reports' && method === 'GET') {
    const pending = url.searchParams.get('status') === 'PENDING';
    const data = pending && resolved ? [] : [{ ...report, readAt: read ? '2026-12-12T10:00:00.000Z' : null }];
    return json(res, 200, { success: true, queue: url.searchParams.get('queue') || 'newest', count: data.length, hasMore: false, nextCursor: null, data });
  }
  if (path === '/reports/r1' && method === 'GET') {
    return json(res, 200, {
      success: true,
      data: {
        ...report,
        status: resolved ? 'REVIEWED' : 'PENDING',
        readAt: read ? '2026-12-12T10:00:00.000Z' : null,
        resolvedAt: resolved ? '2026-12-12T10:05:00.000Z' : null,
        resolutionNote: resolved ? 'Reviewed and suspended.' : null,
      },
    });
  }
  if (path === '/reports/r1/evidence' && method === 'GET') {
    return json(res, 200, { success: true, data: { reportId: 'r1', evidence: { message: 'Hello' }, snapshotAt: '2026-12-12T09:00:00.000Z' } });
  }
  if (path === '/reports/r1/read' && method === 'POST') {
    read = true;
    return json(res, 200, { success: true, data: { id: 'r1', readAt: '2026-12-12T10:00:00.000Z' } });
  }
  if (path === '/reports/r1/resolve' && method === 'POST') {
    if (!reauthenticated) {
      return json(res, 403, { success: false, code: 'REAUTH_REQUIRED', message: 'Confirm your password and authenticator code.' });
    }
    resolved = true;
    return json(res, 200, { success: true, message: 'Report resolved' });
  }
  if (path === '/reports/r1/dismiss' && method === 'POST') {
    resolved = true;
    return json(res, 200, { success: true, message: 'Report dismissed' });
  }
  if (path === '/appeals' && method === 'GET') return json(res, 200, { success: true, count: 1, hasMore: false, nextCursor: null, data: [appeal] });
  if (path === '/appeals/a1' && method === 'GET') return json(res, 200, { success: true, data: appeal });
  if (path === '/home-cards' && method === 'GET') return json(res, 200, { success: true, data: [] });
  if (path === '/home-members' && method === 'GET') return json(res, 200, { success: true, data: [] });
  if (path === '/host-reviews' && method === 'GET') return json(res, 200, { success: true, count: 1, data: [hostReview] });
  if (path === '/auth/sessions' && method === 'GET') {
    return json(res, 200, {
      success: true,
      data: [{ id: 's1', ip: '127.0.0.1', userAgent: 'Playwright', createdAt: new Date().toISOString(), lastSeenAt: new Date().toISOString(), idleExpiresAt: new Date().toISOString(), absoluteExpiresAt: new Date().toISOString(), reauthenticatedAt: null, revokedAt: null, revokedReason: null, current: true }],
    });
  }
  if (path === '/users' && method === 'GET') {
    const query = (url.searchParams.get('q') || '').trim().toLowerCase();
    if (query.length < 2) {
      return json(res, 400, { success: false, code: 'VALIDATION_ERROR', message: 'Search needs at least 2 characters.' });
    }
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 10, 1), 25);
    const matches = [member].filter(
      (row) =>
        row.id.toLowerCase() === query ||
        row.name.toLowerCase().includes(query) ||
        row.email?.toLowerCase().includes(query)
    );
    return json(res, 200, {
      success: true,
      count: matches.length,
      hasMore: false,
      nextCursor: null,
      data: matches.slice(0, limit).map((row) => ({
        ...row,
        suspendedAt: memberSuspended ? '2026-12-12T10:00:00.000Z' : null,
        suspendedUntil: memberSuspended ? '2026-12-19T10:00:00.000Z' : null,
      })),
    });
  }
  if (path === '/actions' && method === 'GET') return json(res, 200, { success: true, data: [auditAction] });
  if (path === '/auth-events' && method === 'GET') return json(res, 200, { success: true, count: 1, data: [authEvent] });
  if (path === '/auth/sessions/revoke-others' && method === 'POST') return json(res, 200, { success: true, data: { revoked: 0 } });

  const memberAction = path.match(/^\/users\/([^/]+)\/(suspend|unsuspend)$/);
  if (memberAction && method === 'POST') {
    if (!reauthenticated) {
      return json(res, 403, { success: false, code: 'REAUTH_REQUIRED', message: 'Confirm your password and authenticator code.' });
    }
    if (memberAction[1] !== 'u2') return json(res, 404, { success: false, message: 'User not found' });
    const input = await body(req);
    if (memberAction[2] === 'suspend' && (!input.reason || input.reason.length < 3)) {
      return json(res, 400, { success: false, code: 'VALIDATION_ERROR', message: 'A reason is required.' });
    }
    memberSuspended = memberAction[2] === 'suspend';
    return json(res, 200, { success: true, data: { id: 'u2', suspended: memberSuspended } });
  }

  const contentAction = path.match(/^\/(events|messages)\/([^/]+)\/(hide|restore)$/);
  if (contentAction && method === 'POST') {
    if (!reauthenticated) {
      return json(res, 403, { success: false, code: 'REAUTH_REQUIRED', message: 'Confirm your password and authenticator code.' });
    }
    const expectedId = contentAction[1] === 'events' ? 'e1' : 'm1';
    if (contentAction[2] !== expectedId) return json(res, 404, { success: false, message: 'Content not found' });
    const kind = contentAction[1] === 'events' ? 'EVENT' : 'MESSAGE';
    hiddenContent = contentAction[3] === 'hide' ? kind : null;
    return json(res, 200, { success: true });
  }

  return json(res, 404, { success: false, message: 'Not found in test backend' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`mock moderation API on http://127.0.0.1:${PORT}`);
});
