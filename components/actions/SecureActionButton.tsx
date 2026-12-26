'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import clsx from 'clsx';
import { errorMessage } from '@/lib/client-api';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAdminAction } from './AdminActionProvider';

export function SecureActionButton({
  label,
  pendingLabel,
  confirmTitle,
  confirmBody,
  action,
  variant = 'secondary',
  secure = true,
  disabled = false,
  className,
  onSuccess,
}: {
  label: string;
  pendingLabel?: string;
  confirmTitle?: string;
  confirmBody?: React.ReactNode;
  action: () => Promise<unknown>;
  variant?: 'primary' | 'secondary' | 'danger' | 'link';
  secure?: boolean;
  disabled?: boolean;
  className?: string;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const t = useTranslations('common');
  const tErrors = useTranslations('errors');
  const { runSecure } = useAdminAction();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);

  const execute = async () => {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      if (secure) await runSecure(action);
      else await action();
      setOpen(false);
      if (onSuccess) onSuccess();
      else router.refresh();
    } catch (caught) {
      setOpen(false);
      setError(errorMessage(caught, tErrors));
    } finally {
      setPending(false);
      triggerRef.current?.focus();
    }
  };

  const buttonClass =
    variant === 'primary'
      ? 'admin-btn-primary'
      : variant === 'danger'
        ? 'admin-btn-danger'
        : variant === 'link'
          ? 'min-h-11 text-sm font-bold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand disabled:opacity-50'
          : 'admin-btn-secondary';

  return (
    <span className={clsx('inline-flex flex-col items-start gap-1.5', className)}>
      <button
        ref={triggerRef}
        type="button"
        className={buttonClass}
        disabled={disabled || pending}
        onClick={() => {
          if (confirmTitle) setOpen(true);
          else void execute();
        }}
      >
        {pending ? (pendingLabel ?? t('working')) : label}
      </button>
      {error ? (
        <span role="alert" className="max-w-xs text-xs leading-5 text-danger">
          {error}
        </span>
      ) : null}
      {confirmTitle ? (
        <ConfirmDialog
          open={open}
          title={confirmTitle}
          description={confirmBody}
          confirmLabel={label}
          pending={pending}
          danger={variant === 'danger'}
          onCancel={() => setOpen(false)}
          onConfirm={() => {
            setOpen(false);
            void execute();
          }}
        />
      ) : null}
    </span>
  );
}
