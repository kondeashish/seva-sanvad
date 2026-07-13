import { Server } from 'http';
import { Pool } from 'pg';
import Redis from 'ioredis';
import { logger } from './logger';

let isShuttingDown = false;
const shutdownTimeout = 30000; // 30 seconds

export const gracefulShutdown = (server: Server, db: Pool, redis: Redis): void => {
  const shutdown = async (signal: string) => {
    if (isShuttingDown) {
      logger.warn(`Received ${signal} but shutdown already in progress`);
      return;
    }

    isShuttingDown = true;
    logger.info(`🛑 Received ${signal}, starting graceful shutdown...`);

    // Set a timeout for forced shutdown
    const forceShutdownTimer = setTimeout(() => {
      logger.error('⚠️ Forced shutdown due to timeout');
      process.exit(1);
    }, shutdownTimeout);

    try {
      // Step 1: Stop accepting new requests
      logger.info('1️⃣ Stopping server from accepting new connections...');
      server.close(() => {
        logger.info('✅ Server stopped accepting new connections');
      });

      // Step 2: Wait for existing connections to close
      logger.info('2️⃣ Waiting for existing connections to close...');
      await waitForConnectionsToClose(server);

      // Step 3: Close database connections
      logger.info('3️⃣ Closing database connections...');
      if (db) {
        await db.end();
        logger.info('✅ Database connections closed');
      }

      // Step 4: Close Redis connections
      logger.info('4️⃣ Closing Redis connections...');
      if (redis) {
        await redis.quit();
        logger.info('✅ Redis connections closed');
      }

      // Step 5: Flush logs
      logger.info('5️⃣ Flushing logs...');
      await flushLogs();

      // Clear the force shutdown timer
      clearTimeout(forceShutdownTimer);

      logger.info('✅ Graceful shutdown completed successfully');
      process.exit(0);

    } catch (error) {
      logger.error('❌ Error during graceful shutdown:', error);
      clearTimeout(forceShutdownTimer);
      process.exit(1);
    }
  };

  // Handle different shutdown signals
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  
  // Handle uncaught exceptions and unhandled rejections
  process.on('uncaughtException', (error: Error) => {
    logger.error('💥 Uncaught Exception:', error);
    shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason: unknown, promise: Promise<any>) => {
    logger.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
    shutdown('unhandledRejection');
  });

  // Handle worker thread termination (for cluster mode)
  process.on('disconnect', () => {
    logger.info('🔌 Worker disconnected from master');
    shutdown('disconnect');
  });
};

// Wait for existing HTTP connections to close
const waitForConnectionsToClose = (server: Server): Promise<void> => {
  return new Promise((resolve, reject) => {
    let connectionsClosed = false;
    const timeout = setTimeout(() => {
      if (!connectionsClosed) {
        reject(new Error('Timeout waiting for connections to close'));
      }
    }, 25000); // 25 seconds timeout

    // Get the number of active connections
    server.getConnections((err, count) => {
      if (err) {
        clearTimeout(timeout);
        reject(err);
        return;
      }

      if (count === 0) {
        connectionsClosed = true;
        clearTimeout(timeout);
        resolve();
        return;
      }

      logger.info(`⏳ Waiting for ${count} connections to close...`);

      // Check every second if connections have closed
      const checkInterval = setInterval(() => {
        server.getConnections((err, currentCount) => {
          if (err) {
            clearInterval(checkInterval);
            clearTimeout(timeout);
            reject(err);
            return;
          }

          logger.debug(`Active connections: ${currentCount}`);

          if (currentCount === 0) {
            connectionsClosed = true;
            clearInterval(checkInterval);
            clearTimeout(timeout);
            resolve();
          }
        });
      }, 1000);
    });
  });
};

// Flush Winston logs
const flushLogs = (): Promise<void> => {
  return new Promise((resolve) => {
    // Winston doesn't have a built-in flush method for all transports
    // but we can wait a short time for logs to be written
    setTimeout(() => {
      resolve();
    }, 1000);
  });
};

// Health check for readiness probes (Kubernetes/Docker)
export const isHealthy = (): boolean => {
  return !isShuttingDown;
};

// Readiness check for readiness probes
export const isReady = (db: Pool, redis: Redis): boolean => {
  if (isShuttingDown) return false;
  
  // Basic checks - these could be enhanced with actual connectivity tests
  return !!(db && redis);
};

// Utility to check if shutdown is in progress
export const isShutdownInProgress = (): boolean => {
  return isShuttingDown;
};

// Force shutdown utility (for emergency situations)
export const forceShutdown = (exitCode: number = 1): void => {
  logger.error('🚨 Force shutdown initiated');
  process.exit(exitCode);
};

// Register cleanup function for specific resources
const cleanupFunctions: Array<() => Promise<void> | void> = [];

export const registerCleanup = (cleanup: () => Promise<void> | void): void => {
  cleanupFunctions.push(cleanup);
};

// Execute all registered cleanup functions
export const executeCleanup = async (): Promise<void> => {
  logger.info(`🧹 Executing ${cleanupFunctions.length} cleanup functions...`);
  
  const cleanupPromises = cleanupFunctions.map(async (cleanup, index) => {
    try {
      await cleanup();
      logger.debug(`✅ Cleanup function ${index + 1} completed`);
    } catch (error) {
      logger.error(`❌ Cleanup function ${index + 1} failed:`, error);
    }
  });

  await Promise.allSettled(cleanupPromises);
  logger.info('🧹 Cleanup functions completed');
};

export default gracefulShutdown;