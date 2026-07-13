import { Router, Request, Response } from 'express';
import { Pool } from 'pg';
import Redis from 'ioredis';
import { config } from '../config/config';
import { getDatabaseHealth } from '../config/database';
import { getRedisHealth } from '../config/redis';
import { createSuccessResponse } from '@seva-sanvad/shared';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  environment: string;
  uptime: number;
  services: {
    database: ServiceHealth;
    redis: ServiceHealth;
    email_service: ServiceHealth;
    sms_service: ServiceHealth;
    file_system: ServiceHealth;
  };
  system: {
    memory: {
      used: number;
      free: number;
      total: number;
      percentage: number;
    };
    cpu: {
      usage: number;
      loadAverage: number[];
    };
    disk?: {
      used: number;
      free: number;
      total: number;
      percentage: number;
    };
  };
  performance: {
    responseTime: number;
    requestCount: number;
    averageResponseTime: number;
  };
}

interface ServiceHealth {
  status: 'up' | 'down' | 'degraded';
  responseTime?: number;
  lastChecked: string;
  error?: string;
  details?: any;
}

// Simple in-memory performance tracking
const performanceMetrics = {
  requestCount: 0,
  totalResponseTime: 0,
  lastReset: Date.now()
};

// Health check endpoint
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const startTime = Date.now();
  const db: Pool = req.app.locals.db;
  const redis: Redis = req.app.locals.redis;

  try {
    // Get system information
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    const loadAverage = require('os').loadavg();

    // Check database health
    const databaseHealth = await getDatabaseHealth();
    
    // Check Redis health
    const redisHealth = await getRedisHealth();
    
    // Check email service (mock check - replace with actual service check)
    const emailServiceHealth = await checkEmailService();
    
    // Check SMS service (mock check - replace with actual service check)
    const smsServiceHealth = await checkSMSService();
    
    // Check file system
    const fileSystemHealth = await checkFileSystem();

    // Calculate performance metrics
    const responseTime = Date.now() - startTime;
    performanceMetrics.requestCount++;
    performanceMetrics.totalResponseTime += responseTime;
    
    const averageResponseTime = performanceMetrics.totalResponseTime / performanceMetrics.requestCount;

    // Determine overall health status
    const services = [databaseHealth, redisHealth, emailServiceHealth, smsServiceHealth, fileSystemHealth];
    const unhealthyServices = services.filter(service => service.status === 'unhealthy').length;
    const degradedServices = services.filter(service => service.status === 'degraded').length;
    
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
    if (unhealthyServices > 0) {
      overallStatus = 'unhealthy';
    } else if (degradedServices > 0) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'healthy';
    }

    // Build health response
    const healthResponse: HealthCheckResponse = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      environment: config.environment,
      uptime: Math.floor(process.uptime()),
      services: {
        database: {
          status: databaseHealth.status === 'healthy' ? 'up' : 'down',
          responseTime: databaseHealth.responseTime,
          lastChecked: new Date().toISOString(),
          error: databaseHealth.error,
          details: databaseHealth.details
        },
        redis: {
          status: redisHealth.status === 'healthy' ? 'up' : 'down',
          responseTime: redisHealth.responseTime,
          lastChecked: new Date().toISOString(),
          error: redisHealth.error,
          details: redisHealth.details
        },
        email_service: emailServiceHealth,
        sms_service: smsServiceHealth,
        file_system: fileSystemHealth
      },
      system: {
        memory: {
          used: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
          free: Math.round((memoryUsage.heapTotal - memoryUsage.heapUsed) / 1024 / 1024), // MB
          total: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
          percentage: Math.round((memoryUsage.heapUsed / memoryUsage.heapTotal) * 100)
        },
        cpu: {
          usage: Math.round((cpuUsage.user + cpuUsage.system) / 1000), // ms
          loadAverage: loadAverage
        }
      },
      performance: {
        responseTime,
        requestCount: performanceMetrics.requestCount,
        averageResponseTime: Math.round(averageResponseTime)
      }
    };

    // Set appropriate HTTP status code
    const statusCode = overallStatus === 'healthy' ? 200 : 
                      overallStatus === 'degraded' ? 200 : 503;

    const response = createSuccessResponse(healthResponse, 'Health check completed');
    res.status(statusCode).json(response);

  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    const healthResponse: HealthCheckResponse = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      environment: config.environment,
      uptime: Math.floor(process.uptime()),
      services: {
        database: { status: 'down', lastChecked: new Date().toISOString(), error: 'Health check failed' },
        redis: { status: 'down', lastChecked: new Date().toISOString(), error: 'Health check failed' },
        email_service: { status: 'down', lastChecked: new Date().toISOString(), error: 'Health check failed' },
        sms_service: { status: 'down', lastChecked: new Date().toISOString(), error: 'Health check failed' },
        file_system: { status: 'down', lastChecked: new Date().toISOString(), error: 'Health check failed' }
      },
      system: {
        memory: { used: 0, free: 0, total: 0, percentage: 0 },
        cpu: { usage: 0, loadAverage: [0, 0, 0] }
      },
      performance: {
        responseTime,
        requestCount: 0,
        averageResponseTime: 0
      }
    };

    const response = createSuccessResponse(healthResponse, 'Health check failed');
    res.status(503).json(response);
  }
}));

// Readiness probe (Kubernetes)
router.get('/ready', asyncHandler(async (req: Request, res: Response) => {
  const db: Pool = req.app.locals.db;
  const redis: Redis = req.app.locals.redis;

  try {
    // Quick readiness checks
    if (!db || !redis) {
      return res.status(503).json({
        status: 'not_ready',
        message: 'Required services not initialized'
      });
    }

    // Quick database connectivity check
    const dbClient = await db.connect();
    await dbClient.query('SELECT 1');
    dbClient.release();

    // Quick Redis connectivity check
    await redis.ping();

    res.json({
      status: 'ready',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(503).json({
      status: 'not_ready',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}));

// Liveness probe (Kubernetes)
router.get('/live', (req: Request, res: Response) => {
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime())
  });
});

// Detailed system information (admin only)
router.get('/system', asyncHandler(async (req: Request, res: Response) => {
  // This should be protected with admin authentication in production
  const os = require('os');
  const fs = require('fs').promises;
  const path = require('path');

  try {
    const systemInfo = {
      timestamp: new Date().toISOString(),
      server: {
        hostname: os.hostname(),
        platform: os.platform(),
        architecture: os.arch(),
        nodeVersion: process.version,
        uptime: Math.floor(process.uptime()),
        processId: process.pid
      },
      memory: {
        system: {
          total: Math.round(os.totalmem() / 1024 / 1024), // MB
          free: Math.round(os.freemem() / 1024 / 1024), // MB
          used: Math.round((os.totalmem() - os.freemem()) / 1024 / 1024), // MB
        },
        process: process.memoryUsage()
      },
      cpu: {
        count: os.cpus().length,
        model: os.cpus()[0]?.model,
        loadAverage: os.loadavg(),
        usage: process.cpuUsage()
      },
      network: os.networkInterfaces(),
      environment: {
        nodeEnv: config.environment,
        timezone: process.env.TZ || 'Asia/Kolkata'
      }
    };

    const response = createSuccessResponse(systemInfo, 'System information retrieved');
    res.json(response);

  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SYSTEM_INFO_ERROR',
        message: 'Failed to retrieve system information'
      }
    });
  }
}));

// Reset performance metrics (admin only)
router.post('/reset-metrics', (req: Request, res: Response) => {
  performanceMetrics.requestCount = 0;
  performanceMetrics.totalResponseTime = 0;
  performanceMetrics.lastReset = Date.now();

  res.json({
    success: true,
    message: 'Performance metrics reset',
    timestamp: new Date().toISOString()
  });
});

// Helper functions for service health checks
async function checkEmailService(): Promise<ServiceHealth> {
  // Mock implementation - replace with actual email service check
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        status: 'up',
        responseTime: 150,
        lastChecked: new Date().toISOString(),
        details: {
          provider: 'Government Email Service',
          configured: !!config.email.apiKey
        }
      });
    }, 100);
  });
}

async function checkSMSService(): Promise<ServiceHealth> {
  // Mock implementation - replace with actual SMS service check
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        status: 'up',
        responseTime: 200,
        lastChecked: new Date().toISOString(),
        details: {
          provider: 'Government SMS Gateway',
          configured: !!config.sms.apiKey
        }
      });
    }, 100);
  });
}

async function checkFileSystem(): Promise<ServiceHealth> {
  const startTime = Date.now();
  
  try {
    const fs = require('fs').promises;
    const testFile = require('path').join(config.upload.path, '.health-check');
    
    // Test write
    await fs.writeFile(testFile, 'health-check');
    
    // Test read
    await fs.readFile(testFile);
    
    // Clean up
    await fs.unlink(testFile);
    
    return {
      status: 'up',
      responseTime: Date.now() - startTime,
      lastChecked: new Date().toISOString(),
      details: {
        uploadPath: config.upload.path,
        writable: true,
        readable: true
      }
    };
  } catch (error) {
    return {
      status: 'down',
      responseTime: Date.now() - startTime,
      lastChecked: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'File system check failed',
      details: {
        uploadPath: config.upload.path,
        writable: false,
        readable: false
      }
    };
  }
}

export default router;