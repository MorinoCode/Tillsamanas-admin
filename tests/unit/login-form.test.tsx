import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from '@/components/login/LoginForm';

const fetchMock = vi.fn();

function response(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('LoginForm', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('explains that the account has no admin role', () => {
    render(<LoginForm expired={false} denied />);

    expect(screen.getByRole('alert')).toHaveTextContent('does not have access to the admin desk');
  });

  it('names the authenticator code, not the password, when MFA is rejected', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(200, {
          success: true,
          data: { mfaRequired: true, challengeToken: 'challenge-token-value-123456' },
        })
      )
      .mockResolvedValueOnce(
        response(401, { success: false, message: 'The authenticator code was not accepted.' })
      );
    const user = userEvent.setup();
    render(<LoginForm expired={false} />);

    await user.type(screen.getByLabelText('Email'), 'mona@example.test');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(
      await screen.findByLabelText('Authenticator or recovery code'),
      '000000'
    );
    await user.click(screen.getByRole('button', { name: 'Open admin desk' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The code was not accepted');
    expect(alert).not.toHaveTextContent('email or password');
  });
});
