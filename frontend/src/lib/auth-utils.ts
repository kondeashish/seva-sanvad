import { UserRole } from '@seva-sanvad/shared';

export interface NormalizedAuthUser {
  id: string;
  username: string;
  email: string;
  mobile: string;
  name: string;
  role: UserRole;
  district_id?: string | undefined;
  taluka_id?: string | undefined;
  assk_center_id?: string | undefined;
  is_active: boolean;
  email_verified: boolean;
  mobile_verified: boolean;
}

export interface NormalizedAuthTokens {
  access_token: string;
  refresh_token?: string | undefined;
  expires_in?: number | undefined;
  user: NormalizedAuthUser;
}

function normalizeRole(role: unknown): UserRole {
  // Authenticated users always carry a valid staff role from the API; an unknown
  // value normalizes to '' so it falls through role checks (citizens have no login).
  const value = String(role ?? '').toUpperCase();
  return value as UserRole;
}

export function normalizeAuthUser(user: Record<string, unknown> | null | undefined): NormalizedAuthUser {
  const email = String(user?.email ?? user?.username ?? '');
  return {
    id: String(user?.id ?? ''),
    username: email,
    email,
    mobile: String(user?.mobile ?? ''),
    name: String(user?.name ?? ''),
    role: normalizeRole(user?.role),
    district_id: user?.district_id ? String(user.district_id) : undefined,
    taluka_id: user?.taluka_id ? String(user.taluka_id) : undefined,
    assk_center_id: user?.assk_center_id ? String(user.assk_center_id) : undefined,
    is_active: user?.status ? String(user.status) === 'active' : true,
    email_verified: Boolean(user?.is_email_verified ?? user?.email_verified ?? false),
    mobile_verified: Boolean(user?.is_mobile_verified ?? user?.mobile_verified ?? false),
  };
}

export function normalizeAuthTokens(payload: Record<string, unknown> | null | undefined): NormalizedAuthTokens | null {
  if (!payload) return null;

  const accessToken = (payload.access_token ?? payload.accessToken) as string | undefined;
  const user = payload.user as Record<string, unknown> | undefined;

  if (!accessToken || !user) return null;

  return {
    access_token: accessToken,
    refresh_token: (payload.refresh_token ?? payload.refreshToken) as string | undefined,
    expires_in: (payload.expires_in ?? payload.expiresIn) as number | undefined,
    user: normalizeAuthUser(user),
  };
}

export function extractAuthUserPayload(data: unknown): {
  user: NormalizedAuthUser;
  permissions?: string[];
} | null {
  if (!data || typeof data !== 'object') return null;

  const record = data as Record<string, unknown>;
  const userRecord = (record.user ?? record) as Record<string, unknown>;

  if (!userRecord?.id && !userRecord?.email) return null;

  return {
    user: normalizeAuthUser(userRecord),
    ...(Array.isArray(record.permissions) ? { permissions: record.permissions as string[] } : {}),
  };
}
