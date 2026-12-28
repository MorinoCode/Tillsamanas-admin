'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { HOME_CARD_LANGUAGES, type HomeCard, type HomeCardLanguage, type HomeCardText } from '@/lib/types';
import { CardFormFooter, CardImageInput, CardImagePreview } from './CardFormParts';
import { useCardForm } from './useCardForm';

const FACT_SLOTS = [0, 1, 2, 3];

/** The form always shows four fact rows; blank ones are dropped on save. */
function toDraft(text?: HomeCardText): HomeCardText {
  return {
    title: text?.title ?? '',
    subtitle: text?.subtitle ?? '',
    description: text?.description ?? '',
    buttonLabel: text?.buttonLabel ?? '',
    stats: FACT_SLOTS.map((slot) => text?.stats[slot] ?? { value: '', label: '' }),
  };
}

const withoutBlankFacts = (text: HomeCardText): HomeCardText => ({
  ...text,
  stats: text.stats.filter((fact) => fact.value.trim()),
});

export function HomeCardEditor({
  card,
  onSaved,
  onCancel,
}: {
  card?: HomeCard;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const t = useTranslations('homeCardEditor');
  const form = useCardForm(card?.imageUrl);
  const [linkUrl, setLinkUrl] = useState(card?.linkUrl ?? '/events');
  const [isActive, setIsActive] = useState(card?.isActive ?? true);
  const [content, setContent] = useState(() => ({
    fa: toDraft(card?.content.fa),
    sv: toDraft(card?.content.sv),
    en: toDraft(card?.content.en),
  }));

  const setText = (lang: HomeCardLanguage, change: Partial<HomeCardText>) =>
    setContent((all) => ({ ...all, [lang]: { ...all[lang], ...change } }));

  const setFact = (lang: HomeCardLanguage, slot: number, change: Partial<HomeCardText['stats'][number]>) =>
    setText(lang, {
      stats: content[lang].stats.map((fact, index) => (index === slot ? { ...fact, ...change } : fact)),
    });

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const body = {
      isActive,
      linkUrl,
      content: {
        fa: withoutBlankFacts(content.fa),
        sv: withoutBlankFacts(content.sv),
        en: withoutBlankFacts(content.en),
      },
    };
    form.save(card ? `home-cards/${card.id}` : 'home-cards', body, onSaved);
  };

  return (
    <form onSubmit={save} className="admin-card space-y-5 p-5" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {card ? t('editTitle') : t('newTitle')}
      </h2>

      <div className="flex flex-col gap-4 sm:flex-row">
        <CardImagePreview imageUrl={form.imageUrl} />
        <div className="min-w-0 flex-1 space-y-4">
          <CardImageInput form={form} />
          <div>
            <label htmlFor={`${id}-link`} className="admin-label">
              {t('link')}
            </label>
            <input
              id={`${id}-link`}
              dir="ltr"
              className="admin-input"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              pattern="(/|https://).*"
              maxLength={2000}
              required
              aria-describedby={`${id}-link-hint`}
            />
            <p id={`${id}-link-hint`} className="mt-1 text-[11px] leading-5 text-muted">
              {t('linkHint', { example: '/events' })}
            </p>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5 accent-brand"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            {t('isActive')}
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
              <legend className="px-1 text-sm font-bold">{t(lang)}</legend>
              <div>
                <label htmlFor={field('title')} className="admin-label">
                  {t('cardTitle')}
                </label>
                <input
                  id={field('title')}
                  dir={dir}
                  className="admin-input"
                  value={text.title}
                  onChange={(event) => setText(lang, { title: event.target.value })}
                  maxLength={120}
                  required
                />
              </div>
              <div>
                <label htmlFor={field('subtitle')} className="admin-label">
                  {t('subtitle')}
                </label>
                <input
                  id={field('subtitle')}
                  dir={dir}
                  className="admin-input"
                  value={text.subtitle}
                  onChange={(event) => setText(lang, { subtitle: event.target.value })}
                  maxLength={120}
                />
              </div>
              <div>
                <label htmlFor={field('description')} className="admin-label">
                  {t('description')}
                </label>
                <textarea
                  id={field('description')}
                  dir={dir}
                  rows={4}
                  className="admin-input"
                  value={text.description}
                  onChange={(event) => setText(lang, { description: event.target.value })}
                  maxLength={600}
                />
              </div>
              <div>
                <label htmlFor={field('button')} className="admin-label">
                  {t('buttonLabel')}
                </label>
                <input
                  id={field('button')}
                  dir={dir}
                  className="admin-input"
                  value={text.buttonLabel}
                  onChange={(event) => setText(lang, { buttonLabel: event.target.value })}
                  maxLength={40}
                  required
                />
              </div>
              <div role="group" aria-labelledby={field('facts')}>
                <p id={field('facts')} className="admin-label">
                  {t('facts')}
                </p>
                <div className="space-y-2">
                  {text.stats.map((fact, slot) => (
                    <div key={slot} className="grid grid-cols-2 gap-2">
                      <input
                        dir={dir}
                        className="admin-input"
                        aria-label={t('factValue', { number: slot + 1 })}
                        placeholder={t('factValue', { number: slot + 1 })}
                        value={fact.value}
                        onChange={(event) => setFact(lang, slot, { value: event.target.value })}
                        maxLength={24}
                        required={Boolean(fact.label)}
                      />
                      <input
                        dir={dir}
                        className="admin-input"
                        aria-label={t('factLabel', { number: slot + 1 })}
                        placeholder={t('factLabel', { number: slot + 1 })}
                        value={fact.label}
                        onChange={(event) => setFact(lang, slot, { label: event.target.value })}
                        maxLength={24}
                      />
                    </div>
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
