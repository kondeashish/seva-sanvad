import type { IntlError } from 'next-intl';

export function onIntlError(error: IntlError) {
  if (error.code === 'MISSING_MESSAGE') {
    if (process.env.NODE_ENV === 'development') {
      console.warn(error.message);
    }
    return;
  }

  console.error(error);
}

export function getIntlMessageFallback({
  namespace,
  key,
}: {
  error: IntlError;
  namespace?: string;
  key: string;
}) {
  const path = [namespace, key].filter(Boolean).join('.');
  return process.env.NODE_ENV === 'development' ? `[missing: ${path}]` : path;
}
