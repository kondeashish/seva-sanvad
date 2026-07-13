import { UserRole, AuthenticationMethod } from './enums';

// Authentication Payload Types
export interface JWTPayload {
  sub: string; // user_id
  username: string;
  email: string;
  role: UserRole;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  session_id: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
  permissions: string[];
}

export interface RefreshTokenPayload {
  sub: string; // user_id
  session_id: string;
  token_family: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

// Authentication Context
export interface AuthContext {
  user: AuthUser;
  session: AuthSession;
  permissions: string[];
  district_access: string[];
  taluka_access: string[];
  assk_center_access: string[];
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  mobile: string;
  name: string;
  role: UserRole;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  is_active: boolean;
  email_verified: boolean;
  mobile_verified: boolean;
  last_login_at?: Date;
  password_changed_at?: Date;
}

export interface AuthSession {
  id: string;
  user_id: string;
  token_family: string;
  ip_address?: string;
  user_agent?: string;
  device_fingerprint?: string;
  expires_at: Date;
  last_activity_at: Date;
  is_active: boolean;
  created_at: Date;
}

// Permission Types
export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description?: string;
}

export interface RolePermission {
  role: UserRole;
  permissions: string[];
}

// Security Context Types
export interface SecurityEvent {
  id: string;
  user_id?: string;
  session_id?: string;
  event_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  source_ip?: string;
  user_agent?: string;
  resource?: string;
  action?: string;
  result: 'success' | 'failure' | 'blocked';
  details?: Record<string, any>;
  created_at: Date;
}

export interface DeviceInfo {
  fingerprint: string;
  user_agent: string;
  platform: string;
  browser: string;
  os: string;
  is_mobile: boolean;
  is_trusted: boolean;
  last_seen: Date;
}

// Multi-Factor Authentication Types
export interface MFAChallenge {
  challenge_id: string;
  user_id: string;
  method: AuthenticationMethod;
  recipient?: string; // phone/email for OTP
  expires_at: Date;
  attempts: number;
  max_attempts: number;
  verified: boolean;
}

export interface MFAVerification {
  challenge_id: string;
  code: string;
  user_id: string;
}

// Password Security Types
export interface PasswordPolicy {
  min_length: number;
  require_lowercase: boolean;
  require_uppercase: boolean;
  require_numbers: boolean;
  require_special_chars: boolean;
  max_age_days?: number;
  history_limit?: number;
  lockout_threshold: number;
  lockout_duration_minutes: number;
}

export interface PasswordHistory {
  id: string;
  user_id: string;
  password_hash: string;
  created_at: Date;
}

// Account Security Types
export interface AccountLockout {
  user_id: string;
  locked_at: Date;
  locked_until?: Date;
  reason: string;
  failed_attempts: number;
  locked_by?: string; // admin user ID if manual lock
}

export interface LoginAttempt {
  id: string;
  user_id?: string;
  username: string;
  ip_address: string;
  user_agent?: string;
  success: boolean;
  failure_reason?: string;
  created_at: Date;
}

// Authorization Types
export interface ResourceAccess {
  resource_type: string;
  resource_id: string;
  permissions: string[];
  conditions?: AccessCondition[];
}

export interface AccessCondition {
  field: string;
  operator: 'eq' | 'neq' | 'in' | 'nin' | 'lt' | 'lte' | 'gt' | 'gte';
  value: any;
}

// Geographic Access Control
export interface GeographicAccess {
  user_id: string;
  role: UserRole;
  district_ids: string[];
  taluka_ids: string[];
  assk_center_ids: string[];
  inherited_from?: string; // parent geographic unit
}

// Session Management Types
export interface SessionConfig {
  max_concurrent_sessions: number;
  session_timeout_minutes: number;
  idle_timeout_minutes: number;
  absolute_timeout_hours: number;
  require_fresh_login_for_sensitive: boolean;
  track_device_fingerprints: boolean;
}

// API Key Types (for system integrations)
export interface APIKey {
  id: string;
  name: string;
  key_hash: string;
  permissions: string[];
  rate_limit: number;
  allowed_ips?: string[];
  expires_at?: Date;
  last_used_at?: Date;
  is_active: boolean;
  created_by: string;
  created_at: Date;
}

// Role-Based Access Control Constants
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  [UserRole.VLE]: [
    'feedback:view_center',
    'feedback:update_center',
    'assk:view_own',
    'assk:update_own',
    'citizen:assist'
  ],
  [UserRole.TAHSILDAR]: [
    'feedback:view_taluka',
    'feedback:update_taluka',
    'feedback:assign',
    'feedback:escalate',
    'user:view_taluka',
    'reports:generate_taluka',
    'dashboard:view_taluka'
  ],
  [UserRole.SDO]: [
    'feedback:view_district',
    'feedback:update_district',
    'feedback:assign',
    'feedback:escalate',
    'user:view_district',
    'user:manage_taluka',
    'reports:generate_district',
    'dashboard:view_district'
  ],
  [UserRole.DY_COLLECTOR]: [
    'feedback:view_district',
    'feedback:update_district',
    'feedback:assign',
    'feedback:escalate',
    'user:view_district',
    'user:manage_district',
    'reports:generate_district',
    'dashboard:view_district',
    'policy:review'
  ],
  [UserRole.COLLECTOR]: [
    'feedback:view_district',
    'feedback:update_district',
    'feedback:assign',
    'feedback:close',
    'user:view_district',
    'user:manage_district',
    'reports:generate_district',
    'dashboard:view_district',
    'policy:implement',
    'escalation:final'
  ],
  [UserRole.ADMIN]: [
    'system:admin',
    '*:*' // All permissions
  ]
};

// Hierarchical Access Control
export const ROLE_HIERARCHY: Record<UserRole, UserRole[]> = {
  [UserRole.VLE]: [],
  [UserRole.TAHSILDAR]: [UserRole.VLE],
  [UserRole.SDO]: [UserRole.TAHSILDAR, UserRole.VLE],
  [UserRole.DY_COLLECTOR]: [UserRole.SDO, UserRole.TAHSILDAR, UserRole.VLE],
  [UserRole.COLLECTOR]: [UserRole.DY_COLLECTOR, UserRole.SDO, UserRole.TAHSILDAR, UserRole.VLE],
  [UserRole.ADMIN]: [UserRole.COLLECTOR, UserRole.DY_COLLECTOR, UserRole.SDO, UserRole.TAHSILDAR, UserRole.VLE]
};

// Security Configuration Constants
export const SECURITY_CONFIG = {
  JWT: {
    ACCESS_TOKEN_EXPIRY: '1h',
    REFRESH_TOKEN_EXPIRY: '7d',
    ALGORITHM: 'HS256',
    ISSUER: 'seva-sanvad-api',
    AUDIENCE: 'seva-sanvad-client'
  },
  PASSWORD: {
    MIN_LENGTH: 12,
    BCRYPT_ROUNDS: 14,
    MAX_AGE_DAYS: 90,
    HISTORY_LIMIT: 12
  },
  SESSION: {
    MAX_CONCURRENT: 3,
    TIMEOUT_MINUTES: 480, // 8 hours
    IDLE_TIMEOUT_MINUTES: 30,
    ABSOLUTE_TIMEOUT_HOURS: 12
  },
  LOCKOUT: {
    MAX_ATTEMPTS: 5,
    DURATION_MINUTES: 15,
    PROGRESSIVE_DELAY: true
  },
  MFA: {
    OTP_LENGTH: 6,
    OTP_EXPIRY_MINUTES: 5,
    MAX_ATTEMPTS: 3,
    REQUIRED_FOR_ROLES: [UserRole.ADMIN, UserRole.COLLECTOR, UserRole.DY_COLLECTOR]
  }
};

// Utility Functions for Authorization
export const hasPermission = (userPermissions: string[], requiredPermission: string): boolean => {
  return userPermissions.includes('*:*') || 
         userPermissions.includes(requiredPermission) ||
         userPermissions.some(p => p.endsWith(':*') && requiredPermission.startsWith(p.slice(0, -1)));
};

export const canAccessResource = (
  userRole: UserRole,
  userGeography: { district_id?: string; taluka_id?: string; assk_center_id?: string },
  resourceGeography: { district_id?: string; taluka_id?: string; assk_center_id?: string }
): boolean => {
  // Admin can access everything
  if (userRole === UserRole.ADMIN) return true;
  
  // District level roles
  if ([UserRole.COLLECTOR, UserRole.DY_COLLECTOR, UserRole.SDO].includes(userRole)) {
    return userGeography.district_id === resourceGeography.district_id;
  }
  
  // Taluka level role
  if (userRole === UserRole.TAHSILDAR) {
    return userGeography.taluka_id === resourceGeography.taluka_id;
  }
  
  // Center level role
  if (userRole === UserRole.VLE) {
    return userGeography.assk_center_id === resourceGeography.assk_center_id;
  }
  
  // Citizens can only access their own data
  return false;
};