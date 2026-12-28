'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { adminClientRequest } from '@/lib/client-api';
import type { HomeMember } from '@/lib/types';
import { SecureActionButton } from '@/components/actions/SecureActionButton';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/StateBlock';
import { HomeMemberEditor } from './HomeMemberEditor';

export function HomeMembersManager({ members }: { members: HomeMember[] }) {
  const router = useRouter();
  const locale = useLocale() === 'fa' ? 'fa' : 'en';
  const t = useTranslations('homeMembers');
  const tCards = useTranslations('homeCards');
  /** A member card id, `new`, or null while only the list shows. */
  const [editing, setEditing] = useState<string | null>(null);

  const closeEditor = () => setEditing(null);
  const handleSaved = () => {
    closeEditor();
    router.refresh();
  };

  return (
    <div className="mt-5 space-y-4">
      {editing === 'new' ? (
        <HomeMemberEditor onSaved={handleSaved} onCancel={closeEditor} />
      ) : (
        <button type="button" className="admin-btn-primary" onClick={() => setEditing('new')}>
          {tCards('add')}
        </button>
      )}

      {members.length === 0 ? (
        <section className="admin-card">
          <EmptyState title={tCards('emptyTitle')} body={t('emptyBody')} />
        </section>
      ) : (
        <ul className="space-y-4">
          {members.map((member) => {
            const text = member.content[locale];
            if (editing === member.id) {
              return (
                <li key={member.id}>
                  <HomeMemberEditor member={member} onSaved={handleSaved} onCancel={closeEditor} />
                </li>
              );
            }
            return (
              <li key={member.id} className="admin-card flex flex-col gap-4 p-4 sm:flex-row">
                {/* eslint-disable-next-line @next/next/no-img-element -- hosts are not known at build time */}
                <img
                  src={member.imageUrl}
                  alt=""
                  width={112}
                  height={132}
                  className="h-32 w-28 shrink-0 rounded-lg bg-raised object-cover"
                />
                <div className="min-w-0 flex-1">
                  <Badge tone={member.isActive ? 'APPROVED' : 'DISMISSED'}>
                    {member.isActive ? tCards('visible') : tCards('hidden')}
                  </Badge>
                  <h2 className="mt-2 text-lg font-semibold">
                    {[text.name, member.age].filter(Boolean).join(', ')}
                  </h2>
                  <p className="text-xs text-muted">{text.city}</p>
                  <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6 text-ink/80">{text.bio}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="admin-btn-secondary" onClick={() => setEditing(member.id)}>
                      {tCards('edit')}
                    </button>
                    <SecureActionButton
                      label={tCards('delete')}
                      pendingLabel={tCards('deleting')}
                      confirmTitle={tCards('deleteTitle')}
                      confirmBody={tCards('deleteBody', { title: text.name })}
                      variant="danger"
                      action={() =>
                        adminClientRequest(`home-members/${member.id}/delete`, { method: 'POST', body: {} })
                      }
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
