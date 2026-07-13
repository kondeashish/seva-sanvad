import { Request, Response, NextFunction } from 'express';
import { NotFoundError } from './errorHandler';
import { logger } from '../utils/logger';

export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  // Log the 404 attempt
  logger.warn('Route not found', {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    referrer: req.get('Referrer'),
    requestId: req.requestId
  });

  // Create appropriate error message based on path
  let message = `Route ${req.method} ${req.originalUrl} not found`;
  
  if (req.originalUrl.startsWith('/api/')) {
    message = `API endpoint ${req.method} ${req.originalUrl} not found`;
  }

  const error = new NotFoundError(message);
  next(error);
};

export default notFoundHandler;