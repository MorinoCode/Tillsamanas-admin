import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { createSession, sealSession, unsealSession } from '../../lib/session';

interface Fixtures {
  api: string;
  moderator: { email: string; password: string; totpSecret: string };
  member: { id: string; email: string; password: string };
}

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

test('real backend: moderator login, suspend/unsuspend and member-token rejection', async ({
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

  // 3. A real moderator suspends the member through the panel, including the
  //    existing password + TOTP step-up dialog.
  await page.getByRole('link', { name: 'Enforcement' }).first().click();
  await expect(page.getByRole('heading', { name: 'Members and content' })).toBeVisible();
  await page.getByLabel('Member ID').fill(member.id);
  await page.getByLabel('Suspension days').fill('3');
  await page.getByLabel('Reason', { exact: true }).fill('CI real-backend proof');
  await page.getByRole('button', { name: 'Suspend member', exact: true }).click();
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
  console.log('real_suspend=passed');

  // 4. The suspended member's real login is refused.
  const suspendedLogin = await memberLogin(request, api, member);
  expect(suspendedLogin.status()).toBe(403);
  expect(((await suspendedLogin.json()) as { code?: string }).code).toBe(
    'ACCOUNT_SUSPENDED'
  );
  console.log('real_suspended_login_refused=passed');

  // 5. The same real moderator lifts the suspension; the member can sign in.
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

  // 6. A member token sealed into the admin cookie is refused by the live role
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
});
