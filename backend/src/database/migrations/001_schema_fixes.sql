-- Migration 001: Schema alignment fixes
-- Run: psql -d seva_sanvad -f src/database/migrations/001_schema_fixes.sql

-- Add is_active to users (backend code expects this column)
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
UPDATE users SET is_active = true WHERE status = 'active';
UPDATE users SET is_active = false WHERE status IN ('inactive', 'suspended');

-- User group membership table
CREATE TABLE IF NOT EXISTS user_group_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES user_groups(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    UNIQUE(user_id, group_id)
);

-- Dynamic questionnaire questions (admin can add more)
CREATE TABLE IF NOT EXISTS questionnaire_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    question_order INTEGER NOT NULL DEFAULT 0,
    question_en TEXT NOT NULL,
    question_mr TEXT NOT NULL,
    question_type VARCHAR(30) NOT NULL CHECK (question_type IN ('yes_no', 'text', 'rating', 'select')),
    options JSONB DEFAULT '[]',
    is_required BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS feedback_question_responses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feedback_id UUID NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questionnaire_questions(id) ON DELETE CASCADE,
    response_value TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(feedback_id, question_id)
);

-- Service catalog master
CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name_en VARCHAR(200) NOT NULL,
    name_mr VARCHAR(200),
    code VARCHAR(50) UNIQUE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- SDO verification of resolved cases
CREATE TABLE IF NOT EXISTS feedback_verifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feedback_id UUID NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    verified_by UUID NOT NULL REFERENCES users(id),
    verification_status VARCHAR(20) CHECK (verification_status IN ('approved', 'rejected', 'needs_review')) DEFAULT 'needs_review',
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- SLA configuration
CREATE TABLE IF NOT EXISTS sla_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role VARCHAR(20) NOT NULL,
    rating_min INTEGER,
    rating_max INTEGER,
    response_hours INTEGER NOT NULL DEFAULT 48,
    is_active BOOLEAN DEFAULT true
);

-- Missing permissions
INSERT INTO permissions (name, description, module, action, resource)
VALUES
    ('feedback.manage', 'Full feedback management', 'feedback', 'manage', 'feedback'),
    ('assk.manage', 'Full ASSK management', 'assk', 'manage', 'assk_center'),
    ('districts.manage', 'Manage districts', 'districts', 'manage', 'district'),
    ('talukas.manage', 'Manage talukas', 'talukas', 'manage', 'taluka'),
    ('villages.manage', 'Manage villages', 'villages', 'manage', 'village'),
    ('questions.manage', 'Manage questionnaire questions', 'questions', 'manage', 'question')
ON CONFLICT (name) DO NOTHING;

-- Seed group permissions
INSERT INTO group_permissions (group_id, permission_id)
SELECT g.id, p.id
FROM user_groups g
CROSS JOIN permissions p
WHERE g.name = 'Citizens' AND p.name IN ('feedback.create', 'feedback.read')
ON CONFLICT DO NOTHING;

INSERT INTO group_permissions (group_id, permission_id)
SELECT g.id, p.id
FROM user_groups g
CROSS JOIN permissions p
WHERE g.name = 'VLE Staff' AND p.name IN ('feedback.read', 'feedback.update', 'assk.read')
ON CONFLICT DO NOTHING;

INSERT INTO group_permissions (group_id, permission_id)
SELECT g.id, p.id
FROM user_groups g
CROSS JOIN permissions p
WHERE g.name = 'Tahsildar Staff' AND p.name IN ('feedback.read', 'feedback.update', 'feedback.assign', 'reports.view')
ON CONFLICT DO NOTHING;

INSERT INTO group_permissions (group_id, permission_id)
SELECT g.id, p.id
FROM user_groups g
CROSS JOIN permissions p
WHERE g.name = 'SDO Staff' AND p.name IN ('feedback.read', 'feedback.update', 'feedback.assign', 'reports.view', 'reports.generate', 'analytics.view')
ON CONFLICT DO NOTHING;

INSERT INTO group_permissions (group_id, permission_id)
SELECT g.id, p.id
FROM user_groups g
CROSS JOIN permissions p
WHERE g.name = 'Collector Staff' AND p.name IN ('feedback.read', 'feedback.update', 'reports.view', 'reports.generate', 'analytics.view')
ON CONFLICT DO NOTHING;

INSERT INTO group_permissions (group_id, permission_id)
SELECT g.id, p.id
FROM user_groups g
CROSS JOIN permissions p
WHERE g.name = 'System Administrators' AND p.name IN (
    'users.create', 'users.read', 'users.update', 'users.delete', 'users.manage',
    'feedback.create', 'feedback.read', 'feedback.update', 'feedback.assign', 'feedback.manage',
    'assk.create', 'assk.read', 'assk.update', 'assk.delete', 'assk.manage',
    'reports.generate', 'reports.view', 'analytics.view',
    'system.manage', 'audit.view',
    'files.upload', 'files.view', 'files.delete', 'files.manage',
    'districts.manage', 'talukas.manage', 'villages.manage', 'questions.manage'
)
ON CONFLICT DO NOTHING;

-- Default questionnaire questions from requirements
INSERT INTO questionnaire_questions (question_order, question_en, question_mr, question_type, is_required)
SELECT * FROM (VALUES
    (1, 'Whether Citizen has availed Service from ASSK Center (Yes/No)', 'नागरिकाने ASSK केंद्राच्या माध्यमातून सेवा प्राप्त केली आहे का? (होय/नाही)', 'yes_no', true),
    (2, 'If Service availed then enter Service name or Application ID', 'जर सेवा घेतली असेल, तर घेतलेल्या सेवेचे नाव किंवा अर्ज क्रमांक नमूद करा', 'text', false),
    (3, 'Was the information provided to you properly by the centre operator? (Yes / No)', 'केंद्र चालकाकडून व्यवस्थितरित्या माहिती आपल्यास देण्यात आली का? (होय / नाही)', 'yes_no', true),
    (4, 'Has the rate chart for all services been displayed in a visible area? (Yes / No)', 'सर्व सेवांचे दरपत्रक दर्शनिय भागात प्रदर्शित केले आहे का? (होय / नाही)', 'yes_no', true),
    (5, 'Were you charged more than the prescribed service fee? (Yes / No)', 'आपणाकडून विहित शुल्कापेक्षा अधिक शुल्क आकारले आहे का? (होय / नाही)', 'yes_no', true),
    (6, 'Were you provided with a receipt for the fee charged? (Yes / No)', 'आकारलेल्या शुल्काची पावती (Receipt) आपणास दिली आहे का? (होय / नाही)', 'yes_no', true),
    (7, 'Are you satisfied with the service provided by the service centre? (Yes / No)', 'सेवा केंद्राने दिलेल्या सेवेबद्दल आपण समाधानी आहात का? (होय / नाही)', 'yes_no', true),
    (8, 'Please rate this Aaple Sarkar Seva Kendra out of 5', 'सदर आपले सरकार सेवा केंद्रास ५ पैकी किती गुण याबाबत अभिप्राय नोंदवा', 'rating', true),
    (9, 'Feedback / Remarks (max 500 characters)', 'अभिप्राय / टिपणी', 'text', false)
) AS q(question_order, question_en, question_mr, question_type, is_required)
WHERE NOT EXISTS (SELECT 1 FROM questionnaire_questions LIMIT 1);

-- Default services
INSERT INTO services (name_en, name_mr, code)
SELECT * FROM (VALUES
    ('Income Certificate', 'उत्पन्न प्रमाणपत्र', 'INCOME_CERT'),
    ('Caste Certificate', 'जात प्रमाणपत्र', 'CASTE_CERT'),
    ('Domicile Certificate', 'रहिवासी प्रमाणपत्र', 'DOMICILE_CERT'),
    ('Birth Certificate', 'जन्म प्रमाणपत्र', 'BIRTH_CERT'),
    ('Ration Card', 'रेशन कार्ड', 'RATION_CARD')
) AS s(name_en, name_mr, code)
WHERE NOT EXISTS (SELECT 1 FROM services LIMIT 1);

-- SLA policies
INSERT INTO sla_policies (role, rating_min, rating_max, response_hours)
SELECT * FROM (VALUES
    ('TAHSILDAR', 1, 2, 48),
    ('TAHSILDAR', 3, 5, 168),
    ('SDO', 1, 2, 72)
) AS s(role, rating_min, rating_max, response_hours)
WHERE NOT EXISTS (SELECT 1 FROM sla_policies LIMIT 1);
