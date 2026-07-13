import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { Pool } from 'pg';
import Redis from 'ioredis';

import { config } from './config/config';
import { logger } from './utils/logger';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';
import { securityHeaders } from './middleware/securityHeaders';
import { validateConfig } from './middleware/validateConfig';
import { auditLogger } from './middleware/auditLogger';

// Import routes
import authRoutes from './routes/auth';
import citizenRoutes from './routes/citizen';
import feedbackRoutes from './routes/feedback';
import userRoutes from './routes/user';
import asskRoutes from './routes/assk';
import escalationRoutes from './routes/escalation';
import notificationRoutes from './routes/notification';
import reportRoutes from './routes/report';
import dashboardRoutes from './routes/dashboard';
import adminRoutes from './routes/admin';
import healthRoutes from './routes/health';
import qrRoutes from './routes/qr';

export async function createApp(db: Pool, redis: Redis): Promise<Express> {
  const app = express();

  // Trust proxy (for load balancers, reverse proxies)
  app.set('trust proxy', 1);

  // Validate configuration
  app.use(validateConfig);

  // Security headers
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    }
  }));

  // Additional security headers
  app.use(securityHeaders);

  // CORS configuration
  app.use(cors({
    origin: (origin, callback) => {
      const allowedOrigins = config.cors.origins;

      // Allow requests with no origin (like mobile apps, curl, etc.)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type', 
      'Authorization', 
      'X-Requested-With',
      'X-API-Key',
      'X-Request-ID',
      'X-User-Agent',
      'Accept',
      'Origin'
    ],
    exposedHeaders: [
      'X-Total-Count',
      'X-Page-Count',
      'X-Current-Page',
      'X-Rate-Limit-Limit',
      'X-Rate-Limit-Remaining',
      'X-Rate-Limit-Reset'
    ],
    credentials: true,
    maxAge: 86400 // 24 hours
  }));

  // Compression
  app.use(compression({
    level: 6,
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      return compression.filter(req, res);
    }
  }));

  // Body parsing
  app.use(express.json({ 
    limit: '10mb',
    verify: (req, res, buf) => {
      // Store raw body for webhook signature verification if needed
      (req as any).rawBody = buf;
    }
  }));
  app.use(express.urlencoded({ 
    extended: true, 
    limit: '10mb' 
  }));

  // Cookie parsing
  app.use(cookieParser(config.security.cookieSecret));

  // Rate limiting (disabled in development)
  const limiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      if (config.environment === 'development') return true;
      return req.path === '/api/health' || req.path === '/health';
    },
    keyGenerator: (req) => {
      return req.ip || req.connection.remoteAddress || 'unknown';
    },
    handler: (req, res, _next, options) => {
      logger.warn(`Rate limit exceeded for IP: ${req.ip}`, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        url: req.url,
        method: req.method
      });
      res.status(429).json({
        success: false,
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.round(options.windowMs / 1000)
        }
      });
    }
  });

  app.use('/api', limiter);

  // Request logging
  app.use(requestLogger);

  // Audit logging middleware
  app.use(auditLogger(db));

  // Make database and redis available to routes
  app.locals.db = db;
  app.locals.redis = redis;

  // API routes
  const apiRouter = express.Router();
  
  // Mount route handlers
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/citizen', citizenRoutes);
  apiRouter.use('/feedback', feedbackRoutes);
  apiRouter.use('/users', userRoutes);
  apiRouter.use('/assk', asskRoutes);
  apiRouter.use('/escalations', escalationRoutes);
  apiRouter.use('/notifications', notificationRoutes);
  apiRouter.use('/reports', reportRoutes);
  apiRouter.use('/dashboard', dashboardRoutes);
  apiRouter.use('/admin', adminRoutes);
  apiRouter.use('/qr', qrRoutes);
  apiRouter.use('/health', healthRoutes);

  // Mount API router
  app.use('/api/v1', apiRouter);

  // Legacy health check (for load balancers)
  app.get('/health', healthRoutes);
  app.get('/ready', healthRoutes);

  // API documentation (only in development)
  if (config.environment === 'development' && config.features.enableSwagger) {
    try {
      const swaggerUi = require('swagger-ui-express');
      const swaggerDocument = require('../swagger.json');
    
      app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
        customCss: '.swagger-ui .topbar { display: none }',
        customSiteTitle: 'Seva Sanvad API Documentation',
        swaggerOptions: {
          persistAuthorization: true,
          displayRequestDuration: true,
          tryItOutEnabled: true,
          filter: true,
          displayOperationId: true
        }
      }));
    } catch (error) {
      logger.warn('⚠️ Swagger documentation not available (swagger.json not found)');
    }
  }

  // Serve static files (for QR codes, uploads, etc.)
  app.use('/static', express.static(config.upload.path, {
    maxAge: '1y',
    etag: true,
    lastModified: true,
    setHeaders: (res, path) => {
      // Security headers for static files
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
    }
  }));

  // Root endpoint
  app.get('/', (req: Request, res: Response) => {
    res.json({
      success: true,
      message: 'Seva Sanvad API Server',
      version: '1.0.0',
      environment: config.environment,
      timestamp: new Date().toISOString(),
      docs: config.environment === 'development' ? '/api/docs' : undefined
    });
  });

  // Handle 404 for API routes
  app.all('/api/*', notFoundHandler);

  // Global error handler (must be last)
  app.use(errorHandler);

  logger.info('✅ Express application configured successfully');
  
  return app;
}