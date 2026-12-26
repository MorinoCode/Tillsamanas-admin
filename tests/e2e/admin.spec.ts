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
  await expect(page.getByText('Suspended member', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign-in events', exact: true })).toBeVisible();
  await expect(page.getByText('Signed in', { exact: true })).toBeVisible();
});

test('switches to Persian, renders RTL and covers the screens in Persian', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/login');

  await page.getByRole('link', { name: 'Persian' }).click();
  await expect(page.getByRole('heading', { name: 'باز کردن میز مدیریت' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('یک میز برای گزارش‌ها، اعتراض‌ها و نشست‌های پشت جامعه.')).toBeVisible();

  await page.getByLabel('ایمیل').fill(email);
  await page.getByLabel('گذرواژه').fill(password);
  await page.getByRole('button', { name: 'ادامه' }).click();
  await expect(page.getByLabel('کد برنامهٔ احراز هویت یا بازیابی')).toBeVisible();
  await page.getByLabel('کد برنامهٔ احراز هویت یا بازیابی').fill(code);
  await page.getByRole('button', { name: 'باز کردن میز مدیریت' }).click();
  await page.waitForURL('**/overview');

  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'میز مدیریت در یک نگاه' })).toBeVisible();
  await expect(page.getByText('واردشده به‌عنوان Mona Moderator')).toBeVisible();
  await expect(page.getByText('گزارش‌های در انتظار')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'بخش‌های مدیریت' }).first()).toBeVisible();

  await page.getByRole('link', { name: 'گزارش‌ها' }).first().click();
  await expect(page.getByRole('heading', { name: 'گزارش‌ها', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'بازکردن' }).first().click();
  await expect(page.getByRole('heading', { name: 'Harassment in a direct message' })).toBeVisible();
  await expect(page.getByText('گزارش پروفایل، عضو را نیز معلق می‌کند.')).toBeVisible();

  await page.getByRole('button', { name: 'حل گزارش' }).click();
  const resolveDialog = page.getByRole('dialog', { name: 'این گزارش حل شود؟' });
  await expect(resolveDialog).toBeVisible();
  await expect(resolveDialog).toContainText('گزارش‌دهنده نتیجه را دریافت می‌کند.');
  await resolveDialog.getByRole('button', { name: 'حل گزارش' }).click();
  const reauthDialog = page.getByRole('dialog', { name: 'تأیید این کار' });
  await expect(reauthDialog).toBeVisible();
  await expect(reauthDialog.getByLabel('گذرواژه')).toBeVisible();
  await expect(reauthDialog.getByLabel('کد برنامهٔ احراز هویت یا بازیابی')).toBeVisible();
  await reauthDialog.getByRole('button', { name: 'لغو' }).click();
  await expect(page.getByText('اقدام لغو شد.')).toBeVisible();

  await page.getByRole('link', { name: 'اعتراض‌ها' }).first().click();
  await expect(page.getByRole('heading', { name: 'اعتراض‌ها', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'بررسی', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'بررسی تعلیق' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'پذیرش اعتراض' })).toBeVisible();

  await page.getByRole('link', { name: 'بررسی‌های میزبان' }).first().click();
  await expect(page.getByRole('heading', { name: 'بررسی‌های میزبان', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'تأیید میزبانی' })).toBeVisible();

  await page.getByRole('link', { name: 'نشست‌ها' }).first().click();
  await expect(page.getByRole('heading', { name: 'نشست‌ها', exact: true })).toBeVisible();
  await expect(page.getByText('این مرورگر')).toBeVisible();

  await page.getByRole('link', { name: 'ممیزی' }).first().click();
  await expect(page.getByRole('heading', { name: 'ممیزی', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'اقدام‌های مدیریتی' })).toBeVisible();
  await expect(page.getByText('تعلیق عضو', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'رویدادهای ورود' })).toBeVisible();
  await expect(page.getByText('ورود موفق', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'اعمال محدودیت' }).first().click();
  await expect(page.getByRole('heading', { name: 'اعضا و محتوا' })).toBeVisible();
  await page.getByLabel('یافتن عضو').fill('Nima');
  await page.getByRole('button', { name: 'جست‌وجو', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'انتخاب «Nima Target» به‌عنوان عضو' })
  ).toBeVisible();
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(desktopOverflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/overview');
  await expect(page.getByRole('heading', { name: 'میز مدیریت در یک نگاه' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('navigation', { name: 'بخش‌های مدیریت' })).toBeVisible();
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(mobileOverflow).toBeLessThanOrEqual(1);
  await page.getByRole('link', { name: 'گزارش‌ها' }).first().click();
  await expect(page.getByRole('heading', { name: 'گزارش‌ها', exact: true })).toBeVisible();
  const mobileTableOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(mobileTableOverflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/enforcement');
  await expect(page.getByRole('heading', { name: 'اعضا و محتوا' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: 'انگلیسی' }).click();
  await expect(page.getByRole('heading', { name: 'Members and content' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(new URL(page.url()).pathname).toBe('/enforcement');
});

test('follows the browser language before a choice is saved', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fa-IR' });
  const page = await context.newPage();
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'باز کردن میز مدیریت' })).toBeVisible();
  await context.close();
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
