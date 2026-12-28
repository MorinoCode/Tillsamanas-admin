export type ReportStatus = 'PENDING' | 'REVIEWED' | 'DISMISSED';
export type ReportQueue = 'newest' | 'unread' | 'urgent' | 'overdue';
export type ReportTarget = 'PROFILE' | 'EVENT' | 'MESSAGE';
export type AppealStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type HostReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Person {
  id: string;
  name: string | null;
  email: string;
  deletedAt: string | null;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: ReportTarget;
  targetId: string;
  targetUserId: string | null;
  reason: string;
  details: string | null;
  status: ReportStatus;
  readAt: string | null;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolutionNote: string | null;
  reporter: Person;
  targetUser: Person | null;
}

export interface ReportList {
  queue: ReportQueue;
  count: number;
  hasMore: boolean;
  nextCursor: string | null;
  data: Report[];
}

export interface Appeal {
  id: string;
  userId: string;
  suspensionReason: string;
  suspendedUntil: string | null;
  message: string;
  status: AppealStatus;
  createdAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  decisionNote: string | null;
  user: Person;
}

export interface AppealList {
  count: number;
  hasMore: boolean;
  nextCursor: string | null;
  data: Appeal[];
}

export interface HostReview {
  id: string;
  userId: string;
  note: string | null;
  status: HostReviewStatus;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
    city: string | null;
    isVerified: boolean;
    canHostOverride: boolean;
    createdAt: string;
    deletedAt: string | null;
  };
}

export const HOME_CARD_LANGUAGES = ['fa', 'sv', 'en'] as const;
export type HomeCardLanguage = (typeof HOME_CARD_LANGUAGES)[number];

export interface HomeCardText {
  title: string;
  subtitle: string;
  description: string;
  buttonLabel: string;
  stats: Array<{ value: string; label: string }>;
}

export interface HomeCard {
  id: string;
  position: number;
  isActive: boolean;
  imageUrl: string;
  linkUrl: string;
  content: Record<HomeCardLanguage, HomeCardText>;
}

export interface HomeMemberText {
  name: string;
  city: string;
  bio: string;
  interests: string[];
}

export interface HomeMember {
  id: string;
  isActive: boolean;
  imageUrl: string;
  age: number | null;
  content: Record<HomeCardLanguage, HomeMemberText>;
}

export interface SessionRow {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  reauthenticatedAt: string | null;
  revokedAt: string | null;
  revokedReason: string | null;
  current: boolean;
}

export interface ModerationAction {
  id: string;
  moderatorId: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  metadata: unknown;
  createdAt: string;
  moderator: { name: string; email: string };
}

export interface AuthEvent {
  id: string;
  moderatorId: string | null;
  email: string;
  event: string;
  sessionId: string | null;
  ip: string | null;
  userAgent: string | null;
  reason: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface Stats {
  pendingReports: number;
  unreadReports: number;
  overdueReports: number;
  urgentReports: number;
  oldestPendingReportAt: string | null;
  pendingHostReviews: number;
  pendingAppeals: number;
  sla: {
    owner: string | null;
    backup: string | null;
    escalationEmail: string | null;
    firstResponseHours: number;
    urgentHours: number;
  };
}

export interface MemberSummary {
  id: string;
  name: string | null;
  email: string | null;
  city: string | null;
  isVerified: boolean;
  isDemo: boolean;
  deletedAt: string | null;
  suspendedAt: string | null;
  suspendedUntil: string | null;
  createdAt: string;
}

export interface MemberSearchPage {
  count: number;
  hasMore: boolean;
  nextCursor: string | null;
  data: MemberSummary[];
}

export interface CommunityAnalytics {
  weeklySignups: Array<{ weekStart: string; count: number }>;
  topCities: Array<{ city: string; members: number; upcomingEvents: number }>;
  events: {
    totalUpcoming: number;
    avgFillRatePercent: number;
    cancellationRatePercent: number;
  };
  reports: {
    pending: number;
    resolvedLast30d: number;
    avgResponseHours: number;
  };
}

export interface Moderator {
  id: string;
  name: string;
  email: string;
}

export interface AdminSession {
  token: string;
  moderator: Moderator;
  exp: number;
}
