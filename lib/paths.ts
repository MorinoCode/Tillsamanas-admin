const ID = '[A-Za-z0-9_-]{1,128}';

const ALLOWED = [
  /^me$/,
  /^stats$/,
  /^analytics$/,
  /^actions$/,
  /^auth-events$/,
  /^reports$/,
  new RegExp(`^reports/${ID}$`),
  new RegExp(`^reports/${ID}/evidence$`),
  new RegExp(`^reports/${ID}/(read|resolve|dismiss)$`),
  /^appeals$/,
  new RegExp(`^appeals/${ID}$`),
  new RegExp(`^appeals/${ID}/(accept|reject)$`),
  /^home-cards$/,
  /^home-cards\/(image|order)$/,
  new RegExp(`^home-cards/${ID}(/delete)?$`),
  /^home-members$/,
  new RegExp(`^home-members/${ID}(/delete)?$`),
  /^host-reviews$/,
  new RegExp(`^host-reviews/${ID}/(approve|reject)$`),
  /^users$/,
  new RegExp(`^users/${ID}/(suspend|unsuspend)$`),
  new RegExp(`^messages/${ID}/(hide|restore)$`),
  new RegExp(`^events/${ID}/(hide|restore)$`),
  /^auth\/sessions$/,
  /^auth\/sessions\/revoke-others$/,
  new RegExp(`^auth/sessions/${ID}/revoke$`),
];

/**
 * The browser sends a path under /api/moderation. Keep it relative, refuse
 * dot segments and only forward routes the admin panel actually uses.
 */
export function normalizeModerationPath(segments: string[]): string | null {
  if (segments.length === 0) return null;
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) return null;
  const path = segments.join('/');
  return ALLOWED.some((pattern) => pattern.test(path)) ? `/${path}` : null;
}
