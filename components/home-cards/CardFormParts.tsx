'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import type { CardForm } from './useCardForm';

export function CardImagePreview({ imageUrl }: { imageUrl: string }) {
  if (!imageUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- hosts are not known at build time
    <img
      src={imageUrl}
      alt=""
      width={144}
      height={170}
      className="h-44 w-36 shrink-0 rounded-lg bg-raised object-cover"
    />
  );
}

export function CardImageInput({ form }: { form: CardForm }) {
  const id = useId();
  const t = useTranslations('homeCardEditor');
  return (
    <div>
      <label htmlFor={id} className="admin-label">
        {t('image')}
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="admin-input"
        disabled={form.pending !== null}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be chosen again after a failed upload.
          event.target.value = '';
          if (file) form.upload(file);
        }}
      />
      <p id={`${id}-hint`} className="mt-1 text-[11px] leading-5 text-muted">
        {form.pending === 'upload' ? t('uploading') : t('imageHint')}
      </p>
    </div>
  );
}

export function CardFormFooter({ form, onCancel }: { form: CardForm; onCancel: () => void }) {
  const t = useTranslations('homeCardEditor');
  return (
    <>
      {form.error ? (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {form.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="admin-btn-primary" disabled={form.pending !== null}>
          {form.pending === 'save' ? t('saving') : t('save')}
        </button>
        <button type="button" className="admin-btn-secondary" onClick={onCancel} disabled={form.pending !== null}>
          {t('cancel')}
        </button>
      </div>
    </>
  );
}
