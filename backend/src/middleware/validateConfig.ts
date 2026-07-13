import { Request, Response, NextFunction } from 'express';
import { config } from '../config/config';
import { logger } from '../utils/logger';

export const validateConfig = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // Validate critical configuration on first request
    if (!validateConfig.validated) {
      validateCriticalConfig();
      validateConfig.validated = true;
      logger.info('Configuration validation completed successfully');
    }
    
    next();
  } catch (error) {
    logger.error('Configuration validation failed:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'CONFIG_ERROR',
        message: 'Server configuration error'
      }
    });
  }
};

// Add static property to track validation status
validateConfig.validated = false;

const validateCriticalConfig = (): void => {
  const errors: string[] = [];
  
  // Validate database configuration
  if (!config.database.host || !config.database.password) {
    errors.push('Database configuration incomplete');
  }
  
  // Validate JWT secrets
  if (!config.jwt.accessSecret || !config.jwt.refreshSecret) {
    errors.push('JWT secrets not configured');
  }
  
  if (config.jwt.accessSecret === config.jwt.refreshSecret) {
    errors.push('JWT access and refresh secrets must be different');
  }
  
  // Validate Redis configuration
  if (!config.redis.host) {
    errors.push('Redis configuration incomplete');
  }
  
  // Production-specific validations
  if (config.environment === 'production') {
    if (config.cors.origins.includes('*')) {
      errors.push('Wildcard CORS origins not allowed in production');
    }
    
    if (config.jwt.accessSecret.length < 32) {
      errors.push('JWT secret too short for production');
    }
    
    if (!config.database.ssl) {
      logger.warn('SSL not enabled for database in production');
    }
  }
  
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed: ${errors.join(', ')}`);
  }
};

export default validateConfig;