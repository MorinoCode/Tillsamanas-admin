import { expect, test, type Page } from '@playwright/test';

const email = 'mona@example.test';
const password = 'correct horse';
const code = '123456';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Authenticator or recovery code')).toBeVisible();
  await page.getByLabel('Authenticator or recovery code').fill(code);
  await page.getByRole('button', { name: 'Open admin desk' }).click();
  await page.waitForURL('**/overview');
}

test('signs in with MFA, shows the dashboard and signs out', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'The desk, at a glance' })).toBeVisible();
  await expect(page.getByText('Signed in as Mona Moderator')).toBeVisible();
  await expect(page.getByText('Pending reports')).toBeVisible();
  await expect(page.getByText('Mona Moderator', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await page.waitForURL('**/login');
  await expect(page.getByRole('heading', { name: 'Open the admin desk' })).toBeVisible();
});

test('resolves a profile report after a step-up reauthentication', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);
  await page.getByRole('link', { name: 'Reports' }).first().click();
  await page.getByRole('link', { name: /Open/ }).first().click();

  await expect(page.getByRole('heading', { name: 'Harassment in a direct message' })).toBeVisible();
  await expect(page.getByText('A profile report also suspends the member.')).toBeVisible();

  await page.getByRole('button', { name: 'Resolve report' }).click();
  const confirm = page.getByRole('dialog', { name: 'Resolve this report?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Resolve report' }).click();

  const reauth = page.getByRole('dialog', { name: 'Confirm this action' });
  await expect(reauth).toBeVisible();
  await reauth.getByLabel('Password').fill(password);
  await reauth.getByLabel('Authenticator or recovery code').fill(code);
  await reauth.getByRole('button', { name: 'Confirm' }).click();

  await page.waitForURL('**/reports');
  await expect(page.getByText('No reports in this queue')).toBeVisible();
  const state = await request.get('http://127.0.0.1:4999/__state');
  expect(await state.json()).toMatchObject({ reauthenticated: true, resolved: true });
});

test('opens the appeal, host, session and audit screens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);

  await page.getByRole('link', { name: 'Appeals' }).first().click();
  await expect(page.getByRole('heading', { name: 'Appeals', exact: true })).toBeVisible();
  await expect(page.getByText('No appeals here')).toBeVisible();

  await page.getByRole('link', { name: 'Host reviews' }).first().click();
  await expect(page.getByRole('heading', { name: 'Host reviews', exact: true })).toBeVisible();
  await expect(page.getByText('No host requests')).toBeVisible();

  await page.getByRole('link', { name: 'Sessions' }).first().click();
  await expect(page.getByRole('heading', { name: 'Sessions', exact: true })).toBeVisible();
  await expect(page.getByText('This browser')).toBeVisible();

  await page.getByRole('link', { name: 'Audit' }).first().click();
  await expect(page.getByRole('heading', { name: 'Audit', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Moderation actions', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign-in events', exact: true })).toBeVisible();
});

test('keeps the mobile shell usable without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page);
  await expect(page.getByRole('navigation', { name: 'Admin sections' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reports' }).first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(1);

  await page.getByRole('link', { name: 'Reports' }).first().click();
  await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible();
  const tableOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(tableOverflow).toBeLessThanOrEqual(1);
});
