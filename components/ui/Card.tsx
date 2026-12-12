import clsx from 'clsx';

export function Card({
  children,
  className,
  as: Tag = 'section',
}: {
  children: React.ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
}) {
  return <Tag className={clsx('admin-card', className)}>{children}</Tag>;
}
