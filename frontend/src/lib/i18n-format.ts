import type { AppLocale } from '@/i18n/routing';

export function getIntlLocale(locale: AppLocale): string {
  return locale === 'mr' ? 'mr-IN' : 'en-IN';
}

/** Pick Marathi variant when locale is mr and a localized value exists; otherwise English. */
export function pickLocalized(
  locale: AppLocale,
  en: string,
  mr?: string | null
): string {
  return locale === 'mr' && mr ? mr : en;
}

export function formatAppNumber(num: number, locale: AppLocale): string {
  return new Intl.NumberFormat(getIntlLocale(locale)).format(num);
}

export function formatAppDate(
  date: Date | string,
  locale: AppLocale,
  options?: Intl.DateTimeFormatOptions
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return dateObj.toLocaleDateString(getIntlLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Kolkata',
    ...options,
  });
}

export function formatAppCurrency(amount: number, locale: AppLocale): string {
  return new Intl.NumberFormat(getIntlLocale(locale), {
    style: 'currency',
    currency: 'INR',
  }).format(amount);
}
