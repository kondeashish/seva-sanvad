const AUTHENTICATED_APP_PREFIXES = [
  '/dashboard',
  '/profile',
  '/notifications',
  '/files',
  '/feedback/my-feedback',
];

export function isAuthenticatedAppRoute(pathname: string): boolean {
  return AUTHENTICATED_APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
