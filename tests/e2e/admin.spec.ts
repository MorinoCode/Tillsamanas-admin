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

test('applies direct member and content enforcement', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);

  await page.getByRole('link', { name: 'Enforcement' }).first().click();
  await expect(page.getByRole('heading', { name: 'Members and content' })).toBeVisible();

  await page.getByLabel('Find a member').fill('Nima');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const useMember = page.getByRole('button', { name: 'Use Nima Target as the member' });
  await expect(useMember).toBeVisible();
  await useMember.click();
  await expect(page.getByLabel('Member ID')).toHaveValue('u2');
  await expect(
    page.getByText('Selected Nima Target. Review the member before acting.')
  ).toBeVisible();

  await page.getByLabel('Suspension days').fill('7');
  await page.getByLabel('Reason', { exact: true }).fill('Repeated harassment');
  await page.getByRole('button', { name: 'Suspend member', exact: true }).click();
  const suspendDialog = page.getByRole('dialog', { name: 'Suspend this member?' });
  await expect(suspendDialog).toContainText('u2');
  await suspendDialog.getByRole('button', { name: 'Suspend member', exact: true }).click();

  const reauth = page.getByRole('dialog', { name: 'Confirm this action' });
  await expect(reauth).toBeVisible();
  await reauth.getByLabel('Password').fill(password);
  await reauth.getByLabel('Authenticator or recovery code').fill(code);
  await reauth.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Member suspended.')).toBeVisible();

  let state = await (await request.get('http://127.0.0.1:4999/__state')).json();
  expect(state).toMatchObject({ memberSuspended: true });

  await page.getByRole('button', { name: 'Unsuspend member', exact: true }).click();
  const unsuspendDialog = page.getByRole('dialog', { name: 'Lift this suspension?' });
  await unsuspendDialog.getByRole('button', { name: 'Unsuspend member', exact: true }).click();
  await expect(page.getByText('Member unsuspended.')).toBeVisible();

  await page.getByLabel('Event ID').fill('e1');
  await page.getByLabel('Reason (optional)').fill('Graphic content');
  await page.getByRole('button', { name: 'Hide event', exact: true }).click();
  const hideDialog = page.getByRole('dialog', { name: 'Hide this event?' });
  await expect(hideDialog).toContainText('e1');
  await hideDialog.getByRole('button', { name: 'Hide event', exact: true }).click();
  await expect(page.getByText('Event hidden.')).toBeVisible();

  state = await (await request.get('http://127.0.0.1:4999/__state')).json();
  expect(state).toMatchObject({ memberSuspended: false, hiddenContent: 'EVENT' });

  await page.getByRole('button', { name: 'Restore event', exact: true }).click();
  const restoreDialog = page.getByRole('dialog', { name: 'Restore this event?' });
  await restoreDialog.getByRole('button', { name: 'Restore event', exact: true }).click();
  await expect(page.getByText('Event visible.')).toBeVisible();
});

test('opens the appeal, host, session and audit screens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page);

  await page.getByRole('link', { name: 'Appeals' }).first().click();
  await expect(page.getByRole('heading', { name: 'Appeals', exact: true })).toBeVisible();
  await expect(page.getByText('Nima Target')).toBeVisible();
  await page.getByRole('link', { name: 'Review', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Review the suspension' })).toBeVisible();
  await expect(page.getByText('Please review this suspension.')).toBeVisible();
  await expect(page.getByText('nima@example.test')).toBeVisible();

  await page.getByRole('link', { name: 'Host reviews' }).first().click();
  await expect(page.getByRole('heading', { name: 'Host reviews', exact: true })).toBeVisible();
  await expect(page.getByText('Please verify my hosting request.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve hosting' })).toBeVisible();

  await page.getByRole('link', { name: 'Sessions' }).first().click();
  await expect(page.getByRole('heading', { name: 'Sessions', exact: true })).toBeVisible();
  await expect(page.getByText('This browser')).toBeVisible();

  await page.getByRole('link', { name: 'Audit' }).first().click();
  await expect(page.getByRole('heading', { name: 'Audit', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Moderation actions', exact: true })).toBeVisible();
  await expect(page.getByText('USER_SUSPENDED')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign-in events', exact: true })).toBeVisible();
  await expect(page.getByText('LOGIN_SUCCEEDED')).toBeVisible();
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
