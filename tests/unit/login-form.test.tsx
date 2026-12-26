import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { LoginForm } from '@/components/login/LoginForm';
import en from '../../messages/en.json';
import fa from '../../messages/fa.json';

const fetchMock = vi.fn();

function response(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderForm(ui: React.ReactElement, locale: 'en' | 'fa' = 'en') {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === 'fa' ? fa : en}>
      {ui}
    </NextIntlClientProvider>
  );
}

describe('LoginForm', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('explains that the account has no admin role', () => {
    renderForm(<LoginForm expired={false} denied />);

    expect(screen.getByRole('alert')).toHaveTextContent('does not have access to the admin desk');
  });

  it('shows wrong credentials when sign-in returns 401', async () => {
    fetchMock.mockResolvedValueOnce(
      response(401, { success: false, message: 'Invalid moderator credentials' })
    );
    const user = userEvent.setup();
    renderForm(<LoginForm expired={false} />);

    await user.type(screen.getByLabelText('Email'), 'mona@example.test');
    await user.type(screen.getByLabelText('Password'), 'wrong password');
    await user.click(screen.getByRole('button', { name: 'Open admin desk' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The email or password is not correct.');
  });

  it('renders the Persian form and signs in directly in one step', async () => {
    fetchMock.mockResolvedValueOnce(
      response(200, { success: true, data: { moderator: { id: 'mod-1' } } })
    );
    const user = userEvent.setup();
    renderForm(<LoginForm expired={false} denied />, 'fa');

    expect(screen.getByRole('heading', { name: fa.login.form.title })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(fa.login.errors.denied);

    await user.type(screen.getByLabelText(fa.login.form.email), 'mona@example.test');
    await user.type(screen.getByLabelText(fa.login.form.password), 'correct horse');
    await user.click(screen.getByRole('button', { name: fa.login.form.openDesk }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/session/login',
      expect.objectContaining({ method: 'POST' })
    );
    expect(screen.queryByLabelText(fa.login.form.code)).not.toBeInTheDocument();
  });
});
