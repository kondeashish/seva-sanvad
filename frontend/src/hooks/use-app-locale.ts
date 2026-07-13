'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter, usePathname } from '@/i18n/navigation';
import { toast } from 'sonner';
import type { AppLocale } from '@/i18n/routing';
import {
  formatAppCurrency,
  formatAppDate,
  formatAppNumber,
} from '@/lib/i18n-format';

const supportedLocales = [
  { code: 'en' as AppLocale, name: 'English', nativeName: 'English' },
  { code: 'mr' as AppLocale, name: 'Marathi', nativeName: 'मराठी' },
];

export function useAppLocale() {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const tLayout = useTranslations('layout');

  const setLocale = async (newLocale: AppLocale) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('preferred-locale', newLocale);
        document.documentElement.lang = newLocale;
        document.documentElement.classList.toggle('lang-marathi', newLocale === 'mr');
      }
      // Preserve current path when switching locale (don't redirect to login)
      const currentPath = pathname || '/dashboard';
      router.replace(currentPath, { locale: newLocale });
      toast.success(tLayout('languageChanged'));
    } catch {
      toast.error(tLayout('languageChangeFailed'));
    }
  };

  return {
    currentLocale: locale,
    setLocale,
    getSupportedLocales: () => supportedLocales,
    formatNumber: (num: number) => formatAppNumber(num, locale),
    formatDate: (date: Date | string) => formatAppDate(date, locale),
    formatCurrency: (amount: number) => formatAppCurrency(amount, locale),
    getDirection: () => 'ltr' as const,
  };
}
