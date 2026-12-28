'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { adminClientRequest, errorMessage } from '@/lib/client-api';
import { useAdminAction } from '@/components/actions/AdminActionProvider';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Photo upload, saving and error state shared by the home page card editors. */
export function useCardForm(savedImageUrl = '') {
  const t = useTranslations('homeCardEditor');
  const tErrors = useTranslations('errors');
  const { runSecure } = useAdminAction();
  const [imageUrl, setImageUrl] = useState(savedImageUrl);
  const [pending, setPending] = useState<'upload' | 'save' | null>(null);
  const [error, setError] = useState('');

  const run = async (kind: 'upload' | 'save', action: () => Promise<void>) => {
    setPending(kind);
    setError('');
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught, tErrors));
    } finally {
      setPending(null);
    }
  };

  const upload = (file: File) => {
    if (file.size > MAX_IMAGE_BYTES) {
      setError(t('imageTooLarge'));
      return;
    }
    void run('upload', async () => {
      const result = await runSecure(() =>
        adminClientRequest<{ data: { url: string } }>('home-cards/image', { method: 'POST', body: file })
      );
      setImageUrl(result.data.url);
    });
  };

  const save = (path: string, body: object, onSaved: () => void) => {
    if (!imageUrl) {
      setError(t('imageRequired'));
      return;
    }
    void run('save', async () => {
      await runSecure(() => adminClientRequest(path, { method: 'POST', body: { ...body, imageUrl } }));
      onSaved();
    });
  };

  return { imageUrl, pending, error, upload, save };
}

export type CardForm = ReturnType<typeof useCardForm>;
