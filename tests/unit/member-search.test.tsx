import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { MemberSearch } from '@/components/enforcement/MemberSearch';
import type { MemberSummary } from '@/lib/types';
import en from '../../messages/en.json';
import fa from '../../messages/fa.json';

const fetchMock = vi.fn();

function response(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const member: MemberSummary = {
  id: 'u2',
  name: 'Nima Target',
  email: 'nima@example.test',
  city: 'Stockholm',
  isVerified: true,
  isDemo: false,
  deletedAt: null,
  suspendedAt: null,
  suspendedUntil: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function renderSearch(onSelect: (member: MemberSummary) => void = vi.fn(), locale: 'en' | 'fa' = 'en') {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === 'fa' ? fa : en}>
      <MemberSearch onSelect={onSelect} />
    </NextIntlClientProvider>
  );
}

describe('MemberSearch', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('searches by name and selects a real member result', async () => {
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        count: 1,
        hasMore: false,
        nextCursor: null,
        data: [member],
      })
    );
    const onSelect = vi.fn();
    const user = userEvent.setup();
    renderSearch(onSelect);

    await user.type(screen.getByLabelText('Find a member'), 'Nima');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('Nima Target')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/moderation/users?q=Nima&limit=10',
      expect.objectContaining({ method: 'GET', credentials: 'same-origin' })
    );

    await user.click(screen.getByRole('button', { name: 'Use Nima Target as the member' }));
    expect(onSelect).toHaveBeenCalledWith(member);
  });

  it('pages through additional search results', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(200, {
          success: true,
          count: 1,
          hasMore: true,
          nextCursor: 'cursor-1',
          data: [member],
        })
      )
      .mockResolvedValueOnce(
        response(200, {
          success: true,
          count: 1,
          hasMore: false,
          nextCursor: null,
          data: [{ ...member, id: 'u3', name: 'Nima Two', email: 'nima2@example.test' }],
        })
      );
    const user = userEvent.setup();
    renderSearch(vi.fn());

    await user.type(screen.getByLabelText('Find a member'), 'Nima');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByText('Nima Target');
    await user.click(screen.getByRole('button', { name: 'Load more results' }));

    expect(await screen.findByText('Nima Two')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/moderation/users?q=Nima&limit=10&cursor=cursor-1',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('falls back to the id when a member has no name or email', async () => {
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        count: 1,
        hasMore: false,
        nextCursor: null,
        data: [{ ...member, name: null, email: null }],
      })
    );
    const user = userEvent.setup();
    renderSearch(vi.fn());

    await user.type(screen.getByLabelText('Find a member'), 'u2');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(
      await screen.findByRole('button', { name: 'Use u2 as the member' })
    ).toBeInTheDocument();
  });

  it('shows a safe error when the admin API is unavailable', async () => {
    fetchMock.mockResolvedValueOnce(
      response(503, { success: false, message: 'internal database detail' })
    );
    const user = userEvent.setup();
    renderSearch(vi.fn());

    await user.type(screen.getByLabelText('Find a member'), 'Nima');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The admin API is unavailable. Try again.');
    expect(alert).not.toHaveTextContent('internal database detail');
  });

  it('renders the Persian labels and result count', async () => {
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        count: 1,
        hasMore: false,
        nextCursor: null,
        data: [member],
      })
    );
    const user = userEvent.setup();
    renderSearch(vi.fn(), 'fa');

    await user.type(screen.getByLabelText(fa.memberSearch.find), 'Nima');
    await user.click(screen.getByRole('button', { name: fa.memberSearch.search }));

    expect(await screen.findByText(/عضو پیدا شد/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'انتخاب «Nima Target» به‌عنوان عضو' })
    ).toBeInTheDocument();
    expect(screen.getByText(fa.memberSearch.use)).toBeInTheDocument();
  });
});
