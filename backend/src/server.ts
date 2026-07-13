import dotenv from 'dotenv';
import path from 'path';

// Load environment variables first
dotenv.config();

import { createApp } from './app';
import { logger } from './utils/logger';
import { config } from './config/config';
import { connectDatabase, testDatabaseConnection } from './config/database';
import { connectRedis, testRedisConnection } from './config/redis';
import { gracefulShutdown } from './utils/gracefulShutdown';

async function startServer(): Promise<void> {
  try {
    logger.info('🚀 Starting Seva Sanvad Backend Server...');
    logger.info(`📍 Environment: ${config.environment}`);
    logger.info(`🔧 Node Version: ${process.version}`);
    logger.info(`📅 Started at: ${new Date().toISOString()}`);

    // Connect to databases
    let db, redis;
    
    // Test database connection
    logger.info('📊 Connecting to PostgreSQL...');
    db = await connectDatabase();
    const dbConnected = await testDatabaseConnection(db);
    
    if (!dbConnected) {
      throw new Error('Failed to connect to PostgreSQL database');
    }
    logger.info('✅ PostgreSQL connected successfully');

    // Test Redis connection
    logger.info('🔴 Connecting to Redis...');
    redis = connectRedis();
    const redisConnected = await testRedisConnection(redis);
    
    if (!redisConnected) {
      throw new Error('Failed to connect to Redis');
    }
    logger.info('✅ Redis connected successfully');

    // Create Express app
    logger.info('🌐 Creating Express application...');
    const app = await createApp(db, redis);

    // Start HTTP server
    const server = app.listen(config.port, config.host, () => {
      logger.info(`🎯 Server is running on http://${config.host}:${config.port}`);
      logger.info(`📚 API Documentation: http://${config.host}:${config.port}/api/docs`);
      logger.info(`💚 Health Check: http://${config.host}:${config.port}/api/health`);
      logger.info('🔥 Server is ready to handle requests!');
    });

    // Configure server
    server.keepAliveTimeout = 60000;
    server.headersTimeout = 65000;

    // Setup graceful shutdown
    gracefulShutdown(server, db, redis);

  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  logger.error('💥 Uncaught Exception:', error);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: unknown, promise: Promise<any>) => {
  logger.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Handle SIGTERM signal (Docker, Kubernetes)
process.on('SIGTERM', () => {
  logger.info('🛑 SIGTERM received, starting graceful shutdown...');
});

// Handle SIGINT signal (Ctrl+C)
process.on('SIGINT', () => {
  logger.info('🛑 SIGINT received, starting graceful shutdown...');
});

// Start the server
startServer().catch((error) => {
  logger.error('💥 Failed to start server:', error);
  process.exit(1);
});