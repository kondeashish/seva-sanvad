import { Request, Response, NextFunction } from 'express';
import { ValidationError as JoiValidationError } from 'joi';
import { logger, logError, logSecurityEvent } from '../utils/logger';
import { config } from '../config/config';
import { createErrorResponse } from '@seva-sanvad/shared';

export interface CustomError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
  isOperational?: boolean;
}

export class AppError extends Error implements CustomError {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: any;
  public readonly isOperational: boolean = true;

  constructor(message: string, statusCode: number = 500, code?: string, details?: any) {
    super(message);
    this.statusCode = statusCode;
    this.code = code || this.getDefaultCode(statusCode);
    this.details = details;
    
    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace(this, this.constructor);
  }

  private getDefaultCode(statusCode: number): string {
    switch (statusCode) {
      case 400: return 'BAD_REQUEST';
      case 401: return 'UNAUTHORIZED';
      case 403: return 'FORBIDDEN';
      case 404: return 'NOT_FOUND';
      case 409: return 'CONFLICT';
      case 422: return 'VALIDATION_ERROR';
      case 429: return 'RATE_LIMIT_EXCEEDED';
      case 500: return 'INTERNAL_SERVER_ERROR';
      case 503: return 'SERVICE_UNAVAILABLE';
      default: return 'UNKNOWN_ERROR';
    }
  }
}

// Specific error classes
export class ValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 422, 'VALIDATION_ERROR', details);
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication required') {
    super(message, 401, 'AUTHENTICATION_REQUIRED');
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Access denied') {
    super(message, 403, 'ACCESS_DENIED');
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, 'RESOURCE_NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 409, 'RESOURCE_CONFLICT', details);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message: string = 'Service temporarily unavailable') {
    super(message, 503, 'SERVICE_UNAVAILABLE');
  }
}

// Error handler middleware
export const errorHandler = (
  error: CustomError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Don't process if response already sent
  if (res.headersSent) {
    return next(error);
  }

  // Generate request ID for tracking
  const requestId = req.headers['x-request-id'] as string || generateRequestId();

  // Default error properties
  let statusCode = error.statusCode || 500;
  let code = error.code || 'INTERNAL_SERVER_ERROR';
  let message = error.message || 'Internal server error';
  let details = error.details;

  // Handle different types of errors
  if (error.name === 'ValidationError' && (error as any).isJoi) {
    // Joi validation error
    const validationError = error as JoiValidationError;
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = validationError.details?.map((detail: any) => ({
      field: detail.path?.join('.'),
      message: detail.message,
      value: detail.context?.value
    }));
  } else if (error.name === 'CastError') {
    // Database casting error (invalid ID format, etc.)
    statusCode = 400;
    code = 'INVALID_INPUT';
    message = 'Invalid input format';
  } else if (error.name === 'MongoError' || error.name === 'BulkWriteError') {
    // Database errors
    if (error.message.includes('duplicate key')) {
      statusCode = 409;
      code = 'DUPLICATE_RESOURCE';
      message = 'Resource already exists';
    } else {
      statusCode = 500;
      code = 'DATABASE_ERROR';
      message = 'Database operation failed';
    }
  } else if (error.name === 'JsonWebTokenError') {
    // JWT errors
    statusCode = 401;
    code = 'INVALID_TOKEN';
    message = 'Invalid authentication token';
  } else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Authentication token expired';
  } else if (error.name === 'MulterError') {
    // File upload errors
    statusCode = 400;
    code = 'FILE_UPLOAD_ERROR';
    
    if (error.message.includes('File too large')) {
      message = 'File size exceeds limit';
    } else if (error.message.includes('Unexpected field')) {
      message = 'Unexpected file field';
    } else {
      message = 'File upload failed';
    }
  }

  // Log the error
  const errorLog = {
    requestId,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id,
    statusCode,
    code,
    message,
    stack: error.stack,
    details
  };

  if (statusCode >= 500) {
    logError(error, errorLog);
  } else if (statusCode >= 400) {
    logger.warn('Client error:', errorLog);
  }

  // Log security events for authentication/authorization errors
  if (statusCode === 401 || statusCode === 403) {
    logSecurityEvent({
      type: statusCode === 401 ? 'authentication' : 'authorization',
      severity: statusCode === 401 ? 'medium' : 'high',
      user_id: (req as any).user?.id,
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
      description: message,
      details: {
        method: req.method,
        url: req.originalUrl,
        code
      }
    });
  }

  // Prepare error response
  const errorResponse = createErrorResponse(
    code,
    message,
    config.environment === 'development' ? {
      stack: error.stack,
      details
    } : details
  );

  // Add request ID to response meta  
  errorResponse.meta = {
    version: '1.0'
  } as any;

  // Send error response
  res.status(statusCode).json(errorResponse);
};

// Async error wrapper
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Not found handler
export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
  const error = new NotFoundError(`Route ${req.method} ${req.originalUrl}`);
  next(error);
};

// Validation error handler for express-validator
export const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const validationErrors = errors.array().map((error: any) => ({
      field: error.param,
      message: error.msg,
      value: error.value,
      location: error.location
    }));
    
    const error = new ValidationError('Request validation failed', validationErrors);
    return next(error);
  }
  
  next();
};

// Database error mapper
export const mapDatabaseError = (error: any): AppError => {
  // PostgreSQL specific errors
  if (error.code) {
    switch (error.code) {
      case '23505': // unique_violation
        return new ConflictError('Resource already exists', {
          constraint: error.constraint,
          detail: error.detail
        });
      case '23503': // foreign_key_violation
        return new ValidationError('Referenced resource does not exist', {
          constraint: error.constraint,
          detail: error.detail
        });
      case '23502': // not_null_violation
        return new ValidationError('Required field is missing', {
          column: error.column
        });
      case '23514': // check_violation
        return new ValidationError('Value violates check constraint', {
          constraint: error.constraint
        });
      case '42P01': // undefined_table
        return new AppError('Database schema error', 500, 'SCHEMA_ERROR');
      case '42703': // undefined_column
        return new AppError('Database schema error', 500, 'SCHEMA_ERROR');
      default:
        return new AppError('Database operation failed', 500, 'DATABASE_ERROR', {
          code: error.code,
          detail: error.detail
        });
    }
  }
  
  return new AppError('Database operation failed', 500, 'DATABASE_ERROR');
};

// Generate request ID
const generateRequestId = (): string => {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
};

// Error response helpers
export const sendErrorResponse = (
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: any
): void => {
  const errorResponse = createErrorResponse(code, message, details);
  errorResponse.meta = {
    version: '1.0'
  } as any;
  
  res.status(statusCode).json(errorResponse);
};

export const sendValidationError = (res: Response, errors: any[]): void => {
  sendErrorResponse(res, 422, 'VALIDATION_ERROR', 'Request validation failed', errors);
};

export const sendNotFoundError = (res: Response, resource: string = 'Resource'): void => {
  sendErrorResponse(res, 404, 'RESOURCE_NOT_FOUND', `${resource} not found`);
};

export const sendUnauthorizedError = (res: Response, message: string = 'Authentication required'): void => {
  sendErrorResponse(res, 401, 'AUTHENTICATION_REQUIRED', message);
};

export const sendForbiddenError = (res: Response, message: string = 'Access denied'): void => {
  sendErrorResponse(res, 403, 'ACCESS_DENIED', message);
};

export const sendInternalError = (res: Response, message: string = 'Internal server error'): void => {
  sendErrorResponse(res, 500, 'INTERNAL_SERVER_ERROR', message);
};

export default errorHandler;