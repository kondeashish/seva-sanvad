import Redis, { RedisOptions } from 'ioredis';
import { config } from './config';
import { logger } from '../utils/logger';

let redis: Redis | null = null;

export const createRedisConfig = (): RedisOptions => {
  const redisConfig: RedisOptions = {
    host: config.redis.host,
    port: config.redis.port,
    db: config.redis.db,
    keyPrefix: config.redis.keyPrefix,
    password: config.redis.password,
    maxRetriesPerRequest: config.redis.maxRetriesPerRequest,
    lazyConnect: config.redis.lazyConnect,
    
    // Connection settings
    connectTimeout: 10000,
    commandTimeout: 5000,
    
    // Retry strategy
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 50, 2000);
      logger.debug(`Redis retry attempt ${times}, delay: ${delay}ms`);
      return delay;
    },
    
    // Reconnect on error
    reconnectOnError: (err: Error) => {
      const targetError = 'READONLY';
      if (err.message.includes(targetError)) {
        logger.warn('Redis reconnecting due to READONLY error:', err);
        return true;
      }
      return false;
    },
    
    // Family 4 (IPv4)
    family: 4,
    
    // Keep alive
    keepAlive: 30000,
    
    // Enable offline queue
    enableOfflineQueue: true,
    
    // Enable ready check
    enableReadyCheck: true,
    
    
    // Auto-subscribe to Redis pub/sub channels
    autoResubscribe: true,
    
    // Auto-resend unfulfilled commands
    autoResendUnfulfilledCommands: true
  };

  return redisConfig;
};

export const connectRedis = (): Redis => {
  if (redis) {
    return redis;
  }

  try {
    const redisConfig = createRedisConfig();
    redis = new Redis(redisConfig);

    // Event handlers
    redis.on('connect', () => {
      logger.info('Redis connecting...');
    });

    redis.on('ready', () => {
      logger.info('Redis connection ready');
    });

    redis.on('error', (error: Error) => {
      logger.error('Redis connection error:', error);
    });

    redis.on('close', () => {
      logger.warn('Redis connection closed');
    });

    redis.on('reconnecting', (delay: number) => {
      logger.info(`Redis reconnecting in ${delay}ms...`);
    });

    redis.on('end', () => {
      logger.warn('Redis connection ended');
    });

    redis.on('wait', () => {
      logger.debug('Redis connection waiting...');
    });

    // Command event handlers for debugging
    if (config.environment === 'development') {
      redis.on('node error', (error: Error) => {
        logger.debug('Redis node error:', error);
      });
    }

    logger.info('Redis client created successfully');
    return redis;

  } catch (error) {
    logger.error('Failed to create Redis client:', error);
    throw error;
  }
};

export const testRedisConnection = async (redisClient: Redis): Promise<boolean> => {
  try {
    // Test basic connectivity
    const pong = await redisClient.ping();
    if (pong !== 'PONG') {
      throw new Error(`Expected PONG, got ${pong}`);
    }

    // Test read/write operations
    const testKey = 'test:connection';
    const testValue = Date.now().toString();
    
    await redisClient.set(testKey, testValue, 'EX', 10); // Expire in 10 seconds
    const retrievedValue = await redisClient.get(testKey);
    
    if (retrievedValue !== testValue) {
      throw new Error(`Expected ${testValue}, got ${retrievedValue}`);
    }

    await redisClient.del(testKey);

    logger.info('Redis connection test successful');
    return true;
  } catch (error) {
    logger.error('Redis connection test failed:', error);
    return false;
  }
};

export const getRedisHealth = async (): Promise<{
  status: 'healthy' | 'unhealthy';
  responseTime?: number;
  error?: string;
  details?: any;
}> => {
  if (!redis) {
    return {
      status: 'unhealthy',
      error: 'Redis client not initialized'
    };
  }

  const startTime = Date.now();

  try {
    // Test ping
    await redis.ping();
    
    // Get Redis info
    const info = await redis.info();
    const lines = info.split('\r\n');
    const serverInfo: Record<string, string> = {};
    
    lines.forEach(line => {
      if (line && line.indexOf(':') > 0 && !line.startsWith('#')) {
        const [key, value] = line.split(':');
        serverInfo[key] = value;
      }
    });

    const responseTime = Date.now() - startTime;

    return {
      status: 'healthy',
      responseTime,
      details: {
        version: serverInfo.redis_version,
        mode: serverInfo.redis_mode,
        connectedClients: serverInfo.connected_clients,
        usedMemory: serverInfo.used_memory_human,
        uptime: `${Math.floor(parseInt(serverInfo.uptime_in_seconds) / 86400)} days`
      }
    };
  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    return {
      status: 'unhealthy',
      responseTime,
      error: error instanceof Error ? error.message : String(error)
    };
  }
};

// Cache utility functions
export class CacheManager {
  private redis: Redis;
  private defaultTTL: number = 3600; // 1 hour

  constructor(redisClient: Redis) {
    this.redis = redisClient;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.redis.get(key);
      if (value === null) {
        return null;
      }
      return JSON.parse(value) as T;
    } catch (error) {
      logger.warn(`Cache get error for key ${key}:`, error);
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds?: number): Promise<boolean> {
    try {
      const serialized = JSON.stringify(value);
      const ttl = ttlSeconds || this.defaultTTL;
      
      const result = await this.redis.setex(key, ttl, serialized);
      return result === 'OK';
    } catch (error) {
      logger.warn(`Cache set error for key ${key}:`, error);
      return false;
    }
  }

  async del(key: string | string[]): Promise<number> {
    try {
      if (Array.isArray(key)) {
        if (key.length === 0) return 0;
        return await this.redis.del(...key);
      } else {
        return await this.redis.del(key);
      }
    } catch (error) {
      logger.warn(`Cache delete error for key(s) ${key}:`, error);
      return 0;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      logger.warn(`Cache exists error for key ${key}:`, error);
      return false;
    }
  }

  async expire(key: string, ttlSeconds: number): Promise<boolean> {
    try {
      const result = await this.redis.expire(key, ttlSeconds);
      return result === 1;
    } catch (error) {
      logger.warn(`Cache expire error for key ${key}:`, error);
      return false;
    }
  }

  async flushPattern(pattern: string): Promise<number> {
    try {
      const keys = await this.redis.keys(pattern);
      if (keys.length === 0) return 0;
      return await this.redis.del(...keys);
    } catch (error) {
      logger.warn(`Cache flush pattern error for ${pattern}:`, error);
      return 0;
    }
  }

  // Increment a counter with TTL
  async incr(key: string, ttlSeconds?: number): Promise<number> {
    try {
      const result = await this.redis.incr(key);
      if (ttlSeconds && result === 1) {
        // Set TTL only when key is first created
        await this.redis.expire(key, ttlSeconds);
      }
      return result;
    } catch (error) {
      logger.warn(`Cache incr error for key ${key}:`, error);
      return 0;
    }
  }

  // Get remaining TTL
  async ttl(key: string): Promise<number> {
    try {
      return await this.redis.ttl(key);
    } catch (error) {
      logger.warn(`Cache TTL error for key ${key}:`, error);
      return -1;
    }
  }
}

// Session management for user sessions
export class SessionManager {
  private redis: Redis;
  private prefix: string = 'session:';

  constructor(redisClient: Redis) {
    this.redis = redisClient;
  }

  async createSession(sessionId: string, data: any, ttlSeconds: number = 86400): Promise<boolean> {
    try {
      const key = this.prefix + sessionId;
      const result = await this.redis.setex(key, ttlSeconds, JSON.stringify(data));
      return result === 'OK';
    } catch (error) {
      logger.warn(`Session create error for ${sessionId}:`, error);
      return false;
    }
  }

  async getSession<T>(sessionId: string): Promise<T | null> {
    try {
      const key = this.prefix + sessionId;
      const value = await this.redis.get(key);
      if (value === null) {
        return null;
      }
      return JSON.parse(value) as T;
    } catch (error) {
      logger.warn(`Session get error for ${sessionId}:`, error);
      return null;
    }
  }

  async updateSession(sessionId: string, data: any, ttlSeconds?: number): Promise<boolean> {
    try {
      const key = this.prefix + sessionId;
      const serialized = JSON.stringify(data);
      
      if (ttlSeconds) {
        const result = await this.redis.setex(key, ttlSeconds, serialized);
        return result === 'OK';
      } else {
        // Keep existing TTL
        const currentTtl = await this.redis.ttl(key);
        if (currentTtl > 0) {
          const result = await this.redis.setex(key, currentTtl, serialized);
          return result === 'OK';
        } else {
          const result = await this.redis.set(key, serialized);
          return result === 'OK';
        }
      }
    } catch (error) {
      logger.warn(`Session update error for ${sessionId}:`, error);
      return false;
    }
  }

  async deleteSession(sessionId: string): Promise<boolean> {
    try {
      const key = this.prefix + sessionId;
      const result = await this.redis.del(key);
      return result === 1;
    } catch (error) {
      logger.warn(`Session delete error for ${sessionId}:`, error);
      return false;
    }
  }

  async refreshSession(sessionId: string, ttlSeconds: number): Promise<boolean> {
    try {
      const key = this.prefix + sessionId;
      const result = await this.redis.expire(key, ttlSeconds);
      return result === 1;
    } catch (error) {
      logger.warn(`Session refresh error for ${sessionId}:`, error);
      return false;
    }
  }
}

// Graceful shutdown
export const closeRedis = async (): Promise<void> => {
  if (redis) {
    logger.info('Closing Redis connection...');
    
    try {
      await redis.quit();
      redis = null;
      logger.info('Redis connection closed successfully');
    } catch (error) {
      logger.error('Error closing Redis connection:', error);
    }
  }
};

// Get the current Redis instance
export const getRedis = (): Redis | null => {
  return redis;
};

// Export default Redis connection function
export default connectRedis;