import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import en from '../../messages/en.json';
import fa from '../../messages/fa.json';

type Catalog = { [key: string]: string | Catalog };

function flatten(value: Catalog, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') out[path] = child;
    else Object.assign(out, flatten(child, path));
  }
  return out;
}

const enFlat = flatten(en as Catalog);
const faFlat = flatten(fa as Catalog);
const placeholderPattern = /\{([A-Za-z0-9_]+)(?=[,}])/g;

function placeholders(message: string): string[] {
  return [...message.matchAll(placeholderPattern)].map((match) => match[1]).sort();
}

describe('message catalogs', () => {
  it('ships a large catalog in both languages', () => {
    expect(Object.keys(enFlat).length).toBeGreaterThan(300);
    expect(Object.keys(enFlat).length).toBe(Object.keys(faFlat).length);
  });

  it('has exactly the same keys in English and Persian', () => {
    expect(Object.keys(faFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it('has no empty message in either language', () => {
    for (const [key, value] of [...Object.entries(enFlat), ...Object.entries(faFlat)]) {
      expect(value.trim(), key).not.toBe('');
    }
  });

  it('uses the same placeholders in both languages', () => {
    for (const key of Object.keys(enFlat)) {
      expect(placeholders(faFlat[key]), key).toEqual(placeholders(enFlat[key]));
    }
  });

  it('translates every Persian message to Persian script with no Latin words', () => {
    for (const [key, value] of Object.entries(faFlat)) {
      const withoutPlaceholders = value.replace(/\{[^{}]*\}/g, '');
      expect(withoutPlaceholders, `${key} contains Latin text: ${value}`).not.toMatch(/[A-Za-z]/);
      expect(value, `${key} has no Persian letters: ${value}`).toMatch(/[\u0600-\u06FF]/);
    }
  });
});

describe('number formatting', () => {
  const tFa = createTranslator({ locale: 'fa', messages: fa });
  const tEn = createTranslator({ locale: 'en', messages: en });

  it('formats numeric placeholders with Persian digits', () => {
    expect(tFa('enforcementConsole.suspendBody', { id: 'u2', days: 7 })).toContain('۷ روز');
    expect(tFa('reports.summary', { count: 3 })).toContain('۳ گزارش');
    expect(tFa('overview.overdueDetail', { hours: 24 })).toContain('۲۴');
    expect(tFa('overview.urgentDetail', { hours: 6 })).toContain('۶');
    expect(tFa('overview.targetsValue', { firstResponse: 4, urgent: 1 })).toBe(
      '۴ ساعت پاسخ اول · ۱ ساعت فوری'
    );
    expect(tFa('reportActions.confirmSuspend', { days: 7 })).toContain('۷ روز');
    expect(tFa('sessionActions.revokeOthersBody', { count: 2 })).toContain('۲ نشست');
    expect(tFa('memberSearch.resultsCount', { count: 1 })).toContain('۱ عضو');
  });

  it('keeps English numbers and plurals in English', () => {
    expect(tEn('enforcementConsole.suspendBody', { id: 'u2', days: 1 })).toContain('1 day');
    expect(tEn('overview.overdueDetail', { hours: 24 })).toContain('24 h');
    expect(tEn('overview.targetsValue', { firstResponse: 4, urgent: 1 })).toBe(
      '4 h first response · 1 h urgent'
    );
    expect(tEn('reports.summary', { count: 3 })).toContain('3 reports');
  });
});
