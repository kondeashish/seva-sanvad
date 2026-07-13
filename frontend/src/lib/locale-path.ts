/**
 * Build locale-aware paths for client-side redirects outside React components.
 */
export function getLocaleAwarePath(path: string): string {
  if (typeof window === 'undefined') {
    return path;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const pathname = window.location.pathname;
  const localeMatch = pathname.match(/^\/(mr)(\/|$)/);

  if (localeMatch) {
    return `/${localeMatch[1]}${normalizedPath}`;
  }

  return normalizedPath;
}

export function redirectToLocalePath(path: string): void {
  if (typeof window === 'undefined') return;
  window.location.href = getLocaleAwarePath(path);
}
