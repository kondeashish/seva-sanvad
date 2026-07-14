import { Pool } from 'pg';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Creates a single real ADMIN user with a properly hashed password.
 *
 * seed.sql is the only other way an ADMIN account gets created, and it
 * hardcodes a known demo password — fine for local/staging demo data, not
 * acceptable for production. Run this once during initial production setup
 * instead of `npm run db:seed` (see DEPLOYMENT.md).
 *
 * Usage:
 *   node dist/scripts/create-admin.js --email admin@example.gov.in --mobile +919800000000 [--name "Admin"] [--password "..."]
 *
 * If --password is omitted, a strong random one is generated and printed
 * ONCE — it is never logged or stored anywhere else in plaintext.
 */

function parseArgs(): Record<string, string> {
  const args: Record<string, string> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`Missing value for --${key}`);
      }
      args[key] = value;
      i++;
    }
  }
  return args;
}

function generatePassword(): string {
  // 24 random bytes, base64url-encoded — well above PASSWORD_MIN_LENGTH.
  return crypto.randomBytes(24).toString('base64url');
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
  const args = parseArgs();

  const email = args.email;
  const mobile = args.mobile;
  const name = args.name || 'Administrator';
  const generatedPassword = args.password ? null : generatePassword();
  const password = args.password || generatedPassword!;

  if (!email || !mobile) {
    console.error('Usage: create-admin --email <email> --mobile <mobile> [--name "<name>"] [--password "<password>"]');
    process.exitCode = 1;
    return;
  }

  // Matches config.ts's own default (kept self-contained like seed.ts/migrate.ts,
  // which deliberately avoid importing config.ts to not couple to its stricter
  // required-var validation for a plain DB script).
  const bcryptRounds = parseInt(process.env.BCRYPT_ROUNDS || '14', 10);
  const passwordHash = await bcrypt.hash(password, bcryptRounds);

  const pool = makePool();
  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, mobile, password_hash, role, status, is_active, is_email_verified, is_mobile_verified, language)
       VALUES ($1, $2, $3, $4, 'ADMIN', 'active', true, true, true, 'en')
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [name, email, mobile, passwordHash]
    );

    if (result.rowCount === 0) {
      console.warn(`⚠️  A user with email ${email} already exists — no changes made.`);
      return;
    }

    console.log(`✅ ADMIN user created: ${email}`);
    if (generatedPassword) {
      console.log(`   Generated password (shown once, not stored anywhere): ${generatedPassword}`);
    }
  } catch (error) {
    console.error('❌ create-admin failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run();
