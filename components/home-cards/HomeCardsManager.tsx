'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { adminClientRequest } from '@/lib/client-api';
import type { HomeCard } from '@/lib/types';
import { SecureActionButton } from '@/components/actions/SecureActionButton';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/StateBlock';
import { HomeCardEditor } from './HomeCardEditor';

export function HomeCardsManager({ cards }: { cards: HomeCard[] }) {
  const router = useRouter();
  const locale = useLocale() === 'fa' ? 'fa' : 'en';
  const t = useTranslations('homeCards');
  /** A card id, `new`, or null while only the list shows. */
  const [editing, setEditing] = useState<string | null>(null);
  /** The list a move was sent from: a second move must wait for the refreshed one. */
  const [movedList, setMovedList] = useState<HomeCard[] | null>(null);
  const isMoving = movedList === cards;

  const closeEditor = () => setEditing(null);
  const handleSaved = () => {
    closeEditor();
    router.refresh();
  };

  const move = async (from: number, to: number) => {
    const ids = cards.map((card) => card.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    setMovedList(cards);
    try {
      return await adminClientRequest('home-cards/order', { method: 'POST', body: { ids } });
    } catch (error) {
      setMovedList(null);
      throw error;
    }
  };

  return (
    <div className="mt-5 space-y-4">
      {editing === 'new' ? (
        <HomeCardEditor onSaved={handleSaved} onCancel={closeEditor} />
      ) : (
        <button type="button" className="admin-btn-primary" onClick={() => setEditing('new')}>
          {t('add')}
        </button>
      )}

      {cards.length === 0 ? (
        <section className="admin-card">
          <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
        </section>
      ) : (
        <ol className="space-y-4">
          {cards.map((card, index) => {
            const text = card.content[locale];
            if (editing === card.id) {
              return (
                <li key={card.id}>
                  <HomeCardEditor card={card} onSaved={handleSaved} onCancel={closeEditor} />
                </li>
              );
            }
            return (
              <li key={card.id} className="admin-card flex flex-col gap-4 p-4 sm:flex-row">
                {/* eslint-disable-next-line @next/next/no-img-element -- hosts are not known at build time */}
                <img
                  src={card.imageUrl}
                  alt=""
                  width={112}
                  height={132}
                  className="h-32 w-28 shrink-0 rounded-lg bg-raised object-cover"
                />
                <div className="min-w-0 flex-1">
                  <Badge tone={card.isActive ? 'APPROVED' : 'DISMISSED'}>
                    {card.isActive ? t('visible') : t('hidden')}
                  </Badge>
                  <h2 className="mt-2 text-lg font-semibold">{text.title}</h2>
                  <p className="text-xs text-muted">{text.subtitle}</p>
                  <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6 text-ink/80">{text.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="admin-btn-secondary" onClick={() => setEditing(card.id)}>
                      {t('edit')}
                    </button>
                    <SecureActionButton
                      label={t('moveUp')}
                      disabled={isMoving || index === 0}
                      action={() => move(index, index - 1)}
                    />
                    <SecureActionButton
                      label={t('moveDown')}
                      disabled={isMoving || index === cards.length - 1}
                      action={() => move(index, index + 1)}
                    />
                    <SecureActionButton
                      label={t('delete')}
                      pendingLabel={t('deleting')}
                      confirmTitle={t('deleteTitle')}
                      confirmBody={t('deleteBody', { title: text.title })}
                      variant="danger"
                      action={() => adminClientRequest(`home-cards/${card.id}/delete`, { method: 'POST', body: {} })}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
