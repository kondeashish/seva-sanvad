import { HTTPStatus } from './enums';

// Base API Response Structure
export interface BaseResponse<T = any> {
  success: boolean;
  timestamp: string;
  request_id: string;
  version: string;
  data?: T;
  message?: string;
  meta?: ResponseMeta;
}

export interface ResponseMeta {
  execution_time_ms: number;
  server_id?: string;
  rate_limit?: RateLimitInfo;
  warnings?: string[];
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset_at: string;
}

// Success Response
export interface SuccessResponse<T = any> extends BaseResponse<T> {
  success: true;
  data: T;
  message?: string;
}

// Error Response
export interface ErrorResponse extends BaseResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
    field_errors?: FieldError[];
    help_url?: string;
  };
}

export interface FieldError {
  field: string;
  code: string;
  message: string;
  value?: any;
}

// Paginated Response
export interface PaginatedResponse<T = any> extends SuccessResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
    has_next: boolean;
    has_prev: boolean;
    next_page?: number;
    prev_page?: number;
  };
}

// File Response
export interface FileResponse {
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
  url: string;
  download_url: string;
  uploaded_at: string;
}

// Health Check Response
export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  environment: string;
  uptime: number;
  services: ServiceHealthStatus;
  memory: MemoryUsage;
  system: SystemInfo;
}

export interface ServiceHealthStatus {
  database: HealthCheckItem;
  redis: HealthCheckItem;
  email_service: HealthCheckItem;
  sms_service: HealthCheckItem;
  file_storage: HealthCheckItem;
}

export interface HealthCheckItem {
  status: 'up' | 'down' | 'degraded';
  response_time_ms?: number;
  last_checked: string;
  error?: string;
  details?: Record<string, any>;
}

export interface MemoryUsage {
  used: number;
  free: number;
  total: number;
  percentage: number;
}

export interface SystemInfo {
  platform: string;
  arch: string;
  node_version: string;
  cpu_count: number;
  load_average: number[];
}

// Analytics Response Types
export interface DashboardResponse {
  overview: DashboardOverview;
  recent_feedback: RecentFeedbackItem[];
  trends: TrendData[];
  alerts: AlertItem[];
  performance_metrics: PerformanceMetrics;
}

export interface DashboardOverview {
  total_feedback: number;
  pending_feedback: number;
  resolved_feedback: number;
  escalated_feedback: number;
  average_rating: number;
  resolution_time_avg_hours: number;
  feedback_trend: 'up' | 'down' | 'stable';
  performance_score: number;
}

export interface RecentFeedbackItem {
  id: string;
  feedback_id: string;
  citizen_name: string;
  service_name?: string;
  rating: number;
  status: string;
  priority: string;
  submitted_at: string;
  assk_center_name: string;
}

export interface TrendData {
  period: string;
  submitted: number;
  resolved: number;
  escalated: number;
  average_rating: number;
}

export interface AlertItem {
  id: string;
  type: 'warning' | 'error' | 'info';
  title: string;
  message: string;
  count?: number;
  created_at: string;
  requires_action: boolean;
  url?: string;
}

export interface PerformanceMetrics {
  resolution_rate: number;
  escalation_rate: number;
  citizen_satisfaction: number;
  response_time_avg_hours: number;
  sla_compliance: number;
  top_issues: TopIssueItem[];
}

export interface TopIssueItem {
  category: string;
  count: number;
  percentage: number;
  trend: 'up' | 'down' | 'stable';
}

// Report Response Types
export interface ReportResponse {
  report_id: string;
  name: string;
  description: string;
  generated_at: string;
  generated_by: string;
  parameters: Record<string, any>;
  format: string;
  file_size: number;
  download_url: string;
  expires_at?: string;
  summary: ReportSummary;
}

export interface ReportSummary {
  total_records: number;
  date_range: {
    from: string;
    to: string;
  };
  key_metrics: Record<string, number>;
  insights: string[];
}

// Search Response Types
export interface SearchResponse<T = any> {
  query: string;
  total: number;
  results: SearchResult<T>[];
  facets?: SearchFacet[];
  suggestions?: string[];
  execution_time_ms: number;
}

export interface SearchResult<T = any> {
  id: string;
  type: string;
  title: string;
  description?: string;
  score: number;
  data: T;
  highlights?: Record<string, string[]>;
}

export interface SearchFacet {
  field: string;
  values: SearchFacetValue[];
}

export interface SearchFacetValue {
  value: string;
  count: number;
  selected?: boolean;
}

// Notification Response Types
export interface NotificationResponse {
  id: string;
  status: 'sent' | 'delivered' | 'failed' | 'pending';
  sent_at?: string;
  delivered_at?: string;
  failed_at?: string;
  error_message?: string;
  external_id?: string;
  delivery_info?: Record<string, any>;
}

// Batch Operation Response
export interface BatchOperationResponse {
  total: number;
  successful: number;
  failed: number;
  results: BatchOperationResult[];
  summary: string;
}

export interface BatchOperationResult {
  index: number;
  success: boolean;
  data?: any;
  error?: {
    code: string;
    message: string;
  };
}

// Export Response Types
export interface ExportResponse {
  export_id: string;
  filename: string;
  format: string;
  status: 'processing' | 'completed' | 'failed';
  progress: number;
  download_url?: string;
  created_at: string;
  expires_at?: string;
  total_records?: number;
  error_message?: string;
}

// Statistics Response Types
export interface StatisticsResponse {
  summary: StatisticsSummary;
  breakdown: Record<string, number>;
  trends: StatisticsTrend[];
  comparisons: StatisticsComparison[];
}

export interface StatisticsSummary {
  total: number;
  change_percentage: number;
  change_direction: 'up' | 'down' | 'stable';
  period: string;
}

export interface StatisticsTrend {
  date: string;
  value: number;
  label?: string;
}

export interface StatisticsComparison {
  label: string;
  current: number;
  previous: number;
  change_percentage: number;
}

// Validation Response Types
export interface ValidationResponse {
  valid: boolean;
  errors?: FieldError[];
  warnings?: FieldWarning[];
}

export interface FieldWarning {
  field: string;
  message: string;
  suggestion?: string;
}

// Generic Response Creators
export const createSuccessResponse = <T>(
  data: T,
  message?: string,
  meta?: ResponseMeta
): SuccessResponse<T> => ({
  success: true,
  timestamp: new Date().toISOString(),
  request_id: generateRequestId(),
  version: '1.0',
  data,
  message,
  meta
});

export const createErrorResponse = (
  code: string,
  message: string,
  details?: any,
  field_errors?: FieldError[]
): ErrorResponse => ({
  success: false,
  timestamp: new Date().toISOString(),
  request_id: generateRequestId(),
  version: '1.0',
  error: {
    code,
    message,
    details,
    field_errors
  }
});

export const createPaginatedResponse = <T>(
  data: T[],
  pagination: PaginatedResponse<T>['pagination'],
  message?: string
): PaginatedResponse<T> => ({
  success: true,
  timestamp: new Date().toISOString(),
  request_id: generateRequestId(),
  version: '1.0',
  data,
  message,
  pagination
});

// Utility function to generate request ID
const generateRequestId = (): string => {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
};