import path from 'path';
import { Environment } from '@seva-sanvad/shared';

interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
  /** Absolute path to the pg_dump executable (used by /admin/backup). Empty = auto-resolve. */
  pgDumpPath: string;
  pool: {
    min: number;
    max: number;
    idle: number;
    acquire: number;
    evict: number;
  };
}

interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db: number;
  keyPrefix: string;
  retryDelayOnFailover: number;
  maxRetriesPerRequest: number;
  lazyConnect: boolean;
}

interface JWTConfig {
  accessSecret: string;
  refreshSecret: string;
  accessExpiresIn: string;
  refreshExpiresIn: string;
  algorithm: string;
  issuer: string;
  audience: string;
}

interface EmailConfig {
  apiUrl: string;
  apiKey: string;
  from: string;
  fromName: string;
  templates: {
    feedbackSubmitted: string;
    feedbackStatusUpdate: string;
    escalationAlert: string;
    passwordReset: string;
    accountActivation: string;
  };
}

interface SMSConfig {
  apiUrl: string;
  apiKey: string;
  senderId: string;
  templates: {
    feedbackSubmitted: string;
    feedbackResolved: string;
    escalationAlert: string;
    otp: string;
  };
}

interface SecurityConfig {
  bcryptRounds: number;
  passwordMinLength: number;
  sessionTimeout: number;
  maxLoginAttempts: number;
  lockoutDuration: number;
  cookieSecret: string;
  encryptionKey: string;
  csrfSecret: string;
}

interface UploadConfig {
  path: string;
  maxFileSize: number;
  allowedTypes: string[];
  maxFiles: number;
}

interface CorsConfig {
  origins: string[];
  credentials: boolean;
  methods: string[];
  allowedHeaders: string[];
}

interface LoggingConfig {
  level: string;
  format: string;
  datePattern: string;
  maxFiles: string;
  maxSize: string;
  colorize: boolean;
  timestamp: boolean;
}

interface MonitoringConfig {
  enabled: boolean;
  endpoint?: string;
  apiKey?: string;
  sampleRate: number;
  tracing: boolean;
  metrics: boolean;
}

interface FeatureFlags {
  enableSwagger: boolean;
  enableAuditLogging: boolean;
  enableRateLimiting: boolean;
  enableCaching: boolean;
  enableNotifications: boolean;
  enableFileUploads: boolean;
  enableReporting: boolean;
  enableAnalytics: boolean;
}

interface RateLimitConfig {
  windowMs: number;
  max: number;
  skipSuccessfulRequests: boolean;
  skipFailedRequests: boolean;
  standardHeaders: boolean;
  legacyHeaders: boolean;
}

export interface AppConfig {
  environment: Environment;
  port: number;
  host: string;
  apiBaseUrl: string;
  frontendUrl: string;
  database: DatabaseConfig;
  redis: RedisConfig;
  jwt: JWTConfig;
  email: EmailConfig;
  sms: SMSConfig;
  security: SecurityConfig;
  rateLimit: RateLimitConfig;
  upload: UploadConfig;
  cors: CorsConfig;
  logging: LoggingConfig;
  monitoring: MonitoringConfig;
  features: FeatureFlags;
}

const getEnv = (key: string, defaultValue?: string): string => {
  const value = process.env[key];
  if (value === undefined && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is required`);
  }
  return value || defaultValue!;
};

const getEnvNumber = (key: string, defaultValue?: number): number => {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue === undefined) {
      throw new Error(`Environment variable ${key} is required`);
    }
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a number`);
  }
  return parsed;
};

const getEnvBoolean = (key: string, defaultValue?: boolean): boolean => {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue === undefined) {
      throw new Error(`Environment variable ${key} is required`);
    }
    return defaultValue;
  }
  return value.toLowerCase() === 'true';
};

const getEnvArray = (key: string, defaultValue?: string[]): string[] => {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue === undefined) {
      throw new Error(`Environment variable ${key} is required`);
    }
    return defaultValue;
  }
  return value.split(',').map(item => item.trim());
};

export const config: AppConfig = {
  environment: (getEnv('NODE_ENV', 'development') as Environment),
  port: getEnvNumber('PORT', 8000),
  host: getEnv('HOST', 'localhost'),
  apiBaseUrl: getEnv('API_BASE_URL', 'http://localhost:8000/api/v1'),
  frontendUrl: getEnv('FRONTEND_URL', 'http://localhost:3000'),

  database: {
    host: getEnv('DB_HOST', 'localhost'),
    port: getEnvNumber('DB_PORT', 5432),
    database: getEnv('DB_NAME', 'seva_sanvad'),
    username: getEnv('DB_USER', 'postgres'),
    password: getEnv('DB_PASSWORD', 'development_password'),
    ssl: getEnvBoolean('DB_SSL', false),
    pgDumpPath: getEnv('PG_DUMP_PATH', ''),
    pool: {
      min: getEnvNumber('DB_POOL_MIN', 5),
      max: getEnvNumber('DB_POOL_MAX', 20),
      idle: getEnvNumber('DB_POOL_IDLE', 30000),
      acquire: getEnvNumber('DB_POOL_ACQUIRE', 60000),
      evict: getEnvNumber('DB_POOL_EVICT', 1000)
    }
  },

  redis: {
    host: getEnv('REDIS_HOST', 'localhost'),
    port: getEnvNumber('REDIS_PORT', 6379),
    password: process.env.REDIS_PASSWORD,
    db: getEnvNumber('REDIS_DB', 0),
    keyPrefix: getEnv('REDIS_KEY_PREFIX', 'seva_sanvad:'),
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 3,
    lazyConnect: true
  },

  jwt: {
    accessSecret: getEnv('JWT_SECRET'),
    refreshSecret: getEnv('JWT_REFRESH_SECRET'),
    accessExpiresIn: getEnv('JWT_EXPIRES_IN', '1h'),
    refreshExpiresIn: getEnv('JWT_REFRESH_EXPIRES_IN', '7d'),
    algorithm: 'HS256',
    issuer: 'seva-sanvad-api',
    audience: 'seva-sanvad-client'
  },

  email: {
    apiUrl: getEnv('EMAIL_API_URL', 'https://api.postmarkapp.com'),
    apiKey: getEnv('EMAIL_API_KEY', ''),
    from: getEnv('EMAIL_FROM', 'noreply@maharashtra.gov.in'),
    fromName: getEnv('EMAIL_FROM_NAME', 'Seva Sanvad'),
    templates: {
      feedbackSubmitted: 'feedback-submitted',
      feedbackStatusUpdate: 'feedback-status-update',
      escalationAlert: 'escalation-alert',
      passwordReset: 'password-reset',
      accountActivation: 'account-activation'
    }
  },

  sms: {
    apiUrl: getEnv('SMS_API_URL', 'https://sms.gov.in/api/v1'),
    apiKey: getEnv('SMS_API_KEY', ''),
    senderId: getEnv('SMS_SENDER_ID', 'MHGOV'),
    templates: {
      feedbackSubmitted: 'FEEDBACK_SUBMITTED',
      feedbackResolved: 'FEEDBACK_RESOLVED',
      escalationAlert: 'ESCALATION_ALERT',
      otp: 'OTP_TEMPLATE'
    }
  },

  security: {
    bcryptRounds: getEnvNumber('BCRYPT_ROUNDS', 14),
    passwordMinLength: getEnvNumber('PASSWORD_MIN_LENGTH', 12),
    sessionTimeout: getEnvNumber('SESSION_TIMEOUT', 28800), // 8 hours
    maxLoginAttempts: getEnvNumber('MAX_LOGIN_ATTEMPTS', 5),
    lockoutDuration: getEnvNumber('LOCKOUT_DURATION', 900), // 15 minutes
    cookieSecret: getEnv('COOKIE_SECRET', 'seva_sanvad_cookie_secret'),
    encryptionKey: getEnv('ENCRYPTION_KEY', 'seva_sanvad_encryption_key_32_chars'),
    csrfSecret: getEnv('CSRF_SECRET', 'seva_sanvad_csrf_secret')
  },

  rateLimit: {
    windowMs: getEnvNumber('RATE_LIMIT_WINDOW_MS', 900000), // 15 minutes
    max: getEnvNumber('RATE_LIMIT_MAX', 100),
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
    standardHeaders: true,
    legacyHeaders: false
  },

  upload: {
    path: path.resolve(getEnv('FILE_STORAGE_PATH', './uploads')),
    maxFileSize: getEnvNumber('MAX_FILE_SIZE', 10485760), // 10MB
    allowedTypes: getEnvArray('ALLOWED_FILE_TYPES', [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]),
    maxFiles: getEnvNumber('MAX_FILES_PER_UPLOAD', 5)
  },

  cors: {
    origins: getEnvArray('CORS_ORIGINS', ['http://localhost:3000']),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-API-Key',
      'X-Request-ID',
      'Accept',
      'Origin'
    ]
  },

  logging: {
    level: getEnv('LOG_LEVEL', 'info'),
    format: getEnv('LOG_FORMAT', 'json'),
    datePattern: getEnv('LOG_DATE_PATTERN', 'YYYY-MM-DD'),
    maxFiles: getEnv('LOG_MAX_FILES', '14d'),
    maxSize: getEnv('LOG_MAX_SIZE', '20m'),
    colorize: getEnvBoolean('LOG_COLORIZE', true),
    timestamp: getEnvBoolean('LOG_TIMESTAMP', true)
  },

  monitoring: {
    enabled: getEnvBoolean('MONITORING_ENABLED', false),
    endpoint: process.env.MONITORING_ENDPOINT,
    apiKey: process.env.MONITORING_API_KEY,
    sampleRate: getEnvNumber('MONITORING_SAMPLE_RATE', 1),
    tracing: getEnvBoolean('MONITORING_TRACING', false),
    metrics: getEnvBoolean('MONITORING_METRICS', true)
  },

  features: {
    enableSwagger: getEnvBoolean('ENABLE_SWAGGER', true),
    enableAuditLogging: getEnvBoolean('ENABLE_AUDIT_LOGGING', true),
    enableRateLimiting: getEnvBoolean('ENABLE_RATE_LIMITING', true),
    enableCaching: getEnvBoolean('ENABLE_CACHING', true),
    enableNotifications: getEnvBoolean('ENABLE_NOTIFICATIONS', true),
    enableFileUploads: getEnvBoolean('ENABLE_FILE_UPLOADS', true),
    enableReporting: getEnvBoolean('ENABLE_REPORTING', true),
    enableAnalytics: getEnvBoolean('ENABLE_ANALYTICS', true)
  }
};

// Validate critical configuration
export const validateConfig = (): void => {
  // Skip validation in development mode
  if (config.environment === 'development') {
    return;
  }
  
  const requiredEnvVars = [
    'DB_PASSWORD',
    'JWT_SECRET',
    'JWT_REFRESH_SECRET'
  ];

  const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Validate JWT secrets are different and strong
  if (config.jwt.accessSecret === config.jwt.refreshSecret) {
    throw new Error('JWT access and refresh secrets must be different');
  }

  if (config.jwt.accessSecret.length < 32 || config.jwt.refreshSecret.length < 32) {
    throw new Error('JWT secrets must be at least 32 characters long');
  }

  // Validate encryption key length
  if (config.security.encryptionKey.length !== 32) {
    throw new Error('Encryption key must be exactly 32 characters long');
  }

  // Reject the insecure hardcoded defaults outside development
  if (config.security.cookieSecret === 'seva_sanvad_cookie_secret') {
    throw new Error('COOKIE_SECRET must be set to a non-default value outside development');
  }

  if (config.security.csrfSecret === 'seva_sanvad_csrf_secret') {
    throw new Error('CSRF_SECRET must be set to a non-default value outside development');
  }

  // Validate production environment settings
  if (config.environment === 'production') {
    if (!config.database.ssl) {
      console.warn('⚠️  WARNING: SSL is disabled for database in production');
    }
    
    if (config.cors.origins.includes('*')) {
      throw new Error('Wildcard CORS origins not allowed in production');
    }
    
    if (config.features.enableSwagger) {
      console.warn('⚠️  WARNING: Swagger is enabled in production');
    }
  }
};

export default config;