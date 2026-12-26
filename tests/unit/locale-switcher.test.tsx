import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import en from '../../messages/en.json';
import fa from '../../messages/fa.json';

describe('LocaleSwitcher', () => {
  it('links to both languages and marks English active', () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <LocaleSwitcher />
      </NextIntlClientProvider>
    );

    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
    const english = screen.getByRole('link', { name: 'English' });
    expect(english).toHaveAttribute('href', '/api/locale?locale=en');
    expect(english).toHaveAttribute('hrefLang', 'en');
    expect(english).toHaveAttribute('aria-current', 'true');

    const persian = screen.getByRole('link', { name: 'Persian' });
    expect(persian).toHaveAttribute('href', '/api/locale?locale=fa');
    expect(persian).toHaveAttribute('lang', 'fa');
    expect(persian).not.toHaveAttribute('aria-current');
  });

  it('uses Persian labels and marks Persian active in the dark sidebar tone', () => {
    render(
      <NextIntlClientProvider locale="fa" messages={fa}>
        <LocaleSwitcher tone="dark" />
      </NextIntlClientProvider>
    );

    expect(screen.getByRole('group', { name: 'زبان' })).toBeInTheDocument();
    const persian = screen.getByRole('link', { name: 'فارسی' });
    expect(persian).toHaveAttribute('aria-current', 'true');
    expect(persian).toHaveAttribute('href', '/api/locale?locale=fa');

    const english = screen.getByRole('link', { name: 'انگلیسی' });
    expect(english).toHaveAttribute('href', '/api/locale?locale=en');
    expect(english).not.toHaveAttribute('aria-current');
  });
});
