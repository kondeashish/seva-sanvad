import { UserRole, FeedbackStatus, FeedbackPriority, EscalationLevel, NotificationStatus, AuditOperation } from './enums';

// Administrative Entities
export interface District {
  id: string;
  name: string;
  code: string;
  state_code: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Taluka {
  id: string;
  district_id: string;
  name: string;
  code: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  district?: District;
}

export interface Village {
  id: string;
  taluka_id: string;
  name: string;
  code: string;
  latitude?: number;
  longitude?: number;
  population?: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  taluka?: Taluka;
}

// ASSK and VLE Entities
export interface ASSKCenter {
  id: string;
  village_id: string;
  center_name: string;
  kiosk_id: string;
  address: string;
  latitude?: number;
  longitude?: number;
  contact_mobile?: string;
  contact_email?: string;
  operational_hours?: Record<string, any>;
  services_offered?: string[];
  is_active: boolean;
  established_date?: Date;
  created_at: Date;
  updated_at: Date;
  village?: Village;
  vle?: VLE;
}

export interface VLE {
  id: string;
  assk_center_id: string;
  name: string;
  mobile: string;
  email?: string;
  address?: string;
  aadhar_number?: string;
  pan_number?: string;
  bank_account_number?: string;
  ifsc_code?: string;
  is_active: boolean;
  appointed_at?: Date;
  terminated_at?: Date;
  created_at: Date;
  updated_at: Date;
  assk_center?: ASSKCenter;
}

// User Management Entities
export interface User {
  id: string;
  username: string;
  email: string;
  mobile: string;
  password_hash?: string;
  name: string;
  role: UserRole;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  is_active: boolean;
  email_verified: boolean;
  mobile_verified: boolean;
  password_changed_at?: Date;
  last_login_at?: Date;
  failed_login_attempts: number;
  locked_until?: Date;
  created_at: Date;
  updated_at: Date;
  district?: District;
  taluka?: Taluka;
  assk_center?: ASSKCenter;
}

export interface UserSession {
  id: string;
  user_id: string;
  session_token: string;
  refresh_token?: string;
  ip_address?: string;
  user_agent?: string;
  expires_at: Date;
  last_activity_at: Date;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  user?: User;
}

// Service Entities
export interface Service {
  id: string;
  name: string;
  name_marathi: string;
  code: string;
  description?: string;
  description_marathi?: string;
  category?: string;
  category_marathi?: string;
  fees?: number;
  processing_time_days?: number;
  required_documents?: string[];
  is_active: boolean;
  display_order: number;
  created_at: Date;
  updated_at: Date;
}

// Feedback System Entities
export interface Feedback {
  id: string;
  feedback_id: string;
  assk_center_id: string;
  service_id?: string;
  citizen_name: string;
  citizen_mobile: string;
  citizen_email?: string;
  service_name?: string;
  application_id?: string;
  rating: number;
  questions_responses: Record<string, any>;
  comments?: string;
  status: FeedbackStatus;
  priority: FeedbackPriority;
  assigned_to?: string;
  escalation_level: number;
  submitted_at: Date;
  acknowledged_at?: Date;
  escalated_at?: Date;
  resolved_at?: Date;
  closed_at?: Date;
  submission_source: string;
  qr_code_scanned: boolean;
  ip_address?: string;
  user_agent?: string;
  created_at: Date;
  updated_at: Date;
  assk_center?: ASSKCenter;
  service?: Service;
  assigned_user?: User;
  history?: FeedbackHistory[];
  escalations?: Escalation[];
}

export interface FeedbackHistory {
  id: string;
  feedback_id: string;
  action_by?: string;
  action_type: string;
  action_description: string;
  remarks?: string;
  old_status?: FeedbackStatus;
  new_status?: FeedbackStatus;
  old_assigned_to?: string;
  new_assigned_to?: string;
  attachments?: Record<string, any>;
  metadata?: Record<string, any>;
  created_at: Date;
  feedback?: Feedback;
  user?: User;
}

// Escalation Entities
export interface Escalation {
  id: string;
  feedback_id: string;
  escalation_level: EscalationLevel;
  escalated_from?: string;
  escalated_to?: string;
  escalation_reason: string;
  escalation_notes?: string;
  auto_escalated: boolean;
  status: string;
  escalated_at: Date;
  acknowledged_at?: Date;
  resolved_at?: Date;
  resolution_notes?: string;
  created_at: Date;
  updated_at: Date;
  feedback?: Feedback;
  escalated_from_user?: User;
  escalated_to_user?: User;
}

// Notification Entities
export interface Notification {
  id: string;
  feedback_id?: string;
  user_id?: string;
  notification_type: string;
  recipient_mobile?: string;
  recipient_email?: string;
  subject?: string;
  message_content: string;
  template_name?: string;
  template_data?: Record<string, any>;
  status: NotificationStatus;
  priority: number;
  max_retries: number;
  retry_count: number;
  scheduled_at: Date;
  sent_at?: Date;
  delivered_at?: Date;
  failed_at?: Date;
  error_message?: string;
  external_id?: string;
  metadata?: Record<string, any>;
  created_at: Date;
  updated_at: Date;
  feedback?: Feedback;
  user?: User;
}

// Audit Entities
export interface AuditLog {
  id: string;
  user_id?: string;
  session_id?: string;
  table_name?: string;
  operation: AuditOperation;
  record_id?: string;
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  changed_fields?: string[];
  ip_address?: string;
  user_agent?: string;
  request_id?: string;
  api_endpoint?: string;
  http_method?: string;
  response_status?: number;
  execution_time_ms?: number;
  created_at: Date;
  user?: User;
}