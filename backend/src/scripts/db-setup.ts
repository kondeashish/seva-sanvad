import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Full database setup: applies schema.sql (DROPS & recreates all tables),
 * then every migration in src/database/migrations (sorted), then seed.sql.
 *
 * WARNING: this is destructive — schema.sql drops existing tables. Use
 * `npm run seed` for additive seeding of an existing database.
 */

function databaseDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'src/database'),
    path.resolve(__dirname, '../database'),
    path.resolve(__dirname, '../../src/database'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'schema.sql'))) return c;
  }
  throw new Error(`Could not locate src/database (tried: ${candidates.join(', ')})`);
}

function makePool(): Pool {
  return new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'seva_sanvad',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  });
}

async function run(): Promise<void> {
  const dir = databaseDir();
  const pool = makePool();
  try {
    console.log('⚙️  Applying schema.sql (drops & recreates tables)...');
    await pool.query(fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8'));

    const migDir = path.join(dir, 'migrations');
    const migrations = fs.existsSync(migDir)
      ? fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()
      : [];
    for (const m of migrations) {
      console.log(`⚙️  Applying migration ${m}...`);
      await pool.query(fs.readFileSync(path.join(migDir, m), 'utf8'));
    }

    console.log('🌱 Seeding (seed.sql)...');
    await pool.query(fs.readFileSync(path.join(dir, 'seed.sql'), 'utf8'));

    console.log('✅ Database setup complete');
  } catch (error) {
    console.error('❌ Database setup failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run();
