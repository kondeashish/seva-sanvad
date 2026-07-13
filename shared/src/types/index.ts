// Core Entity Types
export * from './entities';
export * from './auth';
export * from './validation';
export * from './enums';

// Re-export specific items to avoid conflicts
export type {
  LoginRequest,
  LoginResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
  SearchResponse,
  TrendData,
} from './api';
export * from './responses';

// Utility Types
export interface PaginationParams {
  page: number;
  limit: number;
  offset?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  meta?: {
    timestamp: string;
    request_id: string;
    version: string;
  };
  pagination?: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    request_id: string;
    version: string;
  };
}

// Geographic Types
export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface Address {
  street?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
}

// Audit and Security Types
export interface AuditTrail {
  created_at: Date;
  updated_at: Date;
  created_by?: string;
  updated_by?: string;
}

export interface SecurityContext {
  user_id?: string;
  session_id?: string;
  ip_address: string;
  user_agent?: string;
  device_fingerprint?: string;
}

// File Upload Types
export interface FileMetadata {
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
  url?: string;
  path?: string;
  uploaded_at: Date;
  uploaded_by?: string;
}

// Notification Types
export interface NotificationPayload {
  recipient: string;
  subject?: string;
  message: string;
  template?: string;
  data?: Record<string, any>;
}

// Configuration Types
export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl?: boolean;
  pool?: {
    min: number;
    max: number;
    idle: number;
  };
}

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db?: number;
}

export interface JWTConfig {
  secret: string;
  refresh_secret: string;
  expires_in: string;
  refresh_expires_in: string;
  algorithm: string;
}

// Environment Types
export type Environment = 'development' | 'staging' | 'production';

export interface EnvironmentConfig {
  environment: Environment;
  port: number;
  api_base_url: string;
  frontend_url: string;
  database: DatabaseConfig;
  redis: RedisConfig;
  jwt: JWTConfig;
}