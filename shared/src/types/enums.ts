// User and Authentication Enums
export enum UserRole {
  VLE = 'VLE',
  TAHSILDAR = 'TAHSILDAR',
  SDO = 'SDO',
  DY_COLLECTOR = 'DY_COLLECTOR',
  COLLECTOR = 'COLLECTOR',
  ADMIN = 'ADMIN'
}

export enum AuthenticationMethod {
  PASSWORD = 'password',
  OTP_SMS = 'otp_sms',
  OTP_EMAIL = 'otp_email',
  BIOMETRIC = 'biometric',
  HARDWARE_TOKEN = 'hardware_token',
  GOVERNMENT_ID = 'government_id'
}

// Feedback System Enums
export enum FeedbackStatus {
  SUBMITTED = 'SUBMITTED',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  IN_PROGRESS = 'IN_PROGRESS',
  ESCALATED = 'ESCALATED',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED'
}

export enum FeedbackPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT'
}

export enum FeedbackAction {
  SUBMITTED = 'SUBMITTED',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  ESCALATED = 'ESCALATED',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  REOPENED = 'REOPENED',
  COMMENT_ADDED = 'COMMENT_ADDED',
  STATUS_CHANGED = 'STATUS_CHANGED'
}

// Escalation Enums
export enum EscalationLevel {
  TAHSILDAR = 'TAHSILDAR',
  SDO = 'SDO',
  DY_COLLECTOR = 'DY_COLLECTOR',
  COLLECTOR = 'COLLECTOR'
}

export enum EscalationReason {
  TIMEOUT = 'TIMEOUT',
  RATING_THRESHOLD = 'RATING_THRESHOLD',
  MANUAL = 'MANUAL',
  CITIZEN_REQUEST = 'CITIZEN_REQUEST',
  SYSTEM_RULE = 'SYSTEM_RULE'
}

export enum EscalationStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CANCELLED = 'CANCELLED'
}

export enum EscalationAction {
  ESCALATED = 'ESCALATED',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CANCELLED = 'CANCELLED',
  REASSIGNED = 'REASSIGNED',
  COMMENT_ADDED = 'COMMENT_ADDED'
}

// Notification Enums
export enum NotificationType {
  SMS = 'SMS',
  EMAIL = 'EMAIL',
  PUSH = 'PUSH',
  SYSTEM = 'SYSTEM'
}

export enum NotificationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED'
}

// Audit and Security Enums
export enum AuditOperation {
  INSERT = 'INSERT',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  SELECT = 'SELECT',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  EXPORT = 'EXPORT'
}

export enum SecurityEventType {
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  DATA_ACCESS = 'data_access',
  DATA_MODIFICATION = 'data_modification',
  ADMIN_ACTION = 'admin_action',
  SYSTEM_EVENT = 'system_event',
  SECURITY_INCIDENT = 'security_incident'
}

export enum SecurityEventSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

// System and Configuration Enums
export enum Environment {
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production'
}

export enum FileType {
  PDF = 'application/pdf',
  JPEG = 'image/jpeg',
  PNG = 'image/png',
  DOC = 'application/msword',
  DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}

export enum ActionType {
  INVESTIGATION = 'INVESTIGATION',
  CORRECTIVE_MEASURE = 'CORRECTIVE_MEASURE',
  POLICY_CHANGE = 'POLICY_CHANGE',
  TRAINING_INTERVENTION = 'TRAINING_INTERVENTION',
  INFRASTRUCTURE_IMPROVEMENT = 'INFRASTRUCTURE_IMPROVEMENT',
  PROCESS_OPTIMIZATION = 'PROCESS_OPTIMIZATION'
}

// Language and Localization Enums
export enum Language {
  ENGLISH = 'en',
  MARATHI = 'mr'
}

// Dashboard and Reporting Enums
export enum ReportType {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  ANNUAL = 'ANNUAL',
  CUSTOM = 'CUSTOM'
}

export enum ReportFormat {
  PDF = 'PDF',
  EXCEL = 'EXCEL',
  CSV = 'CSV',
  JSON = 'JSON'
}

export enum DashboardView {
  VLE = 'VLE',
  TAHSILDAR = 'TAHSILDAR',
  SDO = 'SDO',
  DY_COLLECTOR = 'DY_COLLECTOR',
  COLLECTOR = 'COLLECTOR',
  ADMIN = 'ADMIN'
}

// API and HTTP Enums
export enum HTTPMethod {
  GET = 'GET',
  POST = 'POST',
  PUT = 'PUT',
  PATCH = 'PATCH',
  DELETE = 'DELETE'
}

export enum HTTPStatus {
  OK = 200,
  CREATED = 201,
  NO_CONTENT = 204,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 404,
  CONFLICT = 409,
  UNPROCESSABLE_ENTITY = 422,
  TOO_MANY_REQUESTS = 429,
  INTERNAL_SERVER_ERROR = 500,
  SERVICE_UNAVAILABLE = 503
}

// Error Codes
export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_REQUIRED = 'AUTHENTICATION_REQUIRED',
  AUTHORIZATION_DENIED = 'AUTHORIZATION_DENIED',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  RESOURCE_CONFLICT = 'RESOURCE_CONFLICT',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  INVALID_INPUT = 'INVALID_INPUT',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  PERMISSION_DENIED = 'PERMISSION_DENIED'
}