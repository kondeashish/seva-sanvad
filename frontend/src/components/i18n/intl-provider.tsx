'use client';

import { NextIntlClientProvider } from 'next-intl';
import type { AbstractIntlMessages } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';
import { defaultTimeZone } from '@/i18n/config';
import { getIntlMessageFallback, onIntlError } from '@/i18n/error-handling';

type IntlProviderProps = {
  children: React.ReactNode;
  locale: AppLocale;
  messages: AbstractIntlMessages;
};

export function IntlProvider({ children, locale, messages }: IntlProviderProps) {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone={defaultTimeZone}
      onError={onIntlError}
      getMessageFallback={getIntlMessageFallback}
    >
      {children}
    </NextIntlClientProvider>
  );
}
