-- ============================================================================
-- Migration 007: citizen_profiles (non-authenticating recognition of citizens)
-- ----------------------------------------------------------------------------
-- Citizens no longer have a login/account. Instead, every feedback submission
-- upserts a lightweight citizen_profiles row (keyed by unique mobile) so the
-- system can recognize a returning citizen and let them view their history via
-- a mobile+OTP flow (no password). The inline feedback.citizen_* columns stay
-- as the audit-accurate snapshot at time of submission; feedback.citizen_id is
-- the linkage used for "same citizen" queries.
--
-- Also removes the CITIZEN role from users entirely (delete rows + drop from the
-- role CHECK constraint). Idempotent — safe to re-run (migrate.ts has no tracking
-- table and re-executes every .sql file on every invocation).
-- ============================================================================

CREATE TABLE IF NOT EXISTS citizen_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mobile VARCHAR(15) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    mobile_otp_token VARCHAR(6),
    mobile_otp_expires TIMESTAMP WITH TIME ZONE,
    otp_attempt_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_citizen_profiles_mobile ON citizen_profiles(mobile);

-- updated_at trigger (reuses the shared function from schema.sql)
DROP TRIGGER IF EXISTS update_citizen_profiles_updated_at ON citizen_profiles;
CREATE TRIGGER update_citizen_profiles_updated_at BEFORE UPDATE ON citizen_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Link column on feedback (nullable; inline citizen_* snapshot columns are kept)
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS citizen_id UUID REFERENCES citizen_profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_feedback_citizen_id ON feedback(citizen_id);

-- Backfill: one citizen_profile per distinct existing feedback mobile
-- (latest submission's name/email wins).
INSERT INTO citizen_profiles (mobile, name, email)
SELECT DISTINCT ON (citizen_mobile) citizen_mobile, citizen_name, citizen_email
FROM feedback
WHERE citizen_mobile IS NOT NULL AND trim(citizen_mobile) <> ''
ORDER BY citizen_mobile, submitted_at DESC
ON CONFLICT (mobile) DO NOTHING;

-- Link existing feedback rows to their citizen_profile by mobile
UPDATE feedback f
SET citizen_id = cp.id
FROM citizen_profiles cp
WHERE f.citizen_mobile = cp.mobile AND f.citizen_id IS NULL;

-- ----------------------------------------------------------------------------
-- Remove CITIZEN role from users
-- ----------------------------------------------------------------------------
-- Drop whichever CHECK constraint on users still references CITIZEN (found by
-- its definition, so we don't depend on the auto-generated constraint name).
DO $$
DECLARE
    cons_name text;
BEGIN
    SELECT conname INTO cons_name
    FROM pg_constraint
    WHERE conrelid = 'users'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%CITIZEN%';
    IF cons_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', cons_name);
    END IF;
END $$;

-- Delete existing CITIZEN user accounts (test/seed data only; no backfill).
DELETE FROM users WHERE role = 'CITIZEN';

-- Re-add the role CHECK without CITIZEN (guarded so a re-run doesn't duplicate).
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'users'::regclass AND conname = 'users_role_check'
    ) THEN
        ALTER TABLE users ADD CONSTRAINT users_role_check
            CHECK (role IN ('ADMIN', 'COLLECTOR', 'DY_COLLECTOR', 'SDO', 'TAHSILDAR', 'VLE'));
    END IF;
END $$;
