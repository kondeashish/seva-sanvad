import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import { config } from '../config/config';

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Define log colors for console output
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

winston.addColors(colors);

// Create log directory
const logDir = path.join(process.cwd(), 'logs');

// Custom format for structured logging
const customFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf((info) => {
    const { timestamp, level, message, ...meta } = info;
    
    const logObject: Record<string, any> = {
      timestamp,
      level: level.toUpperCase(),
      message,
      environment: config.environment,
      service: 'seva-sanvad-api',
      version: '1.0.0',
      ...meta
    };

    // Add stack trace for errors
    if (info.stack) {
      logObject.stack = info.stack;
    }

    return JSON.stringify(logObject);
  })
);

// Console format for development
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'HH:mm:ss.SSS' }),
  winston.format.colorize({ all: true }),
  winston.format.errors({ stack: true }),
  winston.format.printf((info) => {
    const { timestamp, level, message, ...meta } = info;
    
    let logMessage = `${timestamp} [${level}]: ${message}`;
    
    // Add metadata if present
    if (Object.keys(meta).length > 0) {
      logMessage += ` ${JSON.stringify(meta, null, 2)}`;
    }

    // Add stack trace for errors in development
    if (info.stack && config.environment === 'development') {
      logMessage += `\n${info.stack}`;
    }

    return logMessage;
  })
);

// Create transports array
const transports: winston.transport[] = [];

// Console transport for development
if (config.environment === 'development') {
  transports.push(
    new winston.transports.Console({
      level: 'debug',
      format: consoleFormat,
      handleExceptions: true,
      handleRejections: true
    })
  );
} else {
  // Simple console for production (structured JSON)
  transports.push(
    new winston.transports.Console({
      level: config.logging.level,
      format: customFormat,
      handleExceptions: true,
      handleRejections: true
    })
  );
}

// File transports for all environments
transports.push(
  // Error logs
  new DailyRotateFile({
    filename: path.join(logDir, 'error-%DATE%.log'),
    datePattern: config.logging.datePattern,
    level: 'error',
    format: customFormat,
    handleExceptions: true,
    handleRejections: true,
    maxFiles: config.logging.maxFiles,
    maxSize: config.logging.maxSize,
    zippedArchive: true,
    auditFile: path.join(logDir, '.error-audit.json')
  }),

  // Combined logs
  new DailyRotateFile({
    filename: path.join(logDir, 'combined-%DATE%.log'),
    datePattern: config.logging.datePattern,
    level: config.logging.level,
    format: customFormat,
    maxFiles: config.logging.maxFiles,
    maxSize: config.logging.maxSize,
    zippedArchive: true,
    auditFile: path.join(logDir, '.combined-audit.json')
  }),

  // HTTP access logs
  new DailyRotateFile({
    filename: path.join(logDir, 'access-%DATE%.log'),
    datePattern: config.logging.datePattern,
    level: 'http',
    format: customFormat,
    maxFiles: config.logging.maxFiles,
    maxSize: config.logging.maxSize,
    zippedArchive: true,
    auditFile: path.join(logDir, '.access-audit.json')
  })
);

// Audit logs (separate for security/compliance)
if (config.features.enableAuditLogging) {
  transports.push(
    new DailyRotateFile({
      filename: path.join(logDir, 'audit-%DATE%.log'),
      datePattern: config.logging.datePattern,
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
        winston.format.printf((info) => {
          if (info.type === 'audit') {
            return JSON.stringify({
              timestamp: info.timestamp,
              type: 'audit',
              ...info
            });
          }
          return ''; // Don't log non-audit messages to audit file
        })
      ),
      maxFiles: '2555d', // 7 years retention for audit logs
      maxSize: config.logging.maxSize,
      zippedArchive: true,
      auditFile: path.join(logDir, '.audit-audit.json')
    })
  );
}

// Create the logger
export const logger = winston.createLogger({
  levels,
  level: config.logging.level,
  format: customFormat,
  transports,
  exitOnError: false,
  silent: process.env.NODE_ENV === 'test'
});

// Create specialized loggers
export const auditLogger = winston.createLogger({
  levels,
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new DailyRotateFile({
      filename: path.join(logDir, 'audit-%DATE%.log'),
      datePattern: config.logging.datePattern,
      maxFiles: '2555d', // 7 years
      maxSize: config.logging.maxSize,
      zippedArchive: true
    })
  ],
  exitOnError: false
});

export const securityLogger = winston.createLogger({
  levels,
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new DailyRotateFile({
      filename: path.join(logDir, 'security-%DATE%.log'),
      datePattern: config.logging.datePattern,
      maxFiles: '365d', // 1 year
      maxSize: config.logging.maxSize,
      zippedArchive: true
    })
  ],
  exitOnError: false
});

export const performanceLogger = winston.createLogger({
  levels,
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new DailyRotateFile({
      filename: path.join(logDir, 'performance-%DATE%.log'),
      datePattern: config.logging.datePattern,
      maxFiles: '30d',
      maxSize: config.logging.maxSize,
      zippedArchive: true
    })
  ],
  exitOnError: false
});

// Utility functions for structured logging
export const logAuditEvent = (event: {
  user_id?: string;
  session_id?: string;
  action: string;
  resource?: string;
  resource_id?: string;
  ip_address?: string;
  user_agent?: string;
  success: boolean;
  details?: any;
  timestamp?: Date;
}) => {
  auditLogger.info('Audit Event', {
    type: 'audit',
    timestamp: event.timestamp || new Date(),
    user_id: event.user_id,
    session_id: event.session_id,
    action: event.action,
    resource: event.resource,
    resource_id: event.resource_id,
    ip_address: event.ip_address,
    user_agent: event.user_agent,
    success: event.success,
    details: event.details
  });
};

export const logSecurityEvent = (event: {
  type: 'authentication' | 'authorization' | 'data_access' | 'security_incident';
  severity: 'low' | 'medium' | 'high' | 'critical';
  user_id?: string;
  ip_address?: string;
  user_agent?: string;
  description: string;
  details?: any;
}) => {
  securityLogger.warn('Security Event', {
    type: 'security',
    event_type: event.type,
    severity: event.severity,
    user_id: event.user_id,
    ip_address: event.ip_address,
    user_agent: event.user_agent,
    description: event.description,
    details: event.details,
    timestamp: new Date()
  });
};

export const logPerformanceMetric = (metric: {
  operation: string;
  duration_ms: number;
  success: boolean;
  details?: any;
}) => {
  performanceLogger.info('Performance Metric', {
    type: 'performance',
    operation: metric.operation,
    duration_ms: metric.duration_ms,
    success: metric.success,
    details: metric.details,
    timestamp: new Date()
  });
};

// Error logging with context
export const logError = (error: Error, context?: any) => {
  logger.error(error.message, {
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack
    },
    context,
    timestamp: new Date()
  });
};

// HTTP request logging
export const logHttpRequest = (req: any, res: any, responseTime: number) => {
  const logData = {
    method: req.method,
    url: req.originalUrl || req.url,
    status: res.statusCode,
    response_time: responseTime,
    ip: req.ip || req.connection?.remoteAddress,
    user_agent: req.get('User-Agent'),
    user_id: req.user?.id,
    content_length: res.get('content-length'),
    referrer: req.get('Referrer'),
    timestamp: new Date()
  };

  // Log at appropriate level based on status code
  if (res.statusCode >= 500) {
    logger.error('HTTP Request', logData);
  } else if (res.statusCode >= 400) {
    logger.warn('HTTP Request', logData);
  } else {
    logger.http('HTTP Request', logData);
  }
};

// Development helpers
export const logDevelopment = (message: string, data?: any) => {
  if (config.environment === 'development') {
    logger.debug(message, data);
  }
};

export const logSQL = (query: string, params?: any[], duration?: number) => {
  if (config.environment === 'development') {
    logger.debug('SQL Query', {
      query: query.replace(/\s+/g, ' ').trim(),
      params,
      duration_ms: duration
    });
  }
};

// Stream for Morgan HTTP logging middleware
export const morganStream = {
  write: (message: string) => {
    // Morgan message format is already formatted, just log it
    logger.http(message.trim());
  }
};

export default logger;