-- ============================================================================
-- Migration 002: VLE entity (one VLE may operate many ASSK centers)
-- ----------------------------------------------------------------------------
-- Introduces a normalized `vles` table as the source of truth. The existing
-- denormalized assk_centers.vle_* columns are kept (synced by the app) so all
-- current read queries continue to work. Idempotent — safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS vles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    name_mr VARCHAR(100),
    mobile VARCHAR(15) NOT NULL UNIQUE,
    email VARCHAR(100),
    address TEXT,
    aadhar_number VARCHAR(12),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,  -- linked login (optional)
    is_active BOOLEAN DEFAULT true,
    appointed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    terminated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_vles_mobile ON vles(mobile);
CREATE INDEX IF NOT EXISTS idx_vles_active ON vles(is_active) WHERE is_active = true;

-- Link column on centers (a center belongs to one VLE; a VLE may have many centers)
ALTER TABLE assk_centers ADD COLUMN IF NOT EXISTS vle_id UUID REFERENCES vles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_assk_centers_vle_id ON assk_centers(vle_id);

-- updated_at trigger for vles (reuses the shared function from schema.sql)
DROP TRIGGER IF EXISTS update_vles_updated_at ON vles;
CREATE TRIGGER update_vles_updated_at BEFORE UPDATE ON vles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Backfill: create one VLE per distinct center operator (dedupe by mobile)
INSERT INTO vles (name, name_mr, mobile, email, address)
SELECT DISTINCT ON (vle_mobile)
       vle_name, vle_name_mr, vle_mobile, vle_email, vle_address
FROM assk_centers
WHERE vle_mobile IS NOT NULL AND trim(vle_mobile) <> '' AND vle_name IS NOT NULL
ORDER BY vle_mobile, created_at
ON CONFLICT (mobile) DO NOTHING;

-- Link existing centers to their VLE by mobile
UPDATE assk_centers ac
SET vle_id = v.id
FROM vles v
WHERE ac.vle_mobile = v.mobile AND ac.vle_id IS NULL;

-- Link VLE records to existing VLE user logins (centers share the login's email)
UPDATE vles v
SET user_id = u.id
FROM users u
WHERE u.role = 'VLE'
  AND v.user_id IS NULL
  AND (lower(u.email) = lower(v.email) OR u.mobile = v.mobile);
