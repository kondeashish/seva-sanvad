import { Request, Response, NextFunction } from 'express';
import morgan from 'morgan';
import { v4 as uuidv4 } from 'uuid';
import { logger, logHttpRequest, morganStream } from '../utils/logger';
import { config } from '../config/config';

// Extend Request interface to include custom properties
declare global {
  namespace Express {
    interface Request {
      requestId: string;
      startTime: number;
    }
  }
}

// Request ID middleware
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // Generate or use existing request ID
  req.requestId = (req.get('X-Request-ID') || req.get('X-Correlation-ID') || uuidv4());
  
  // Add request ID to response headers
  res.set('X-Request-ID', req.requestId);
  
  // Store start time for performance tracking
  req.startTime = Date.now();
  
  next();
};

// Custom Morgan tokens
morgan.token('id', (req: Request) => req.requestId);
morgan.token('user-id', (req: Request) => (req as any).user?.id || 'anonymous');
morgan.token('real-ip', (req: Request) => {
  return req.get('X-Forwarded-For') || req.get('X-Real-IP') || req.ip || req.connection.remoteAddress;
});
morgan.token('response-time-ms', (req: Request, res: Response) => {
  if (req.startTime) {
    return `${Date.now() - req.startTime}ms`;
  }
  return '0ms';
});

// Custom log format for different environments
const createLogFormat = (environment: string): string => {
  const baseFormat = ':id :method :url :status :response-time-ms :user-id :real-ip';
  
  if (environment === 'development') {
    return `🌐 ${baseFormat} - :user-agent`;
  } else {
    return `${baseFormat} ":referrer" ":user-agent" :res[content-length]`;
  }
};

// Skip logging for health checks and static files
const shouldSkipLogging = (req: Request, res: Response): boolean => {
  // Skip health checks
  if (req.path === '/health' || req.path === '/ready' || req.path.startsWith('/api/health')) {
    return true;
  }
  
  // Skip static files in production
  if (config.environment === 'production' && req.path.startsWith('/static')) {
    return true;
  }
  
  // Skip successful OPTIONS requests (CORS preflight)
  if (req.method === 'OPTIONS' && res.statusCode < 400) {
    return true;
  }
  
  return false;
};

// Create Morgan middleware
const morganMiddleware = morgan(createLogFormat(config.environment), {
  stream: morganStream,
  skip: shouldSkipLogging,
  buffer: false // Don't buffer log entries
});

// Custom request logger that adds more detailed logging
export const detailedRequestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  
  // Log request details (only in development or for errors)
  if (config.environment === 'development') {
    logger.debug('Incoming Request', {
      requestId: req.requestId,
      method: req.method,
      url: req.originalUrl,
      headers: sanitizeHeaders(req.headers),
      query: req.query,
      body: sanitizeBody(req.body),
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });
  }

  // Store original res.end function
  const originalEnd = res.end;
  
  // Override res.end to capture response details
  (res as any).end = function(chunk?: any, encoding?: any) {
    const responseTime = Date.now() - startTime;
    
    // Log response details
    const responseLog = {
      requestId: req.requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      responseTime,
      contentLength: res.get('Content-Length'),
      userId: (req as any).user?.id,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    };

    // Log at appropriate level
    if (res.statusCode >= 500) {
      logger.error('HTTP Response', responseLog);
    } else if (res.statusCode >= 400) {
      logger.warn('HTTP Response', responseLog);
    } else if (config.environment === 'development') {
      logger.info('HTTP Response', responseLog);
    }

    // Call the original end function
    originalEnd.call(this, chunk, encoding);
  };

  next();
};

// Security-focused request logger for sensitive operations
export const securityRequestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const isSecuritySensitive = 
    req.path.includes('/auth') ||
    req.path.includes('/admin') ||
    req.path.includes('/users') ||
    req.method === 'DELETE';

  if (isSecuritySensitive) {
    logger.info('Security Sensitive Request', {
      requestId: req.requestId,
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: (req as any).user?.id,
      timestamp: new Date().toISOString()
    });
  }

  next();
};

// Performance logger for slow requests
export const performanceLogger = (threshold: number = 1000) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const startTime = Date.now();
    
    // Override res.end to check performance
    const originalEnd = res.end;
    (res as any).end = function(chunk?: any, encoding?: any) {
      const responseTime = Date.now() - startTime;
      
      if (responseTime > threshold) {
        logger.warn('Slow Request', {
          requestId: req.requestId,
          method: req.method,
          url: req.originalUrl,
          responseTime,
          statusCode: res.statusCode,
          userId: (req as any).user?.id,
          threshold
        });
      }
      
      // Call the original end function
      originalEnd.call(this, chunk, encoding);
    };
    
    next();
  };
};

// Error request logger (for requests that result in errors)
export const errorRequestLogger = (req: Request, res: Response, next: NextFunction): void => {
  // Override res.end to capture error responses
  const originalEnd = res.end;
  (res as any).end = function(chunk?: any, encoding?: any) {
    if (res.statusCode >= 400) {
      logger.warn('Error Response', {
        requestId: req.requestId,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        headers: sanitizeHeaders(req.headers),
        query: req.query,
        body: sanitizeBody(req.body),
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: (req as any).user?.id,
        responseBody: chunk ? chunk.toString().substring(0, 500) : undefined
      });
    }
    
    // Call the original end function
    originalEnd.call(this, chunk, encoding);
  };
  
  next();
};

// Utility functions for sanitizing sensitive data
const sanitizeHeaders = (headers: any): any => {
  const sanitized = { ...headers };
  
  // Remove sensitive headers
  const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key', 'x-access-token'];
  sensitiveHeaders.forEach(header => {
    if (sanitized[header]) {
      sanitized[header] = '[REDACTED]';
    }
  });
  
  return sanitized;
};

const sanitizeBody = (body: any): any => {
  if (!body || typeof body !== 'object') {
    return body;
  }
  
  const sanitized = { ...body };
  
  // Remove sensitive fields
  const sensitiveFields = [
    'password', 
    'currentPassword', 
    'newPassword', 
    'confirmPassword',
    'token',
    'refreshToken',
    'secret',
    'key',
    'apiKey',
    'accessToken'
  ];
  
  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });
  
  return sanitized;
};

// Rate limit logging
export const rateLimitLogger = (req: Request, res: Response, next: NextFunction): void => {
  const rateLimitRemaining = res.get('X-RateLimit-Remaining');
  const rateLimitLimit = res.get('X-RateLimit-Limit');

  if (rateLimitRemaining && parseInt(rateLimitRemaining) < 10) {
    logger.warn('Rate Limit Warning', {
      requestId: req.requestId,
      ip: req.ip,
      remaining: rateLimitRemaining,
      limit: rateLimitLimit,
      userAgent: req.get('User-Agent'),
      url: req.originalUrl
    });
  }

  next();
};

// Combine all request logging middleware
export const requestLogger = [
  requestIdMiddleware,
  morganMiddleware,
  detailedRequestLogger,
  securityRequestLogger,
  performanceLogger(2000), // Log requests taking more than 2 seconds
  errorRequestLogger,
  rateLimitLogger
];

export default requestLogger;