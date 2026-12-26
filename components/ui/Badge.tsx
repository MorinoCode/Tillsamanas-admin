import clsx from 'clsx';

const tones: Record<string, string> = {
  PENDING: 'border-saffron/30 bg-saffron-soft text-[#7c3a06]',
  REVIEWED: 'border-brand/30 bg-brand-soft text-[#0b5f59]',
  DISMISSED: 'border-line bg-raised text-muted',
  ACCEPTED: 'border-brand/30 bg-brand-soft text-[#0b5f59]',
  REJECTED: 'border-danger/30 bg-danger-soft text-danger',
  APPROVED: 'border-brand/30 bg-brand-soft text-[#0b5f59]',
  URGENT: 'border-danger/30 bg-danger-soft text-danger',
  UNREAD: 'border-saffron/30 bg-saffron-soft text-[#7c3a06]',
};

export function Badge({
  children,
  tone,
  className,
}: {
  children: React.ReactNode;
  tone?: string;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'admin-badge inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em]',
        tone ? tones[tone] || tones.DISMISSED : 'border-line bg-raised text-muted',
        className
      )}
    >
      {children}
    </span>
  );
}
