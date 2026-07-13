import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

/** Resolve a .sql file from the source database dir regardless of cwd/dist. */
function readSql(file: string): string {
  const candidates = [
    path.resolve(process.cwd(), 'src/database', file),
    path.resolve(__dirname, '../database', file),
    path.resolve(__dirname, '../../src/database', file),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return fs.readFileSync(c, 'utf8');
  }
  throw new Error(`SQL file not found: ${file} (tried: ${candidates.join(', ')})`);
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

async function seed(): Promise<void> {
  const pool = makePool();
  try {
    const result = await pool.query(readSql('seed.sql'));
    console.log('✅ Seed applied successfully');
    if (result && Array.isArray((result as any).rows) && (result as any).rows.length) {
      console.table((result as any).rows);
    }
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
