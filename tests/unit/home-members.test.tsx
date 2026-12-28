import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminActionProvider } from '@/components/actions/AdminActionProvider';
import { HomeMembersManager } from '@/components/home-members/HomeMembersManager';
import type { HomeMember } from '@/lib/types';
import en from '../../messages/en.json';

const { refresh, request } = vi.hoisted(() => ({ refresh: vi.fn(), request: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
vi.mock('@/lib/client-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/client-api')>()),
  adminClientRequest: request,
}));

const text = (name: string) => ({ name, city: 'Uppsala', bio: '', interests: ['Poetry'] });
const member = (id: string, change: Partial<HomeMember> = {}): HomeMember => ({
  id,
  isActive: true,
  imageUrl: '/a.jpg',
  age: 29,
  content: { fa: text(`${id} fa`), sv: text(`${id} sv`), en: text(`${id} en`) },
  ...change,
});

const setup = (members: HomeMember[]) =>
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <AdminActionProvider>
        <HomeMembersManager members={members} />
      </AdminActionProvider>
    </NextIntlClientProvider>
  );
const type = (scope: HTMLElement, label: string, value: string) =>
  fireEvent.change(within(scope).getByLabelText(label), { target: { value } });

describe('home members manager', () => {
  beforeEach(() => {
    refresh.mockReset();
    request.mockReset().mockResolvedValue({ success: true });
  });

  it('edits one language, clears the age and drops blank interests', async () => {
    setup([member('a')]);
    expect(screen.getByRole('heading', { name: 'a en, 29' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const swedish = screen.getByRole('group', { name: 'Swedish' });
    type(swedish, 'Name', 'Sara');
    type(swedish, 'Short introduction', 'Fika');
    type(swedish, 'Interest 3', 'Musik');
    type(document.body, 'Age (optional)', '');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    const [path, options] = request.mock.calls[0];
    expect(path).toBe('home-members/a');
    expect(options.body).toEqual({
      isActive: false,
      imageUrl: '/a.jpg',
      age: null,
      content: {
        fa: text('a fa'),
        sv: { name: 'Sara', city: 'Uppsala', bio: 'Fika', interests: ['Poetry', 'Musik'] },
        en: text('a en'),
      },
    });
  });

  it('needs a photo before it creates a card', async () => {
    request.mockResolvedValueOnce({ data: { url: 'http://api.test/uploads/home/x.webp' } });
    const { container } = setup([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add card' }));
    const form = container.querySelector('form') as HTMLFormElement;
    fireEvent.submit(form);
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an image first.');

    fireEvent.change(screen.getByLabelText('Image'), { target: { files: [new File(['x'], 'a.png')] } });
    await waitFor(() => expect(container.querySelector('img')).toBeInTheDocument());
    type(document.body, 'Age (optional)', '31');
    fireEvent.submit(form);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(request.mock.calls[1][0]).toBe('home-members');
    expect(request.mock.calls[1][1].body).toMatchObject({
      age: 31,
      imageUrl: 'http://api.test/uploads/home/x.webp',
    });
  });

  it('shows a hidden card without an age and asks before deleting it', async () => {
    setup([member('b', { isActive: false, age: null })]);
    expect(screen.getByText('Hidden')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'b en' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('b en');
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('home-members/b/delete', { method: 'POST', body: {} })
    );
  });
});
