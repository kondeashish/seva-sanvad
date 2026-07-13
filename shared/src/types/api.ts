import { z } from 'zod';
import { UserRole, FeedbackStatus, FeedbackPriority } from './enums';

// Authentication API Types
export interface LoginRequest {
  username: string;
  password: string;
  remember_me?: boolean;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: {
    id: string;
    username: string;
    name: string;
    email: string;
    mobile: string;
    role: UserRole;
    district_id?: string;
    taluka_id?: string;
    assk_center_id?: string;
  };
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface RefreshTokenResponse {
  access_token: string;
  expires_in: number;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface ForgotPasswordRequest {
  username: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}

// Feedback API Types
export interface SubmitFeedbackRequest {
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
  submission_source: string;
  qr_code_scanned: boolean;
}

export interface UpdateFeedbackRequest {
  status?: FeedbackStatus;
  priority?: FeedbackPriority;
  assigned_to?: string;
  remarks?: string;
  attachments?: any[];
}

export interface FeedbackQueryParams {
  assk_center_id?: string;
  status?: FeedbackStatus;
  priority?: FeedbackPriority;
  assigned_to?: string;
  from_date?: string;
  to_date?: string;
  rating_min?: number;
  rating_max?: number;
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface FeedbackListResponse {
  feedbacks: Array<{
    id: string;
    feedback_id: string;
    assk_center_name: string;
    citizen_name: string;
    service_name?: string;
    rating: number;
    status: FeedbackStatus;
    priority: FeedbackPriority;
    submitted_at: Date;
    updated_at: Date;
  }>;
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

// User Management API Types
export interface CreateUserRequest {
  username: string;
  email: string;
  mobile: string;
  name: string;
  role: UserRole;
  password: string;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
}

export interface UpdateUserRequest {
  email?: string;
  mobile?: string;
  name?: string;
  role?: UserRole;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  is_active?: boolean;
}

export interface UserQueryParams {
  role?: UserRole;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  is_active?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

// ASSK Management API Types
export interface CreateASSKCenterRequest {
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
}

export interface UpdateASSKCenterRequest {
  center_name?: string;
  kiosk_id?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  contact_mobile?: string;
  contact_email?: string;
  operational_hours?: Record<string, any>;
  services_offered?: string[];
  is_active?: boolean;
}

export interface CreateVLERequest {
  assk_center_id: string;
  name: string;
  mobile: string;
  email?: string;
  address?: string;
  aadhar_number?: string;
  pan_number?: string;
  bank_account_number?: string;
  ifsc_code?: string;
}

// Escalation API Types
export interface EscalateRequest {
  escalation_reason: string;
  escalation_notes?: string;
}

export interface EscalationQueryParams {
  escalation_level?: string;
  status?: string;
  from_date?: string;
  to_date?: string;
  page?: number;
  limit?: number;
}

// Notification API Types
export interface SendNotificationRequest {
  feedback_id?: string;
  user_id?: string;
  notification_type: string;
  recipient_mobile?: string;
  recipient_email?: string;
  subject?: string;
  message_content: string;
  template_name?: string;
  template_data?: Record<string, any>;
  scheduled_at?: Date;
}

// Dashboard API Types
export interface DashboardStatsResponse {
  total_feedback: number;
  pending_feedback: number;
  resolved_feedback: number;
  average_rating: number;
  escalated_feedback: number;
  feedback_by_status: Record<FeedbackStatus, number>;
  feedback_by_priority: Record<FeedbackPriority, number>;
  daily_stats: Array<{
    date: string;
    submitted: number;
    resolved: number;
  }>;
}

export interface TrendData {
  labels: string[];
  datasets: Array<{
    label: string;
    data: number[];
    backgroundColor?: string[];
    borderColor?: string;
    fill?: boolean;
  }>;
}

// Report API Types
export interface GenerateReportRequest {
  report_type: string;
  from_date: string;
  to_date: string;
  filters?: {
    district_id?: string;
    taluka_id?: string;
    assk_center_id?: string;
    status?: FeedbackStatus[];
    priority?: FeedbackPriority[];
    rating_min?: number;
    rating_max?: number;
  };
  format: 'PDF' | 'EXCEL' | 'CSV';
}

// QR Code API Types
export interface GenerateQRCodeRequest {
  assk_center_id: string;
  service_id?: string;
  custom_data?: Record<string, any>;
}

export interface GenerateQRCodeResponse {
  qr_code_url: string;
  qr_code_data: string;
  download_url: string;
  expires_at?: Date;
}

// Search API Types
export interface SearchRequest {
  query: string;
  entity_types?: string[];
  filters?: Record<string, any>;
  page?: number;
  limit?: number;
}

export interface SearchResponse {
  results: Array<{
    type: string;
    id: string;
    title: string;
    description?: string;
    metadata?: Record<string, any>;
    score?: number;
  }>;
  total: number;
  page: number;
  limit: number;
  query: string;
}

// Health Check API Types
export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  version: string;
  environment: string;
  services: {
    database: {
      status: 'up' | 'down';
      response_time?: number;
    };
    redis: {
      status: 'up' | 'down';
      response_time?: number;
    };
    email_service: {
      status: 'up' | 'down';
      response_time?: number;
    };
    sms_service: {
      status: 'up' | 'down';
      response_time?: number;
    };
  };
}