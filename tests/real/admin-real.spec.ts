import { spawnSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { createSession, sealSession, unsealSession } from '../../lib/session';

interface Fixtures {
  api: string;
  moderator: { email: string; password: string; totpSecret: string };
  member: { id: string; email: string; password: string; name: string };
}

const SEARCH_DEPENDENCY =
  'Member search requires MorinoCode/Tillsamanas-backend PR #6 ' +
  '(branch feat/moderation-member-search), which adds GET /moderation/users. ' +
  'Merge backend #6 before admin PR #1 ' +
  '(https://github.com/MorinoCode/Tillsamanas-admin/pull/1).';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decode(value: string): Buffer {
  const normalized = value.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let current = 0;
  const bytes: number[] = [];
  for (const char of normalized) {
    current = (current << 5) | BASE32.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((current >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function totpCode(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const digest = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** 6).padStart(6, '0');
}

function loadFixtures(): Fixtures {
  const file =
    process.env.REAL_BACKEND_FIXTURES || path.resolve('tests/real/.fixtures.json');
  return JSON.parse(readFileSync(file, 'utf8')) as Fixtures;
}

async function memberLogin(
  request: APIRequestContext,
  api: string,
  member: Fixtures['member']
) {
  return request.post(`${api}/auth/login`, {
    data: { email: member.email, password: member.password },
  });
}

function assertNoResidue() {
  const result = spawnSync(process.execPath, ['tests/real/cleanup.mjs'], {
    stdio: 'inherit',
    env: process.env,
  });
  expect(result.status, 'cleanup exits 0 with no proof rows').toBe(0);
  console.log('real_cleanup=passed');
}

type SearchHttpResponse = { status(): number; json(): Promise<unknown> };

async function assertSearchEndpointAvailable(response: SearchHttpResponse) {
  const status = response.status();
  let errorCode = '';
  if (status === 502) {
    try {
      errorCode = ((await response.json()) as { code?: string }).code ?? '';
    } catch {
      errorCode = '';
    }
  }
  // A missing Express route returns HTML, so the BFF maps it to 502
  // INVALID_ADMIN_RESPONSE instead of a JSON 404. Treat that exact shape as a
  // missing endpoint too, and name the backend dependency in the failure.
  if (status === 404 || status === 405 || (status === 502 && errorCode === 'INVALID_ADMIN_RESPONSE')) {
    throw new Error(
      `Member search is unavailable (HTTP ${status} ${errorCode || 'no JSON body'}). ` +
        SEARCH_DEPENDENCY
    );
  }
  expect(status, 'the real member search returns 200').toBe(200);
}

async function searchByEmail(page: Page, member: Fixtures['member']) {
  await page.getByLabel('Find a member').fill(member.email);
  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/moderation/users' && response.request().method() === 'GET';
  });
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await assertSearchEndpointAvailable(await responsePromise);

  const results = page.getByRole('region', { name: 'Member search results' });
  await expect(results.getByText('1 member found.')).toBeVisible();
  await expect(results.getByText(member.name, { exact: true })).toHaveCount(1);
  await expect(results).toContainText(member.email);
  await expect(results).toContainText(member.id);
  await expect(results.getByRole('button', { name: /Use .* as the member/ })).toHaveCount(1);
  return results;
}

test('real backend: member search, selected suspend/unsuspend and member-token rejection', async ({
  page,
  browser,
  request,
}) => {
  const fixtures = loadFixtures();
  const { api, moderator, member } = fixtures;

  // 1. A real moderator signs in through the panel with a real TOTP.
  await page.goto('/login');
  await page.getByLabel('Email').fill(moderator.email);
  await page.getByLabel('Password').fill(moderator.password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Authenticator or recovery code')).toBeVisible();
  await page
    .getByLabel('Authenticator or recovery code')
    .fill(totpCode(moderator.totpSecret));
  await page.getByRole('button', { name: 'Open admin desk' }).click();
  await page.waitForURL('**/overview');
  await expect(page.getByRole('heading', { name: 'The desk, at a glance' })).toBeVisible();
  console.log('real_login=passed');

  // 2. A real member token cannot access the moderation API.
  const memberSignIn = await memberLogin(request, api, member);
  expect(memberSignIn.status()).toBe(200);
  const memberToken = ((await memberSignIn.json()) as { data?: { token?: string } }).data?.token;
  if (typeof memberToken !== 'string') {
    throw new Error('member login did not return an access token');
  }

  const refused = await request.get(`${api}/moderation/me`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  expect(refused.status()).toBe(401);
  const refusedBody = (await refused.json()) as { success?: boolean; data?: unknown };
  expect(refusedBody.success).not.toBe(true);
  expect(refusedBody.data).toBeUndefined();
  console.log('real_member_token_refused=passed');

  // 3. The real Enforcement desk searches PostgreSQL by email and fills the
  //    member id from the selected row. It never types the raw id.
  await page.getByRole('link', { name: 'Enforcement' }).first().click();
  await expect(page.getByRole('heading', { name: 'Members and content' })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  const desktopResults = await searchByEmail(page, member);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    'desktop enforcement page has no horizontal overflow'
  ).toBeLessThanOrEqual(1);
  await expect(page.getByRole('searchbox', { name: 'Find a member' })).toBeVisible();
  await expect(page.getByLabel('Member ID')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Suspend member', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unsuspend member', exact: true })).toBeVisible();
  await desktopResults.getByRole('button', { name: /Use .* as the member/ }).click();
  await expect(page.getByLabel('Member ID')).toHaveValue(member.id);
  await expect(page.getByText(/^Selected /)).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    'desktop page with the selected member has no horizontal overflow'
  ).toBeLessThanOrEqual(1);
  console.log('real_member_search_desktop=passed');

  // 4. The same search at 375px returns the same row without page overflow.
  await page.setViewportSize({ width: 375, height: 812 });
  const mobileResults = await searchByEmail(page, member);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    '375px enforcement page has no horizontal overflow'
  ).toBeLessThanOrEqual(1);
  await mobileResults.getByRole('button', { name: /Use .* as the member/ }).click();
  await expect(page.getByLabel('Member ID')).toHaveValue(member.id);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    '375px page with the selected member has no horizontal overflow'
  ).toBeLessThanOrEqual(1);
  console.log('real_member_search_375=passed');

  // 5. Suspend the member selected by search, with the real step-up dialog.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByLabel('Member ID')).toHaveValue(member.id);
  await page.getByLabel('Suspension days').fill('3');
  await page.getByLabel('Reason', { exact: true }).fill('CI real-backend proof');
  const suspendButton = page.getByRole('button', { name: 'Suspend member', exact: true });
  await expect(suspendButton).toBeEnabled();
  await suspendButton.click();
  const suspendDialog = page.getByRole('dialog', { name: 'Suspend this member?' });
  await expect(suspendDialog).toContainText(member.id);
  await suspendDialog.getByRole('button', { name: 'Suspend member', exact: true }).click();

  const reauth = page.getByRole('dialog', { name: 'Confirm this action' });
  await expect(reauth).toBeVisible();
  await reauth.getByLabel('Password').fill(moderator.password);
  await reauth
    .getByLabel('Authenticator or recovery code')
    .fill(totpCode(moderator.totpSecret));
  await reauth.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Member suspended.')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    'desktop page after suspension has no horizontal overflow'
  ).toBeLessThanOrEqual(1);
  console.log('real_suspend=passed');

  // The backend audit row must name the member selected from search.
  const audit = await page.request.get('/api/moderation/actions');
  expect(audit.status(), 'moderation actions are readable').toBe(200);
  const auditRows = ((await audit.json()) as {
    data?: Array<{ action: string; targetType: string; targetId: string; reason: string | null }>;
  }).data;
  const recorded = (auditRows || []).filter(
    (row) => row.action === 'USER_SUSPENDED' && row.targetId === member.id
  );
  expect(recorded, 'one USER_SUSPENDED row for the searched member').toHaveLength(1);
  expect(recorded[0]).toMatchObject({
    action: 'USER_SUSPENDED',
    targetType: 'USER',
    targetId: member.id,
    reason: 'CI real-backend proof',
  });
  console.log('real_search_suspend_audit=passed');

  // 6. The suspended member's real login is refused.
  const suspendedLogin = await memberLogin(request, api, member);
  expect(suspendedLogin.status()).toBe(403);
  expect(((await suspendedLogin.json()) as { code?: string }).code).toBe(
    'ACCOUNT_SUSPENDED'
  );
  console.log('real_suspended_login_refused=passed');

  // 7. The same real moderator lifts the suspension; the member can sign in.
  await page.getByRole('button', { name: 'Unsuspend member', exact: true }).click();
  const unsuspendDialog = page.getByRole('dialog', { name: 'Lift this suspension?' });
  await unsuspendDialog.getByRole('button', { name: 'Unsuspend member', exact: true }).click();
  await expect(page.getByText('Member unsuspended.')).toBeVisible();
  console.log('real_unsuspend=passed');

  const restoredLogin = await memberLogin(request, api, member);
  expect(restoredLogin.status()).toBe(200);
  const restoredToken = ((await restoredLogin.json()) as { data?: { token?: string } }).data
    ?.token;
  if (typeof restoredToken !== 'string') {
    throw new Error('restored member login did not return an access token');
  }
  console.log('real_restored_login=passed');

  // 8. A member token sealed into the admin cookie is refused by the live role
  //    check: the panel redirects to sign-in and renders no desk data.
  const adminOrigin = new URL(page.url()).origin;
  const sealed = sealSession(
    createSession(restoredToken, {
      id: 'proof-member',
      name: 'Proof Member',
      email: member.email,
    })
  );
  expect(unsealSession(sealed)?.moderator.id).toBe('proof-member');
  const context = await browser.newContext();
  try {
    await context.addCookies([
      {
        name: 'tills_admin_session',
        value: sealed,
        url: adminOrigin,
      },
    ]);
    const denied = await context.newPage();
    await denied.goto(`${adminOrigin}/overview`);
    // expired=1 proves the cookie was accepted and the backend rejected the
    // member token; an unreadable cookie would redirect to /login without it.
    await expect(denied).toHaveURL(/\/login\?expired=1$/);
    await expect(
      denied.getByRole('heading', { name: 'Open the admin desk' })
    ).toBeVisible();
    await expect(
      denied.getByRole('heading', { name: 'The desk, at a glance' })
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
  console.log('real_member_admin_cookie_refused=passed');

  // The test itself must fail if cleanup leaves residue. The global teardown
  // and the shell trap repeat this after crashes that skip the test body.
  assertNoResidue();
});
