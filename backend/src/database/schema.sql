-- Seva Sanvad Database Schema
-- Created: June 23, 2026
-- Description: Complete database schema for Maharashtra Government Citizen Feedback Platform

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Drop existing tables if they exist (for development)
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS file_versions CASCADE;
DROP TABLE IF EXISTS file_shares CASCADE;
DROP TABLE IF EXISTS files CASCADE;
DROP TABLE IF EXISTS notification_preferences CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS escalation_history CASCADE;
DROP TABLE IF EXISTS feedback_actions CASCADE;
DROP TABLE IF EXISTS feedback_attachments CASCADE;
DROP TABLE IF EXISTS feedback CASCADE;
DROP TABLE IF EXISTS user_permissions CASCADE;
DROP TABLE IF EXISTS user_groups CASCADE;
DROP TABLE IF EXISTS group_permissions CASCADE;
DROP TABLE IF EXISTS permissions CASCADE;
DROP TABLE IF EXISTS user_sessions CASCADE;
DROP TABLE IF EXISTS password_resets CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS assk_centers CASCADE;
DROP TABLE IF EXISTS villages CASCADE;
DROP TABLE IF EXISTS talukas CASCADE;
DROP TABLE IF EXISTS districts CASCADE;

-- ================================================================
-- ADMINISTRATIVE HIERARCHY TABLES
-- ================================================================

-- Districts table
CREATE TABLE districts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    name_mr VARCHAR(100) NOT NULL,
    code VARCHAR(10) UNIQUE NOT NULL,
    state VARCHAR(50) DEFAULT 'Maharashtra',
    population INTEGER,
    area_sq_km DECIMAL(10,2),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

-- Talukas table  
CREATE TABLE talukas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    district_id UUID NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    name_mr VARCHAR(100) NOT NULL,
    code VARCHAR(10) NOT NULL,
    headquarters VARCHAR(100),
    population INTEGER,
    area_sq_km DECIMAL(10,2),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID,
    updated_by UUID,
    
    UNIQUE(district_id, code)
);

-- Villages/Cities table
CREATE TABLE villages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    taluka_id UUID NOT NULL REFERENCES talukas(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    name_mr VARCHAR(100) NOT NULL,
    code VARCHAR(10) NOT NULL,
    type VARCHAR(20) CHECK (type IN ('village', 'city', 'town')) DEFAULT 'village',
    population INTEGER,
    pin_code VARCHAR(6),
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID,
    updated_by UUID,
    
    UNIQUE(taluka_id, code)
);

-- ASSK Centers table
CREATE TABLE assk_centers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    kiosk_id VARCHAR(50) UNIQUE NOT NULL,
    village_id UUID NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    name_mr VARCHAR(200) NOT NULL,
    address TEXT NOT NULL,
    address_mr TEXT,
    
    -- VLE Information
    vle_name VARCHAR(100) NOT NULL,
    vle_name_mr VARCHAR(100),
    vle_mobile VARCHAR(15) NOT NULL,
    vle_email VARCHAR(100),
    vle_address TEXT,
    
    -- Location
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    
    -- Operational details
    operating_hours JSONB DEFAULT '{"monday": {"open": "10:00", "close": "18:00"}, "tuesday": {"open": "10:00", "close": "18:00"}, "wednesday": {"open": "10:00", "close": "18:00"}, "thursday": {"open": "10:00", "close": "18:00"}, "friday": {"open": "10:00", "close": "18:00"}, "saturday": {"open": "10:00", "close": "14:00"}, "sunday": {"closed": true}}',
    services_offered TEXT[],
    contact_numbers VARCHAR(100),
    
    -- Status and metadata
    status VARCHAR(20) CHECK (status IN ('active', 'inactive', 'suspended', 'maintenance')) DEFAULT 'active',
    qr_code_url TEXT,
    qr_code_generated_at TIMESTAMP WITH TIME ZONE,
    
    -- Audit fields
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

-- ================================================================
-- USER MANAGEMENT TABLES  
-- ================================================================

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Basic information
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    mobile VARCHAR(15) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    
    -- Role and permissions
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'COLLECTOR', 'DY_COLLECTOR', 'SDO', 'TAHSILDAR', 'VLE')),
    
    -- Profile information
    profile_image TEXT,
    department VARCHAR(100),
    designation VARCHAR(100),
    employee_id VARCHAR(50),
    
    -- Geographic assignment
    district_id UUID REFERENCES districts(id),
    taluka_id UUID REFERENCES talukas(id),
    assk_center_id UUID REFERENCES assk_centers(id),
    
    -- Account status
    status VARCHAR(20) CHECK (status IN ('active', 'inactive', 'suspended', 'pending')) DEFAULT 'pending',
    is_active BOOLEAN DEFAULT true,
    
    -- Verification status
    is_email_verified BOOLEAN DEFAULT false,
    is_mobile_verified BOOLEAN DEFAULT false,
    email_verification_token VARCHAR(255),
    mobile_verification_token VARCHAR(6),
    email_verification_expires TIMESTAMP WITH TIME ZONE,
    mobile_verification_expires TIMESTAMP WITH TIME ZONE,
    
    -- Security
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(32),
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    login_count INTEGER DEFAULT 0,
    
    -- Password management
    last_password_change TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    password_expires_at TIMESTAMP WITH TIME ZONE,
    must_change_password BOOLEAN DEFAULT false,
    
    -- Preferences
    language VARCHAR(5) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    preferences JSONB DEFAULT '{}',
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID,
    updated_by UUID,
    last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User sessions table
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE,
    device_info JSONB,
    ip_address INET,
    user_agent TEXT,
    location JSONB,
    is_active BOOLEAN DEFAULT true,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Password reset tokens
CREATE TABLE password_resets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Permissions table
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(20) NOT NULL CHECK (action IN ('create', 'read', 'update', 'delete', 'manage')),
    resource VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User groups table
CREATE TABLE user_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    is_system BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

-- Group permissions junction table
CREATE TABLE group_permissions (
    group_id UUID REFERENCES user_groups(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    granted_by UUID REFERENCES users(id),
    PRIMARY KEY (group_id, permission_id)
);

-- User permissions junction table (individual permissions)
CREATE TABLE user_permissions (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    granted_by UUID REFERENCES users(id),
    expires_at TIMESTAMP WITH TIME ZONE,
    conditions JSONB,
    PRIMARY KEY (user_id, permission_id)
);

-- User group membership
CREATE TABLE user_group_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES user_groups(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    UNIQUE(user_id, group_id)
);

-- ================================================================
-- FEEDBACK MANAGEMENT TABLES
-- ================================================================

-- Citizen profiles table (non-authenticating; recognizes returning citizens by
-- mobile so they can view their feedback history via a mobile+OTP flow — no login)
CREATE TABLE citizen_profiles (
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

-- Feedback table
CREATE TABLE feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feedback_id VARCHAR(50) UNIQUE NOT NULL, -- Human-readable ID like FB-2024-001234

    -- Citizen information (inline snapshot at time of submission)
    citizen_name VARCHAR(100) NOT NULL,
    citizen_mobile VARCHAR(15) NOT NULL,
    citizen_email VARCHAR(100),
    citizen_id UUID REFERENCES citizen_profiles(id) ON DELETE SET NULL, -- recognized returning-citizen link

    -- ASSK Center information
    assk_center_id UUID NOT NULL REFERENCES assk_centers(id),
    
    -- Service information
    has_availed_service BOOLEAN NOT NULL,
    service_name VARCHAR(200),
    application_id VARCHAR(100),
    
    -- Questionnaire responses (based on requirements document)
    information_provided_properly BOOLEAN,
    rate_chart_displayed BOOLEAN,
    excess_fee_charged BOOLEAN,
    receipt_provided BOOLEAN,
    service_satisfaction BOOLEAN,
    
    -- Rating (1-5)
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    
    -- Comments
    comments TEXT,
    
    -- Status tracking
    status VARCHAR(20) CHECK (status IN ('submitted', 'acknowledged', 'in_progress', 'resolved', 'closed', 'escalated')) DEFAULT 'submitted',

    -- Citizen opted, at submission time, to escalate to a higher authority (rating 1-2).
    -- Audit marker only; the actual escalation effect is status='escalated' + an escalation_history row.
    citizen_requested_escalation BOOLEAN NOT NULL DEFAULT false,

    -- Assignment
    assigned_to UUID REFERENCES users(id),
    assigned_at TIMESTAMP WITH TIME ZONE,
    assigned_by UUID REFERENCES users(id),
    
    -- Timestamps
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    closed_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    submission_method VARCHAR(20) DEFAULT 'qr_code' CHECK (submission_method IN ('qr_code', 'web', 'mobile', 'manual')),
    ip_address INET,
    user_agent TEXT,
    geolocation JSONB,
    
    -- Priority (auto-assigned based on rating and keywords)
    priority VARCHAR(10) CHECK (priority IN ('low', 'normal', 'high', 'urgent')) DEFAULT 'normal',
    
    -- Tags for categorization
    tags TEXT[],
    category VARCHAR(100),
    
    -- Follow-up
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_date DATE,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Feedback attachments table
CREATE TABLE feedback_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feedback_id UUID NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploaded_by VARCHAR(20) DEFAULT 'citizen' CHECK (uploaded_by IN ('citizen', 'official')),
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Feedback actions table (for official responses)
CREATE TABLE feedback_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feedback_id UUID NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    
    -- Action details
    action_type VARCHAR(50) NOT NULL CHECK (action_type IN ('investigation', 'corrective_measure', 'policy_change', 'training_intervention', 'response', 'escalation')),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    
    -- Action status
    status VARCHAR(20) CHECK (status IN ('planned', 'in_progress', 'completed', 'cancelled')) DEFAULT 'planned',
    
    -- Assignment
    assigned_to UUID NOT NULL REFERENCES users(id),
    assigned_by UUID REFERENCES users(id),
    
    -- Approval workflow
    requires_approval BOOLEAN DEFAULT false,
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    approval_comments TEXT,
    
    -- Timestamps
    planned_completion_date DATE,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    
    -- Evidence and documentation
    evidence_files TEXT[],
    preventive_measures TEXT,
    policy_updates TEXT,
    
    -- Impact assessment
    impact_description TEXT,
    beneficiaries_count INTEGER,
    cost_involved DECIMAL(12,2),
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID NOT NULL REFERENCES users(id)
);

-- Escalation history table
CREATE TABLE escalation_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feedback_id UUID NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
    
    -- Escalation details
    escalation_level INTEGER NOT NULL CHECK (escalation_level >= 1 AND escalation_level <= 4),
    escalation_type VARCHAR(20) NOT NULL CHECK (escalation_type IN ('automatic', 'manual', 'complaint')),
    
    -- From and To
    escalated_from UUID REFERENCES users(id),
    escalated_to UUID NOT NULL REFERENCES users(id),
    escalated_by UUID REFERENCES users(id),
    
    -- Reason
    reason TEXT NOT NULL,
    trigger_condition VARCHAR(100), -- e.g., 'timeout_24h', 'rating_low', 'citizen_complaint'
    
    -- Resolution
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolution_comments TEXT,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- ================================================================
-- NOTIFICATION SYSTEM TABLES
-- ================================================================

-- Notifications table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Recipient
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Content
    type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    title_mr VARCHAR(200),
    message TEXT NOT NULL,
    message_mr TEXT,
    
    -- Metadata
    priority VARCHAR(10) CHECK (priority IN ('low', 'normal', 'high', 'urgent')) DEFAULT 'normal',
    category VARCHAR(50) NOT NULL,
    
    -- Related objects
    related_type VARCHAR(50), -- e.g., 'feedback', 'user', 'system'
    related_id UUID,
    
    -- Delivery channels
    channels TEXT[] NOT NULL DEFAULT ARRAY['in_app'], -- 'in_app', 'email', 'sms', 'push'
    
    -- Status
    status VARCHAR(20) CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed')) DEFAULT 'pending',
    
    -- Delivery tracking
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    
    -- Delivery attempts
    email_sent BOOLEAN DEFAULT false,
    sms_sent BOOLEAN DEFAULT false,
    push_sent BOOLEAN DEFAULT false,
    
    -- Action button (optional)
    action_url TEXT,
    action_text VARCHAR(100),
    action_text_mr VARCHAR(100),
    
    -- Expiry
    expires_at TIMESTAMP WITH TIME ZONE,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

-- Notification preferences table
CREATE TABLE notification_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Delivery preferences
    email_enabled BOOLEAN DEFAULT true,
    sms_enabled BOOLEAN DEFAULT true,
    push_enabled BOOLEAN DEFAULT true,
    in_app_enabled BOOLEAN DEFAULT true,
    
    -- Notification type preferences
    feedback_notifications BOOLEAN DEFAULT true,
    escalation_notifications BOOLEAN DEFAULT true,
    system_notifications BOOLEAN DEFAULT true,
    security_notifications BOOLEAN DEFAULT true,
    report_notifications BOOLEAN DEFAULT true,
    
    -- Quiet hours
    quiet_hours_enabled BOOLEAN DEFAULT false,
    quiet_hours_start TIME DEFAULT '22:00',
    quiet_hours_end TIME DEFAULT '08:00',
    quiet_hours_timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    
    -- Frequency controls
    digest_enabled BOOLEAN DEFAULT false,
    digest_frequency VARCHAR(10) CHECK (digest_frequency IN ('daily', 'weekly')) DEFAULT 'daily',
    digest_time TIME DEFAULT '09:00',
    
    -- Sound preferences
    sound_enabled BOOLEAN DEFAULT true,
    sound_type VARCHAR(20) DEFAULT 'default',
    
    -- Mobile app settings
    badge_count_enabled BOOLEAN DEFAULT true,
    vibration_enabled BOOLEAN DEFAULT true,
    
    -- Email preferences
    email_format VARCHAR(10) CHECK (email_format IN ('html', 'text')) DEFAULT 'html',
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ================================================================
-- FILE MANAGEMENT TABLES
-- ================================================================

-- Files table
CREATE TABLE files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- File identification
    name VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    
    -- Storage information
    file_path TEXT NOT NULL,
    storage_type VARCHAR(20) DEFAULT 'local' CHECK (storage_type IN ('local', 's3', 'azure', 'gcp')),
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    
    -- File metadata
    description TEXT,
    tags TEXT[],
    category VARCHAR(100),
    
    -- Ownership and permissions
    uploaded_by UUID NOT NULL REFERENCES users(id),
    folder_path TEXT DEFAULT '/',
    
    -- Access control
    visibility VARCHAR(20) DEFAULT 'private' CHECK (visibility IN ('public', 'private', 'shared')),
    access_permissions JSONB DEFAULT '{}',
    
    -- File properties
    is_sensitive BOOLEAN DEFAULT false,
    retention_period_days INTEGER,
    auto_delete_at TIMESTAMP WITH TIME ZONE,
    
    -- Processing status (for images, documents)
    processing_status VARCHAR(20) DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')),
    thumbnail_path TEXT,
    preview_path TEXT,
    
    -- Version control
    version INTEGER DEFAULT 1,
    is_latest_version BOOLEAN DEFAULT true,
    parent_file_id UUID REFERENCES files(id),
    
    -- Virus scanning
    virus_scan_status VARCHAR(20) DEFAULT 'pending' CHECK (virus_scan_status IN ('pending', 'clean', 'infected', 'error')),
    virus_scan_at TIMESTAMP WITH TIME ZONE,
    
    -- Download tracking
    download_count INTEGER DEFAULT 0,
    last_downloaded_at TIMESTAMP WITH TIME ZONE,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true
);

-- File versions table
CREATE TABLE file_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    file_path TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    upload_reason VARCHAR(255),
    uploaded_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(file_id, version_number)
);

-- File shares table
CREATE TABLE file_shares (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    shared_by UUID NOT NULL REFERENCES users(id),
    shared_with UUID REFERENCES users(id), -- NULL for public shares
    
    -- Share permissions
    can_view BOOLEAN DEFAULT true,
    can_download BOOLEAN DEFAULT true,
    can_edit BOOLEAN DEFAULT false,
    can_delete BOOLEAN DEFAULT false,
    
    -- Share details
    share_token VARCHAR(255) UNIQUE,
    password_protected BOOLEAN DEFAULT false,
    password_hash VARCHAR(255),
    
    -- Expiry
    expires_at TIMESTAMP WITH TIME ZONE,
    
    -- Usage tracking
    access_count INTEGER DEFAULT 0,
    last_accessed_at TIMESTAMP WITH TIME ZONE,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    revoked_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true
);

-- ================================================================
-- AUDIT AND LOGGING TABLES
-- ================================================================

-- Audit logs table
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Request information
    request_id VARCHAR(100),
    user_id UUID REFERENCES users(id),
    session_id VARCHAR(255),
    
    -- Action details
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id UUID,
    
    -- HTTP details
    method VARCHAR(10),
    endpoint TEXT,
    ip_address INET,
    user_agent TEXT,
    
    -- Changes
    old_values JSONB,
    new_values JSONB,
    
    -- Result
    success BOOLEAN NOT NULL,
    error_message TEXT,
    response_code INTEGER,
    
    -- Additional context
    additional_data JSONB,
    
    -- Timestamp
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ================================================================
-- INDEXES FOR PERFORMANCE
-- ================================================================

-- Users table indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_mobile ON users(mobile);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_district_id ON users(district_id);
CREATE INDEX idx_users_taluka_id ON users(taluka_id);
CREATE INDEX idx_users_last_activity_at ON users(last_activity_at);

-- Feedback table indexes  
CREATE INDEX idx_feedback_feedback_id ON feedback(feedback_id);
CREATE INDEX idx_feedback_assk_center_id ON feedback(assk_center_id);
CREATE INDEX idx_feedback_status ON feedback(status);
CREATE INDEX idx_feedback_rating ON feedback(rating);
CREATE INDEX idx_feedback_submitted_at ON feedback(submitted_at);
CREATE INDEX idx_feedback_assigned_to ON feedback(assigned_to);
CREATE INDEX idx_feedback_citizen_mobile ON feedback(citizen_mobile);
CREATE INDEX idx_feedback_citizen_id ON feedback(citizen_id);
CREATE INDEX idx_citizen_profiles_mobile ON citizen_profiles(mobile);

-- ASSK Centers indexes
CREATE INDEX idx_assk_centers_kiosk_id ON assk_centers(kiosk_id);
CREATE INDEX idx_assk_centers_village_id ON assk_centers(village_id);
CREATE INDEX idx_assk_centers_status ON assk_centers(status);
CREATE INDEX idx_assk_centers_location ON assk_centers(latitude, longitude);

-- Administrative hierarchy indexes
CREATE INDEX idx_talukas_district_id ON talukas(district_id);
CREATE INDEX idx_villages_taluka_id ON villages(taluka_id);

-- Notifications indexes
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_status ON notifications(status);
CREATE INDEX idx_notifications_type ON notifications(type);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);

-- Files indexes
CREATE INDEX idx_files_uploaded_by ON files(uploaded_by);
CREATE INDEX idx_files_folder_path ON files(folder_path);
CREATE INDEX idx_files_mime_type ON files(mime_type);
CREATE INDEX idx_files_created_at ON files(created_at);

-- Audit logs indexes
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX idx_audit_logs_resource_type_id ON audit_logs(resource_type, resource_id);

-- Sessions indexes
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_session_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);

-- Text search indexes for better search performance
CREATE INDEX idx_feedback_comments_gin ON feedback USING gin(to_tsvector('english', coalesce(comments, '')));
CREATE INDEX idx_users_name_gin ON users USING gin(to_tsvector('english', name));
CREATE INDEX idx_assk_centers_name_gin ON assk_centers USING gin(to_tsvector('english', name));

-- ================================================================
-- TRIGGERS AND FUNCTIONS
-- ================================================================

-- Update timestamp function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create update triggers
CREATE TRIGGER update_districts_updated_at BEFORE UPDATE ON districts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_talukas_updated_at BEFORE UPDATE ON talukas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_villages_updated_at BEFORE UPDATE ON villages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_assk_centers_updated_at BEFORE UPDATE ON assk_centers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_feedback_updated_at BEFORE UPDATE ON feedback FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_citizen_profiles_updated_at BEFORE UPDATE ON citizen_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_feedback_actions_updated_at BEFORE UPDATE ON feedback_actions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_notifications_updated_at BEFORE UPDATE ON notifications FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_notification_preferences_updated_at BEFORE UPDATE ON notification_preferences FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_files_updated_at BEFORE UPDATE ON files FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Auto-generate feedback ID function
CREATE OR REPLACE FUNCTION generate_feedback_id()
RETURNS TRIGGER AS $$
DECLARE
    year_part TEXT;
    sequence_num INTEGER;
    new_feedback_id TEXT;
BEGIN
    -- Extract year from current date
    year_part := EXTRACT(YEAR FROM NOW())::TEXT;
    
    -- Get next sequence number for this year
    SELECT COALESCE(MAX(CAST(RIGHT(feedback_id, 6) AS INTEGER)), 0) + 1
    INTO sequence_num
    FROM feedback 
    WHERE feedback_id LIKE 'FB-' || year_part || '-%';
    
    -- Generate new feedback ID
    new_feedback_id := 'FB-' || year_part || '-' || LPAD(sequence_num::TEXT, 6, '0');
    
    NEW.feedback_id = new_feedback_id;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for auto-generating feedback ID
CREATE TRIGGER trigger_generate_feedback_id 
    BEFORE INSERT ON feedback 
    FOR EACH ROW 
    WHEN (NEW.feedback_id IS NULL)
    EXECUTE FUNCTION generate_feedback_id();

-- Auto-assign priority based on rating function
CREATE OR REPLACE FUNCTION auto_assign_priority()
RETURNS TRIGGER AS $$
BEGIN
    -- Auto-assign priority based on rating
    IF NEW.rating <= 2 THEN
        NEW.priority = 'urgent';
    ELSIF NEW.rating = 3 THEN
        NEW.priority = 'high';
    ELSE
        NEW.priority = 'normal';
    END IF;
    
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for auto-priority assignment
CREATE TRIGGER trigger_auto_assign_priority 
    BEFORE INSERT ON feedback 
    FOR EACH ROW 
    EXECUTE FUNCTION auto_assign_priority();

-- User activity update function
CREATE OR REPLACE FUNCTION update_user_activity()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE users 
    SET last_activity_at = NOW() 
    WHERE id = NEW.user_id;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for updating user activity
CREATE TRIGGER trigger_update_user_activity_sessions
    AFTER INSERT ON user_sessions
    FOR EACH ROW
    EXECUTE FUNCTION update_user_activity();

-- ================================================================
-- INITIAL DATA SEEDING
-- ================================================================

-- Insert default permissions
INSERT INTO permissions (name, description, module, action, resource) VALUES
-- User Management
('users.create', 'Create new users', 'users', 'create', 'user'),
('users.read', 'View user information', 'users', 'read', 'user'),
('users.update', 'Update user information', 'users', 'update', 'user'),
('users.delete', 'Delete users', 'users', 'delete', 'user'),
('users.manage', 'Full user management', 'users', 'manage', 'user'),

-- Feedback Management
('feedback.create', 'Submit feedback', 'feedback', 'create', 'feedback'),
('feedback.read', 'View feedback', 'feedback', 'read', 'feedback'),
('feedback.update', 'Update feedback status', 'feedback', 'update', 'feedback'),
('feedback.assign', 'Assign feedback to officials', 'feedback', 'manage', 'feedback'),

-- ASSK Management
('assk.create', 'Create ASSK centers', 'assk', 'create', 'assk_center'),
('assk.read', 'View ASSK centers', 'assk', 'read', 'assk_center'),
('assk.update', 'Update ASSK centers', 'assk', 'update', 'assk_center'),
('assk.delete', 'Delete ASSK centers', 'assk', 'delete', 'assk_center'),

-- Reports and Analytics
('reports.generate', 'Generate reports', 'reports', 'create', 'report'),
('reports.view', 'View reports', 'reports', 'read', 'report'),
('analytics.view', 'View analytics dashboards', 'analytics', 'read', 'dashboard'),

-- System Administration
('system.manage', 'System administration', 'system', 'manage', 'system'),
('audit.view', 'View audit logs', 'audit', 'read', 'audit_log'),

-- File Management
('files.upload', 'Upload files', 'files', 'create', 'file'),
('files.view', 'View files', 'files', 'read', 'file'),
('files.delete', 'Delete files', 'files', 'delete', 'file'),
('files.manage', 'Full file management', 'files', 'manage', 'file'),
('feedback.manage', 'Full feedback management', 'feedback', 'manage', 'feedback'),
('assk.manage', 'Full ASSK management', 'assk', 'manage', 'assk_center'),
('districts.manage', 'Manage districts', 'districts', 'manage', 'district'),
('talukas.manage', 'Manage talukas', 'talukas', 'manage', 'taluka'),
('villages.manage', 'Manage villages', 'villages', 'manage', 'village'),
('questions.manage', 'Manage questionnaire questions', 'questions', 'manage', 'question');

-- Create default user groups
INSERT INTO user_groups (name, description, is_system) VALUES
('Citizens', 'Regular citizens who submit feedback', true),
('VLE Staff', 'Village Level Entrepreneurs managing ASSK centers', true),
('Tahsildar Staff', 'Tahsildar level officials', true),
('SDO Staff', 'Sub Divisional Officer level officials', true),
('Collector Staff', 'Collector and Deputy Collector level officials', true),
('System Administrators', 'System administrators with full access', true);

-- Sample districts (Maharashtra)
INSERT INTO districts (name, name_mr, code) VALUES
('Pune', 'पुणे', 'PN'),
('Mumbai City', 'मुंबई शहर', 'MC'),
('Mumbai Suburban', 'मुंबई उपनगर', 'MS'),
('Nashik', 'नाशिक', 'NK'),
('Aurangabad', 'औरंगाबाद', 'AB'),
('Kolhapur', 'कोल्हापूर', 'KP'),
('Nagpur', 'नागपूर', 'NG');

-- Sample talukas for Pune district
INSERT INTO talukas (district_id, name, name_mr, code, headquarters)
SELECT 
    d.id,
    taluka_name,
    taluka_name_mr,
    taluka_code,
    taluka_name
FROM districts d, 
(VALUES 
    ('Pune City', 'पुणे शहर', 'PNC'),
    ('Pimpri-Chinchwad', 'पिंपरी-चिंचवड', 'PCC'),
    ('Haveli', 'हवेली', 'HVL'),
    ('Mulshi', 'मुळशी', 'MLS'),
    ('Khed', 'खेड', 'KHD'),
    ('Ambegaon', 'अंबेगाव', 'AMB')
) AS t(taluka_name, taluka_name_mr, taluka_code)
WHERE d.code = 'PN';

-- Add constraint to ensure feedback ID uniqueness
ALTER TABLE feedback ADD CONSTRAINT feedback_id_format 
    CHECK (feedback_id ~ '^FB-\d{4}-\d{6}$');

-- Add constraint to ensure mobile number format
ALTER TABLE users ADD CONSTRAINT mobile_format 
    CHECK (mobile ~ '^\+?[0-9]{10,15}$');

-- Add constraint to ensure email format
ALTER TABLE users ADD CONSTRAINT email_format 
    CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

-- Add check constraint for rating range
ALTER TABLE feedback ADD CONSTRAINT rating_range 
    CHECK (rating >= 1 AND rating <= 5);

-- Create a function to get administrative hierarchy
CREATE OR REPLACE FUNCTION get_user_hierarchy(user_id_param UUID)
RETURNS TABLE (
    district_name VARCHAR(100),
    district_name_mr VARCHAR(100),
    taluka_name VARCHAR(100),
    taluka_name_mr VARCHAR(100),
    village_name VARCHAR(100),
    village_name_mr VARCHAR(100),
    assk_name VARCHAR(200)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        d.name as district_name,
        d.name_mr as district_name_mr,
        t.name as taluka_name, 
        t.name_mr as taluka_name_mr,
        v.name as village_name,
        v.name_mr as village_name_mr,
        a.name as assk_name
    FROM users u
    LEFT JOIN districts d ON u.district_id = d.id
    LEFT JOIN talukas t ON u.taluka_id = t.id
    LEFT JOIN assk_centers a ON u.assk_center_id = a.id
    LEFT JOIN villages v ON a.village_id = v.id
    WHERE u.id = user_id_param;
END;
$$ LANGUAGE plpgsql;

-- Create a view for user dashboard data
CREATE VIEW user_dashboard_summary AS
SELECT 
    u.id as user_id,
    u.name,
    u.role,
    COUNT(CASE WHEN f.status = 'submitted' THEN 1 END) as pending_feedback,
    COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_feedback,
    COUNT(f.id) as total_feedback,
    AVG(f.rating) as avg_rating,
    COUNT(CASE WHEN f.submitted_at >= CURRENT_DATE - INTERVAL '30 days' THEN 1 END) as feedback_last_30_days
FROM users u
LEFT JOIN feedback f ON (
    CASE 
        WHEN u.role = 'VLE' THEN f.assk_center_id = u.assk_center_id
        WHEN u.role IN ('TAHSILDAR') THEN EXISTS (
            SELECT 1 FROM assk_centers ac 
            JOIN villages v ON ac.village_id = v.id 
            WHERE ac.id = f.assk_center_id AND v.taluka_id = u.taluka_id
        )
        WHEN u.role IN ('SDO', 'COLLECTOR', 'DY_COLLECTOR') THEN EXISTS (
            SELECT 1 FROM assk_centers ac 
            JOIN villages v ON ac.village_id = v.id 
            JOIN talukas t ON v.taluka_id = t.id
            WHERE ac.id = f.assk_center_id AND t.district_id = u.district_id
        )
        ELSE f.assigned_to = u.id
    END
)
GROUP BY u.id, u.name, u.role;

-- Create performance analytics view
CREATE VIEW performance_analytics AS
SELECT 
    d.name as district_name,
    t.name as taluka_name,
    a.name as assk_name,
    COUNT(f.id) as total_feedback,
    AVG(f.rating) as avg_rating,
    COUNT(CASE WHEN f.rating <= 2 THEN 1 END) as poor_ratings,
    COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_count,
    AVG(CASE 
        WHEN f.resolved_at IS NOT NULL AND f.submitted_at IS NOT NULL 
        THEN EXTRACT(EPOCH FROM (f.resolved_at - f.submitted_at))/3600 
    END) as avg_resolution_hours
FROM districts d
JOIN talukas t ON d.id = t.district_id
JOIN villages v ON t.id = v.taluka_id
JOIN assk_centers a ON v.id = a.village_id
LEFT JOIN feedback f ON a.id = f.assk_center_id
WHERE d.is_active = true AND t.is_active = true AND v.is_active = true AND a.is_active = true
GROUP BY d.id, d.name, t.id, t.name, a.id, a.name
ORDER BY d.name, t.name, a.name;

-- Schema creation completed successfully
SELECT 'Schema created successfully!' as status;