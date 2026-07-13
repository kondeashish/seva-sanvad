import { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import { logAuditEvent } from '../utils/logger';
import { config } from '../config/config';

export const auditLogger = (db: Pool) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Only audit if enabled
    if (!config.features.enableAuditLogging) {
      return next();
    }

    // Skip audit logging for health checks and static files
    if (shouldSkipAuditLogging(req.path)) {
      return next();
    }

    const startTime = Date.now();
    
    // Store original res.end to capture response
    const originalEnd = res.end;
    
    (res as any).end = function(chunk?: any, encoding?: any) {
      const executionTime = Date.now() - startTime;
      
      // Log audit event for important operations
      if (shouldAuditRequest(req, res)) {
        logAuditEvent({
          user_id: (req as any).user?.id,
          session_id: (req as any).user?.sessionId,
          action: `${req.method} ${req.originalUrl}`,
          resource: determineResource(req.originalUrl),
          resource_id: extractResourceId(req),
          ip_address: req.ip,
          user_agent: req.get('User-Agent'),
          success: res.statusCode < 400,
          details: {
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            executionTime,
            requestId: req.requestId,
            userAgent: req.get('User-Agent'),
            query: sanitizeQuery(req.query),
            body: sanitizeBody(req.body)
          }
        });
        
        // Also log to database for critical operations
        if (isCriticalOperation(req, res)) {
          logToDatabase(db, req, res, executionTime).catch(error => {
            console.error('Failed to log audit event to database:', error);
          });
        }
      }
      
      // Call original end
      originalEnd.call(this, chunk, encoding);
    };
    
    next();
  };
};

// Determine if request should be audited
const shouldAuditRequest = (req: Request, res: Response): boolean => {
  // Audit all POST, PUT, PATCH, DELETE requests
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return true;
  }
  
  // Audit authentication requests
  if (req.path.includes('/auth')) {
    return true;
  }
  
  // Audit admin operations
  if (req.path.includes('/admin')) {
    return true;
  }
  
  // Audit user management
  if (req.path.includes('/users')) {
    return true;
  }
  
  // Audit sensitive GET operations
  if (req.method === 'GET' && (
    req.path.includes('/reports') ||
    req.path.includes('/export') ||
    req.path.includes('/dashboard')
  )) {
    return true;
  }
  
  // Audit failed requests
  if (res.statusCode >= 400) {
    return true;
  }
  
  return false;
};

// Determine if this is a critical operation requiring database audit
const isCriticalOperation = (req: Request, res: Response): boolean => {
  // Authentication events
  if (req.path.includes('/auth/login') || req.path.includes('/auth/logout')) {
    return true;
  }
  
  // User management
  if (req.path.includes('/users') && ['POST', 'PUT', 'DELETE'].includes(req.method)) {
    return true;
  }
  
  // Admin operations
  if (req.path.includes('/admin')) {
    return true;
  }
  
  // Data exports
  if (req.path.includes('/export') || req.path.includes('/reports')) {
    return true;
  }
  
  // Escalations
  if (req.path.includes('/escalations') && req.method === 'POST') {
    return true;
  }
  
  return false;
};

// Skip audit logging for these paths
const shouldSkipAuditLogging = (path: string): boolean => {
  const skipPaths = [
    '/health',
    '/ready',
    '/live',
    '/api/health',
    '/static/',
    '/favicon.ico'
  ];
  
  return skipPaths.some(skipPath => path.startsWith(skipPath));
};

// Determine resource type from URL
const determineResource = (url: string): string => {
  if (url.includes('/feedback')) return 'feedback';
  if (url.includes('/users')) return 'user';
  if (url.includes('/auth')) return 'auth';
  if (url.includes('/admin')) return 'admin';
  if (url.includes('/assk')) return 'assk';
  if (url.includes('/escalations')) return 'escalation';
  if (url.includes('/notifications')) return 'notification';
  if (url.includes('/reports')) return 'report';
  if (url.includes('/dashboard')) return 'dashboard';
  
  return 'unknown';
};

// Extract resource ID from request
const extractResourceId = (req: Request): string | undefined => {
  // Look for ID in URL parameters
  if (req.params.id) {
    return req.params.id;
  }
  
  // Look for ID in URL path
  const pathParts = req.originalUrl.split('/');
  const idPart = pathParts.find(part => 
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(part)
  );
  
  return idPart;
};

// Sanitize query parameters for logging
const sanitizeQuery = (query: any): any => {
  if (!query || typeof query !== 'object') {
    return query;
  }
  
  const sanitized = { ...query };
  
  // Remove sensitive query parameters
  const sensitiveParams = ['password', 'token', 'key', 'secret'];
  sensitiveParams.forEach(param => {
    if (sanitized[param]) {
      sanitized[param] = '[REDACTED]';
    }
  });
  
  return sanitized;
};

// Sanitize request body for logging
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
    'apiKey'
  ];
  
  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });
  
  return sanitized;
};

// Log critical events to database
const logToDatabase = async (
  db: Pool,
  req: Request,
  res: Response,
  executionTime: number
): Promise<void> => {
  try {
    const client = await db.connect();
    
    await client.query(`
      INSERT INTO audit_logs (
        user_id,
        session_id,
        resource_type,
        action,
        resource_id,
        old_values,
        new_values,
        ip_address,
        user_agent,
        request_id,
        endpoint,
        method,
        response_code,
        success
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    `, [
      (req as any).user?.id || null,
      (req as any).user?.sessionId || null,
      determineResource(req.originalUrl),
      req.method,
      extractResourceId(req) || null,
      null, // old_values - would be populated for UPDATE/DELETE
      req.method === 'POST' ? JSON.stringify(sanitizeBody(req.body)) : null,
      req.ip,
      req.get('User-Agent'),
      req.requestId,
      req.originalUrl,
      req.method,
      res.statusCode,
      res.statusCode < 400 // success = true if status code < 400
    ]);
    
    client.release();
  } catch (error) {
    // Don't throw error to avoid disrupting the request
    console.error('Database audit logging failed:', error);
  }
};

export default auditLogger;