-- ============================================================================
-- Seva Sanvad - Canonical Seed (schema-aligned, additive, idempotent)
-- ----------------------------------------------------------------------------
-- Safe to run repeatedly. Builds a working end-to-end demo on top of the
-- districts/permissions/questions already created by schema.sql + migrations:
--   talukas -> villages -> ASSK centers -> linked VLE logins
--   -> Tahsildar/SDO/Dy Collector chain -> sample feedback (high & low ratings)
-- References districts by CODE so it survives mixed UUIDs, and uses ON CONFLICT
-- so existing rows are preserved. Replaces the older incompatible seed files.
-- All seeded logins use password: admin123
-- ============================================================================

BEGIN;

-- Default escalation SLA = 7 days (168h) per level (configurable later).
UPDATE sla_policies SET response_hours = 168 WHERE is_active = true;

-- ----------------------------------------------------------------------------
-- Talukas needed by the demo (no-ops if already present from a prior seed)
-- ----------------------------------------------------------------------------
INSERT INTO talukas (district_id, name, name_mr, code, headquarters, is_active)
SELECT d.id, x.name, x.name_mr, x.code, x.name, true
FROM districts d
JOIN (VALUES
  ('AB', 'Aurangabad City', 'औरंगाबाद शहर', 'AB01'),
  ('NG', 'Nagpur City',     'नागपूर शहर',   'NG01')
) AS x(dcode, name, name_mr, code) ON d.code = x.dcode
ON CONFLICT (district_id, code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Tahsildar + VLE logins for the demo talukas (no-ops if already present)
-- ----------------------------------------------------------------------------
INSERT INTO users (
  name, email, mobile, password_hash, role, status, is_active,
  is_email_verified, is_mobile_verified, district_id, taluka_id,
  department, designation, language
)
SELECT u.name, u.email, u.mobile,
       '$2a$10$9RhmBWWy37IASEwAg9G8KOA2OjPiVFtlxAj2V.rIk7iFN6JJm3KUy',
       u.role, 'active', true, true, true, d.id, t.id,
       'Revenue Department', u.designation, 'en'
FROM (VALUES
  ('Aurangabad Tahsildar', 'tahsildar.aurangabad@maharashtra.gov.in', '+919820000001', 'TAHSILDAR', 'Tahsildar',                'AB', 'AB01'),
  ('Aurangabad City VLE',  'vle.aurangabad.city@maharashtra.gov.in',  '+919820000002', 'VLE',       'Village Level Entrepreneur', 'AB', 'AB01'),
  ('Nagpur Tahsildar',     'tahsildar.nagpur@maharashtra.gov.in',     '+919820000003', 'TAHSILDAR', 'Tahsildar',                'NG', 'NG01'),
  ('Nagpur Sitabuldi VLE', 'vle.nagpur.sitabuldi@maharashtra.gov.in', '+919820000004', 'VLE',       'Village Level Entrepreneur', 'NG', 'NG01')
) AS u(name, email, mobile, role, designation, dcode, tcode)
JOIN districts d ON d.code = u.dcode
JOIN talukas  t ON t.code = u.tcode AND t.district_id = d.id
ON CONFLICT (email) DO NOTHING;

-- ----------------------------------------------------------------------------
-- SDO + Dy Collector logins for the escalation chain (no-ops if present)
-- ----------------------------------------------------------------------------
INSERT INTO users (
  name, email, mobile, password_hash, role, status, is_active,
  is_email_verified, is_mobile_verified, district_id, department, designation, language
)
SELECT x.name, x.email, x.mobile,
       '$2a$10$9RhmBWWy37IASEwAg9G8KOA2OjPiVFtlxAj2V.rIk7iFN6JJm3KUy',
       x.role, 'active', true, true, true, d.id, 'Revenue Department', x.designation, 'en'
FROM (VALUES
  ('Aurangabad SDO',          'sdo.aurangabad@maharashtra.gov.in',         '+919820000011', 'SDO',          'Sub Divisional Officer', 'AB'),
  ('Aurangabad Dy Collector', 'dycollector.aurangabad@maharashtra.gov.in', '+919820000012', 'DY_COLLECTOR', 'Deputy Collector',       'AB'),
  ('Nagpur SDO',              'sdo.nagpur@maharashtra.gov.in',             '+919820000013', 'SDO',          'Sub Divisional Officer', 'NG')
) AS x(name, email, mobile, role, designation, dcode)
JOIN districts d ON d.code = x.dcode
ON CONFLICT (email) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Villages under the demo talukas
-- ----------------------------------------------------------------------------
INSERT INTO villages (taluka_id, name, name_mr, code, type, latitude, longitude, is_active)
SELECT t.id, v.name, v.name_mr, v.code, 'city', v.lat, v.lng, true
FROM talukas t
JOIN (VALUES
  ('AB01', 'Aurangabad City Central', 'औरंगाबाद शहर मध्य', 'ABV01', 19.8762::decimal, 75.3433::decimal),
  ('NG01', 'Sitabuldi',               'सीताबर्डी',          'NGV01', 21.1458::decimal, 79.0882::decimal)
) AS v(tcode, name, name_mr, code, lat, lng) ON t.code = v.tcode
ON CONFLICT (taluka_id, code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- ASSK Centers (each with a unique kiosk_id used by the QR feedback flow)
-- ----------------------------------------------------------------------------
INSERT INTO assk_centers (
  kiosk_id, village_id, name, name_mr, address, vle_name, vle_mobile, vle_email,
  latitude, longitude, status, is_active
)
SELECT c.kiosk_id, vil.id, c.name, c.name_mr, c.address, c.vle_name, c.vle_mobile, c.vle_email,
       c.lat, c.lng, 'active', true
FROM (VALUES
  ('ASSK-AB-001', 'ABV01', 'Aurangabad City ASSK Kendra', 'औरंगाबाद शहर आपले सरकार सेवा केंद्र',
   'Near Collector Office, Aurangabad', 'Suresh Patil', '+919800000001',
   'vle.aurangabad.city@maharashtra.gov.in', 19.8762::decimal, 75.3433::decimal),
  ('ASSK-NG-001', 'NGV01', 'Sitabuldi ASSK Kendra', 'सीताबर्डी आपले सरकार सेवा केंद्र',
   'Sitabuldi Main Road, Nagpur', 'Anjali Deshmukh', '+919800000002',
   'vle.nagpur.sitabuldi@maharashtra.gov.in', 21.1458::decimal, 79.0882::decimal)
) AS c(kiosk_id, vcode, name, name_mr, address, vle_name, vle_mobile, vle_email, lat, lng)
JOIN villages vil ON vil.code = c.vcode
ON CONFLICT (kiosk_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Link VLE logins to their centers
-- ----------------------------------------------------------------------------
UPDATE users u SET assk_center_id = ac.id
FROM assk_centers ac
WHERE ac.kiosk_id = 'ASSK-AB-001'
  AND u.email = 'vle.aurangabad.city@maharashtra.gov.in';

UPDATE users u SET assk_center_id = ac.id
FROM assk_centers ac
WHERE ac.kiosk_id = 'ASSK-NG-001'
  AND u.email = 'vle.nagpur.sitabuldi@maharashtra.gov.in';

-- ----------------------------------------------------------------------------
-- Sample feedback for ASSK-AB-001 (mix of high 3-5 and low 1-2 ratings),
-- assigned to the Aurangabad Tahsildar. feedback_id + priority auto-generated.
-- Guarded so it inserts only once per center.
-- ----------------------------------------------------------------------------
INSERT INTO feedback (
  citizen_name, citizen_mobile, citizen_email, assk_center_id, has_availed_service,
  service_name, information_provided_properly, rate_chart_displayed, excess_fee_charged,
  receipt_provided, service_satisfaction, rating, comments, status,
  assigned_to, assigned_at, submission_method, submitted_at, acknowledged_at, resolved_at
)
SELECT
  s.citizen_name, s.citizen_mobile, s.citizen_email, ac.id, true,
  s.service_name, s.info, s.rate_chart, s.excess_fee, s.receipt, s.satisfied,
  s.rating, s.comments, s.status,
  tah.id,
  NOW() - (s.age_days || ' days')::interval,
  'qr_code',
  NOW() - (s.age_days || ' days')::interval,
  CASE WHEN s.status <> 'submitted' THEN NOW() - (s.age_days || ' days')::interval + INTERVAL '2 hours' END,
  CASE WHEN s.status = 'resolved'   THEN NOW() - (s.age_days || ' days')::interval + INTERVAL '1 day'  END
FROM assk_centers ac
JOIN users tah ON tah.email = 'tahsildar.aurangabad@maharashtra.gov.in'
CROSS JOIN (VALUES
  ('Ramesh Kale',   '9810000001', 'ramesh.kale@example.com',  'Income Certificate',   true,  true,  false, true,  true,  5, 'Excellent and quick service.',          'resolved',     2),
  ('Sangita More',  '9810000002', 'sangita.more@example.com', 'Caste Certificate',    true,  true,  false, true,  true,  4, 'Good service, slight delay.',           'acknowledged', 4),
  ('Vikas Pawar',   '9810000003', NULL,                       'Domicile Certificate', true,  false, false, true,  true,  3, 'Average experience.',                   'submitted',    1),
  ('Asha Jadhav',   '9810000004', 'asha.jadhav@example.com',  'Income Certificate',   true,  false, true,  false, false, 2, 'Charged extra and no receipt given.',   'submitted',    3),
  ('Manoj Shinde',  '9810000005', NULL,                       'Birth Certificate',    false, false, true,  false, false, 1, 'Operator was rude and unhelpful.',      'acknowledged', 6),
  ('Pooja Gaikwad', '9810000006', 'pooja.g@example.com',      'Ration Card',          true,  false, true,  false, false, 2, 'Information was not provided properly.', 'submitted',    5)
) AS s(citizen_name, citizen_mobile, citizen_email, service_name, info, rate_chart, excess_fee, receipt, satisfied, rating, comments, status, age_days)
WHERE ac.kiosk_id = 'ASSK-AB-001'
  AND NOT EXISTS (
    SELECT 1 FROM feedback f
    JOIN assk_centers a2 ON f.assk_center_id = a2.id
    WHERE a2.kiosk_id = 'ASSK-AB-001'
  );

COMMIT;

-- Summary
SELECT 'districts' AS entity, COUNT(*) AS count FROM districts
UNION ALL SELECT 'talukas', COUNT(*) FROM talukas
UNION ALL SELECT 'villages', COUNT(*) FROM villages
UNION ALL SELECT 'assk_centers', COUNT(*) FROM assk_centers
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'feedback', COUNT(*) FROM feedback;
