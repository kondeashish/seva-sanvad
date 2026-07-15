import { apiClient } from './api-client';

export interface FeedbackSubmission {
  citizen_name: string;
  citizen_mobile: string;
  citizen_email?: string;
  assk_center_id: string;
  has_availed_service: boolean;
  service_name?: string;
  application_id?: string;
  information_provided_properly?: boolean;
  rate_chart_displayed?: boolean;
  excess_fee_charged?: boolean;
  receipt_provided?: boolean;
  service_satisfaction?: boolean;
  rating: number;
  comments?: string;
  wants_escalation?: boolean;
  submission_method?: string;
  responses?: Array<{ question_id: string; response_value: string }>;
}

export interface FeedbackFilters {
  page?: number;
  limit?: number;
  status?: string[];
  rating?: number[];
  search?: string;
  search_query?: string;
  kiosk_id?: string;
  vle_name?: string;
  village_name?: string;
  service_name?: string;
  taluka_id?: string;
  rating_band?: 'low' | 'high';
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export const feedbackService = {
  async submit(data: FeedbackSubmission, files?: File[]) {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
      }
    });
    files?.forEach((file) => formData.append('attachments', file));
    return apiClient.uploadFile('/feedback', formData);
  },

  async list(filters: FeedbackFilters = {}) {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const searchValue = filters.search ?? filters.search_query;
    if (searchValue) params.set('search', searchValue);
    if (filters.kiosk_id) params.set('kiosk_id', filters.kiosk_id);
    if (filters.vle_name) params.set('vle_name', filters.vle_name);
    if (filters.village_name) params.set('village_name', filters.village_name);
    if (filters.service_name) params.set('service_name', filters.service_name);
    if (filters.taluka_id) params.set('taluka_id', filters.taluka_id);
    if (filters.rating_band) params.set('rating_band', filters.rating_band);
    if (filters.sort_by) params.set('sort_by', filters.sort_by);
    if (filters.sort_order) params.set('sort_order', filters.sort_order);
    filters.status?.forEach((s) => params.append('status', s));
    filters.rating?.forEach((r) => params.append('rating', String(r)));
    return apiClient.get(`/feedback?${params.toString()}`);
  },

  async getById(id: string) {
    return apiClient.get(`/feedback/${id}`);
  },

  async track(feedbackId: string) {
    return apiClient.get(`/feedback/track/${feedbackId}`);
  },

  async update(id: string, data: Record<string, unknown>) {
    return apiClient.put(`/feedback/${id}`, data);
  },

  async addAction(id: string, data: Record<string, unknown>, file?: File) {
    if (file) {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.append(key, String(value));
      });
      formData.append('evidence', file);
      return apiClient.uploadFile(`/feedback/${id}/actions`, formData);
    }
    return apiClient.post(`/feedback/${id}/actions`, data);
  },

  async getStats(dateFrom?: string, dateTo?: string) {
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    return apiClient.get(`/feedback/stats?${params.toString()}`);
  },
};
