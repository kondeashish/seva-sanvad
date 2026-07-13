import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

/** Locate the migrations dir from source regardless of cwd/dist. */
function migrationsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'src/database/migrations'),
    path.resolve(__dirname, '../database/migrations'),
    path.resolve(__dirname, '../../src/database/migrations'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error(`Could not locate migrations dir (tried: ${candidates.join(', ')})`);
}

async function migrate(): Promise<void> {
  const dir = migrationsDir();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'seva_sanvad',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  });

  try {
    for (const file of files) {
      const sql = fs.readFileSync(path.join(dir, file), 'utf8');
      await pool.query(sql);
      console.log(`✅ Migration applied: ${file}`);
    }
    console.log(`✅ ${files.length} migration(s) applied successfully`);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
