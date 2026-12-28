import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminActionProvider } from '@/components/actions/AdminActionProvider';
import { HomeCardsManager } from '@/components/home-cards/HomeCardsManager';
import type { HomeCard } from '@/lib/types';
import en from '../../messages/en.json';

const { refresh, request } = vi.hoisted(() => ({ refresh: vi.fn(), request: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
vi.mock('@/lib/client-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/client-api')>()),
  adminClientRequest: request,
}));

const text = (title: string) => ({
  title,
  subtitle: '',
  description: '',
  buttonLabel: 'Open',
  stats: [{ value: '20 kr', label: 'Price' }],
});
const card = (id: string): HomeCard => ({
  id,
  position: 0,
  isActive: true,
  imageUrl: '/a.jpg',
  linkUrl: '/events',
  content: { fa: text(`${id} fa`), sv: text(`${id} sv`), en: text(`${id} en`) },
});

const setup = (cards: HomeCard[]) =>
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <AdminActionProvider>
        <HomeCardsManager cards={cards} />
      </AdminActionProvider>
    </NextIntlClientProvider>
  );

describe('home cards manager', () => {
  beforeEach(() => {
    refresh.mockReset();
    request.mockReset().mockResolvedValue({ success: true });
  });

  it('edits the text of one language and drops blank facts', async () => {
    setup([card('a')]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const swedish = screen.getByRole('group', { name: 'Swedish' });
    fireEvent.change(within(swedish).getByLabelText('Title'), { target: { value: 'Ny titel' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const [path, options] = request.mock.calls[0];
    expect(path).toBe('home-cards/a');
    expect(options.body).toMatchObject({ isActive: false, imageUrl: '/a.jpg', linkUrl: '/events' });
    expect(options.body.content.sv).toEqual({ ...text('Ny titel') });
    expect(options.body.content.fa.title).toBe('a fa');
  });

  it('uploads an image for a new card, and refuses one that is too large', async () => {
    request.mockResolvedValueOnce({ data: { url: 'http://api.test/uploads/home/x.webp' } });
    const { container } = setup([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add card' }));
    const form = container.querySelector('form') as HTMLFormElement;
    fireEvent.submit(form);
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an image first.');

    const big = new File(['x'], 'big.png');
    Object.defineProperty(big, 'size', { value: 5 * 1024 * 1024 + 1 });
    fireEvent.change(screen.getByLabelText('Image'), { target: { files: [big] } });
    expect(screen.getByRole('alert')).toHaveTextContent('larger than 5 MB');
    expect(request).not.toHaveBeenCalled();

    const file = new File(['x'], 'a.png');
    fireEvent.change(screen.getByLabelText('Image'), { target: { files: [file] } });
    await waitFor(() =>
      expect(container.querySelector('img')).toHaveAttribute('src', 'http://api.test/uploads/home/x.webp')
    );
    expect(request).toHaveBeenCalledWith('home-cards/image', { method: 'POST', body: file });
    fireEvent.submit(form);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(request.mock.calls[1][0]).toBe('home-cards');
  });

  it('moves a card and asks before deleting one', async () => {
    setup([card('a'), card('b')]);
    const down = screen.getAllByRole('button', { name: 'Move down' });
    expect(down[1]).toBeDisabled();
    fireEvent.click(down[0]);
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('home-cards/order', { method: 'POST', body: { ids: ['b', 'a'] } })
    );
    // The old order is stale until the refreshed list arrives.
    expect(screen.getAllByRole('button', { name: 'Move up' })[1]).toBeDisabled();

    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[1]);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('b en');
    expect(request).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(request).toHaveBeenLastCalledWith('home-cards/b/delete', { method: 'POST', body: {} }));
  });
});
