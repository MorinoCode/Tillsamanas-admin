'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { HOME_CARD_LANGUAGES, type HomeCardLanguage, type HomeMember, type HomeMemberText } from '@/lib/types';
import { CardFormFooter, CardImageInput, CardImagePreview } from '@/components/home-cards/CardFormParts';
import { useCardForm } from '@/components/home-cards/useCardForm';

const INTEREST_SLOTS = [0, 1, 2];

/** The form always shows three interest fields; blank ones are dropped on save. */
function toDraft(text?: HomeMemberText): HomeMemberText {
  return {
    name: text?.name ?? '',
    city: text?.city ?? '',
    bio: text?.bio ?? '',
    interests: INTEREST_SLOTS.map((slot) => text?.interests[slot] ?? ''),
  };
}

const withoutBlankInterests = (text: HomeMemberText): HomeMemberText => ({
  ...text,
  interests: text.interests.filter((interest) => interest.trim()),
});

export function HomeMemberEditor({
  member,
  onSaved,
  onCancel,
}: {
  member?: HomeMember;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const t = useTranslations('homeMembers');
  const tEditor = useTranslations('homeCardEditor');
  const form = useCardForm(member?.imageUrl);
  const [age, setAge] = useState(member?.age?.toString() ?? '');
  const [isActive, setIsActive] = useState(member?.isActive ?? true);
  const [content, setContent] = useState(() => ({
    fa: toDraft(member?.content.fa),
    sv: toDraft(member?.content.sv),
    en: toDraft(member?.content.en),
  }));

  const setText = (lang: HomeCardLanguage, change: Partial<HomeMemberText>) =>
    setContent((all) => ({ ...all, [lang]: { ...all[lang], ...change } }));

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const body = {
      isActive,
      age: age ? Number(age) : null,
      content: {
        fa: withoutBlankInterests(content.fa),
        sv: withoutBlankInterests(content.sv),
        en: withoutBlankInterests(content.en),
      },
    };
    form.save(member ? `home-members/${member.id}` : 'home-members', body, onSaved);
  };

  return (
    <form onSubmit={save} className="admin-card space-y-5 p-5" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {member ? tEditor('editTitle') : tEditor('newTitle')}
      </h2>

      <div className="flex flex-col gap-4 sm:flex-row">
        <CardImagePreview imageUrl={form.imageUrl} />
        <div className="min-w-0 flex-1 space-y-4">
          <CardImageInput form={form} />
          <div>
            <label htmlFor={`${id}-age`} className="admin-label">
              {t('age')}
            </label>
            <input
              id={`${id}-age`}
              type="number"
              min={18}
              max={120}
              className="admin-input"
              value={age}
              onChange={(event) => setAge(event.target.value)}
            />
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5 accent-brand"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            {tEditor('isActive')}
          </label>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {HOME_CARD_LANGUAGES.map((lang) => {
          const text = content[lang];
          const field = (name: string) => `${id}-${lang}-${name}`;
          const dir = lang === 'fa' ? 'rtl' : 'ltr';
          return (
            <fieldset key={lang} className="min-w-0 space-y-3 rounded-lg border border-line p-4">
              <legend className="px-1 text-sm font-bold">{tEditor(lang)}</legend>
              {(['name', 'city'] as const).map((name) => (
                <div key={name}>
                  <label htmlFor={field(name)} className="admin-label">
                    {t(name)}
                  </label>
                  <input
                    id={field(name)}
                    dir={dir}
                    className="admin-input"
                    value={text[name]}
                    onChange={(event) => setText(lang, { [name]: event.target.value })}
                    maxLength={60}
                    required
                  />
                </div>
              ))}
              <div>
                <label htmlFor={field('bio')} className="admin-label">
                  {t('bio')}
                </label>
                <textarea
                  id={field('bio')}
                  dir={dir}
                  rows={3}
                  className="admin-input"
                  value={text.bio}
                  onChange={(event) => setText(lang, { bio: event.target.value })}
                  maxLength={300}
                />
              </div>
              <div role="group" aria-labelledby={field('interests')}>
                <p id={field('interests')} className="admin-label">
                  {t('interests')}
                </p>
                <div className="space-y-2">
                  {text.interests.map((interest, slot) => (
                    <input
                      key={slot}
                      dir={dir}
                      className="admin-input"
                      aria-label={t('interest', { number: slot + 1 })}
                      placeholder={t('interest', { number: slot + 1 })}
                      value={interest}
                      onChange={(event) =>
                        setText(lang, {
                          interests: text.interests.map((old, index) =>
                            index === slot ? event.target.value : old
                          ),
                        })
                      }
                      maxLength={30}
                    />
                  ))}
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <CardFormFooter form={form} onCancel={onCancel} />
    </form>
  );
}
