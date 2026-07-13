import { Pool, PoolClient, PoolConfig } from 'pg';
import { config } from './config';
import { logger } from '../utils/logger';

let pool: Pool | null = null;

export const createPoolConfig = (): PoolConfig => {
  const poolConfig: PoolConfig = {
    host: config.database.host,
    port: config.database.port,
    database: config.database.database,
    user: config.database.username,
    password: config.database.password,
    min: config.database.pool.min,
    max: config.database.pool.max,
    idleTimeoutMillis: config.database.pool.idle,
    connectionTimeoutMillis: config.database.pool.acquire,
    statement_timeout: 120000, // 2 minutes
    query_timeout: 60000, // 1 minute
    keepAlive: true,
    keepAliveInitialDelayMillis: 0,
    application_name: 'seva-sanvad-api'
  };

  // SSL configuration
  if (config.database.ssl) {
    poolConfig.ssl = {
      rejectUnauthorized: config.environment === 'production'
    };
  }

  return poolConfig;
};

export const connectDatabase = async (): Promise<Pool> => {
  if (pool) {
    return pool;
  }

  try {
    const poolConfig = createPoolConfig();
    pool = new Pool(poolConfig);

    // Configure pool event handlers
    pool.on('connect', (client: PoolClient) => {
      logger.debug('New database client connected');
      
      // Set timezone for this connection
      client.query("SET timezone = 'Asia/Kolkata'")
        .catch(err => logger.warn('Failed to set timezone:', err));
      
      // Set session configuration
      client.query("SET statement_timeout = '120s'")
        .catch(err => logger.warn('Failed to set statement timeout:', err));
    });

    pool.on('acquire', () => {
      logger.debug('Database client acquired from pool');
    });

    pool.on('release', () => {
      logger.debug('Database client released back to pool');
    });

    pool.on('remove', () => {
      logger.debug('Database client removed from pool');
    });

    pool.on('error', (err: Error, client: PoolClient) => {
      logger.error('Unexpected error on idle database client:', err);
      // Don't exit the process, let the pool handle it
    });

    // Test the connection
    const client = await pool.connect();
    await client.query('SELECT NOW() as current_time');
    client.release();

    logger.info('Database connection pool created successfully');
    return pool;

  } catch (error) {
    logger.error('Failed to create database connection pool:', error);
    throw error;
  }
};

export const testDatabaseConnection = async (dbPool: Pool): Promise<boolean> => {
  try {
    const client = await dbPool.connect();
    
    const result = await client.query(`
      SELECT 
        NOW() as current_time,
        current_database() as database_name,
        version() as version,
        current_user as user_name,
        inet_server_addr() as server_address,
        inet_server_port() as server_port
    `);
    
    client.release();
    
    const row = result.rows[0];
    logger.info('Database connection test successful:', {
      database: row.database_name,
      user: row.user_name,
      server: `${row.server_address}:${row.server_port}`,
      version: row.version.split(' ').slice(0, 2).join(' '),
      time: row.current_time
    });
    
    return true;
  } catch (error) {
    logger.error('Database connection test failed:', error);
    return false;
  }
};

export const getDatabaseHealth = async (): Promise<{
  status: 'healthy' | 'unhealthy';
  responseTime?: number;
  error?: string;
  details?: any;
}> => {
  if (!pool) {
    return {
      status: 'unhealthy',
      error: 'Database pool not initialized'
    };
  }

  const startTime = Date.now();
  
  try {
    const client = await pool.connect();
    
    // Test basic connectivity
    await client.query('SELECT 1 as test');
    
    // Get connection pool stats
    const poolStats = {
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount
    };
    
    // Get database stats
    const dbStatsResult = await client.query(`
      SELECT 
        count(*) as active_connections,
        (SELECT setting FROM pg_settings WHERE name = 'max_connections') as max_connections,
        (SELECT pg_database_size(current_database())) as database_size_bytes
    `);
    
    const dbStats = dbStatsResult.rows[0];
    
    client.release();
    
    const responseTime = Date.now() - startTime;
    
    return {
      status: 'healthy',
      responseTime,
      details: {
        pool: poolStats,
        database: {
          activeConnections: parseInt(dbStats.active_connections),
          maxConnections: parseInt(dbStats.max_connections),
          databaseSizeBytes: parseInt(dbStats.database_size_bytes)
        }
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

// Execute a query with automatic retry logic
export const executeQuery = async (
  text: string, 
  params?: any[], 
  retries: number = 1
): Promise<any> => {
  if (!pool) {
    throw new Error('Database pool not initialized');
  }

  let lastError: Error;
  
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const client = await pool.connect();
      const result = await client.query(text, params);
      client.release();
      return result;
    } catch (error) {
      lastError = error as Error;
      logger.warn(`Database query attempt ${attempt + 1} failed:`, error);
      
      if (attempt < retries) {
        // Wait before retrying (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
      }
    }
  }
  
  throw lastError!;
};

// Execute a transaction
export const executeTransaction = async <T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> => {
  if (!pool) {
    throw new Error('Database pool not initialized');
  }

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

// Set user context for audit logging
export const setUserContext = async (
  client: PoolClient,
  context: {
    user_id?: string;
    session_id?: string;
    ip_address?: string;
    user_agent?: string;
    request_id?: string;
    api_endpoint?: string;
    http_method?: string;
  }
): Promise<void> => {
  try {
    const contextJson = JSON.stringify(context);
    await client.query('SELECT set_config($1, $2, true)', ['app.user_context', contextJson]);
  } catch (error) {
    logger.warn('Failed to set user context:', error);
  }
};

// Graceful shutdown
export const closeDatabase = async (): Promise<void> => {
  if (pool) {
    logger.info('Closing database connection pool...');
    
    try {
      await pool.end();
      pool = null;
      logger.info('Database connection pool closed successfully');
    } catch (error) {
      logger.error('Error closing database connection pool:', error);
    }
  }
};

// Get the current pool instance
export const getPool = (): Pool | null => {
  return pool;
};

// Export default pool connection function
export default connectDatabase;