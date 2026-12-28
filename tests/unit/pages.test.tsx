import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Appeal, Report, Stats } from '@/lib/types';

const { requireModeratorMock, backendRequestMock } = vi.hoisted(() => ({
  requireModeratorMock: vi.fn(),
  backendRequestMock: vi.fn(),
}));

vi.mock('@/lib/server-auth', () => ({ requireModerator: requireModeratorMock }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/backend')>();
  return { ...actual, backendRequest: backendRequestMock };
});
vi.mock('next-intl/server', async () => {
  const { createTranslator } = await import('next-intl');
  const messages = (await import('../../messages/en.json')).default;
  const translate = createTranslator as unknown as (options: {
    locale: string;
    messages: typeof messages;
    namespace?: string;
  }) => unknown;
  return {
    getLocale: async () => 'en',
    getMessages: async () => messages,
    getTranslations: async (namespace?: string) =>
      translate({ locale: 'en', messages, namespace }),
  };
});

import OverviewPage from '@/app/(panel)/overview/page';
import ReportsPage from '@/app/(panel)/reports/page';
import ReportDetailPage from '@/app/(panel)/reports/[id]/page';
import AppealsPage from '@/app/(panel)/appeals/page';
import AppealDetailPage from '@/app/(panel)/appeals/[id]/page';
import HostReviewsPage from '@/app/(panel)/host-reviews/page';
import HomeCardsPage from '@/app/(panel)/home-cards/page';
import HomeMembersPage from '@/app/(panel)/home-members/page';
import SessionsPage from '@/app/(panel)/sessions/page';
import AuditPage from '@/app/(panel)/audit/page';
import EnforcementPage from '@/app/(panel)/enforcement/page';
import RootLayout from '@/app/layout';
import { IconDefs } from '@/components/icons';

const session = {
  token: 'moderator-token',
  exp: Math.floor(Date.now() / 1000) + 600,
  moderator: { id: 'mod-1', name: 'Mona Moderator', email: 'mona@example.test' },
};

const person = {
  id: 'u1',
  name: 'Sara Reporter',
  email: 'sara@example.test',
  deletedAt: null,
};

const report: Report = {
  id: 'r1',
  reporterId: 'u1',
  targetType: 'PROFILE',
  targetId: 'u2',
  targetUserId: 'u2',
  reason: 'Harassment',
  details: null,
  status: 'PENDING',
  readAt: null,
  createdAt: '2026-12-12T09:00:00.000Z',
  resolvedAt: null,
  resolvedBy: null,
  resolutionNote: null,
  reporter: person,
  targetUser: { ...person, id: 'u2', name: 'Nima Target', email: 'nima@example.test' },
};

const appeal: Appeal = {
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
  user: { ...person, id: 'u2', name: 'Nima Target', email: 'nima@example.test' },
};

const stats: Stats = {
  pendingReports: 1,
  unreadReports: 1,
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
  },
};

interface PageCase {
  name: string;
  render: () => Promise<unknown>;
  paths?: string[];
}

const pageCases: PageCase[] = [
  {
    name: 'overview',
    render: () => OverviewPage(),
    paths: ['/stats'],
  },
  {
    name: 'reports',
    render: () => ReportsPage({ searchParams: Promise.resolve({}) }),
    paths: ['/reports?queue=newest&status=PENDING'],
  },
  {
    name: 'report detail',
    render: () => ReportDetailPage({ params: Promise.resolve({ id: 'r1' }) }),
    paths: ['/reports/r1'],
  },
  {
    name: 'appeals',
    render: () => AppealsPage({ searchParams: Promise.resolve({}) }),
    paths: ['/appeals?status=PENDING'],
  },
  {
    name: 'appeal detail',
    render: () => AppealDetailPage({ params: Promise.resolve({ id: 'a1' }) }),
    paths: ['/appeals/a1'],
  },
  {
    name: 'host reviews',
    render: () => HostReviewsPage({ searchParams: Promise.resolve({}) }),
    paths: ['/host-reviews?status=PENDING'],
  },
  {
    name: 'home cards',
    render: () => HomeCardsPage(),
    paths: ['/home-cards'],
  },
  {
    name: 'home members',
    render: () => HomeMembersPage(),
    paths: ['/home-members'],
  },
  {
    name: 'sessions',
    render: () => SessionsPage(),
    paths: ['/auth/sessions'],
  },
  {
    name: 'audit',
    render: () => AuditPage(),
    paths: ['/actions', '/auth-events?limit=100'],
  },
  {
    name: 'enforcement',
    render: () => EnforcementPage(),
    paths: [],
  },
];

function responseFor(path: string) {
  if (path === '/stats') return { success: true, data: stats };
  if (path.startsWith('/reports?')) {
    return { success: true, queue: 'newest', count: 0, hasMore: false, nextCursor: null, data: [] };
  }
  if (path === '/reports/r1') return { success: true, data: report };
  if (path.startsWith('/appeals?')) {
    return { success: true, count: 0, hasMore: false, nextCursor: null, data: [] };
  }
  if (path === '/appeals/a1') return { success: true, data: appeal };
  if (path.startsWith('/host-reviews')) return { success: true, count: 0, data: [] };
  if (path === '/auth/sessions') return { success: true, data: [] };
  if (path === '/actions') return { success: true, data: [] };
  if (path.startsWith('/auth-events')) return { success: true, count: 0, data: [] };
  return { success: true, data: [] };
}

beforeEach(() => {
  requireModeratorMock.mockReset();
  backendRequestMock.mockReset();
  requireModeratorMock.mockResolvedValue({
    session,
    moderator: session.moderator,
  });
  backendRequestMock.mockImplementation(async (path: string) => responseFor(path));
});

describe.each(pageCases)('$name page', ({ render, paths = [] }) => {
  it('checks the live moderator role and loads only its real endpoint', async () => {
    const tree = await render();

    expect(tree).toBeTruthy();
    expect(requireModeratorMock).toHaveBeenCalledTimes(1);
    for (const path of paths) {
      expect(backendRequestMock).toHaveBeenCalledWith(path, { token: session.token });
    }
    if (paths.length === 0) {
      expect(backendRequestMock).not.toHaveBeenCalled();
    }
  });

  it('does not load data when the role guard rejects', async () => {
    requireModeratorMock.mockRejectedValueOnce(new Error('NEXT_REDIRECT:/login?denied=1'));

    await expect(render()).rejects.toThrow('NEXT_REDIRECT');
    expect(backendRequestMock).not.toHaveBeenCalled();
  });
});

describe('root layout', () => {
  it('mounts the shared icon gradient sheet once for every panel page', async () => {
    const tree = await RootLayout({ children: <div>panel</div> });
    expect(tree.props.lang).toBe('en');
    expect(tree.props.dir).toBe('ltr');

    const body = React.Children.toArray(tree.props.children).find(
      (child) => React.isValidElement(child) && child.type === 'body'
    ) as React.ReactElement<{ children?: React.ReactNode }>;
    expect(body).toBeDefined();
    const bodyChildren = React.Children.toArray(body.props.children);
    expect(
      bodyChildren.filter((child) => React.isValidElement(child) && child.type === IconDefs)
    ).toHaveLength(1);
  });
});
