import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { getIntlMessageFallback, onIntlError } from './error-handling';
import { defaultTimeZone } from './config';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  let messages;
  try {
    messages = (await import(`../../messages/${locale}.json`)).default;
  } catch (error) {
    console.error(`Failed to load messages for locale "${locale}"`, error);
    messages = (await import(`../../messages/${routing.defaultLocale}.json`)).default;
  }

  return {
    locale,
    messages,
    timeZone: defaultTimeZone,
    onError: onIntlError,
    getMessageFallback: getIntlMessageFallback,
  };
});
