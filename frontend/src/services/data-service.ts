import { apiClient } from './api-client';

export const dashboardService = {
  async getDashboard() {
    return apiClient.get('/dashboard');
  },

  async getChartStats(params?: Record<string, string>) {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return apiClient.get(`/dashboard/stats${qs}`);
  },
};

export const asskService = {
  async listCenters(params?: Record<string, string>) {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return apiClient.get(`/assk${qs}`);
  },

  async getByKiosk(kioskId: string) {
    return apiClient.get(`/assk/kiosk/${kioskId}`);
  },

  async createCenter(data: Record<string, unknown>) {
    return apiClient.post('/assk', data);
  },

  async updateCenter(id: string, data: Record<string, unknown>) {
    return apiClient.put(`/assk/${id}`, data);
  },

  async activateCenter(id: string, active: boolean) {
    return apiClient.post(`/assk/${id}/activate`, { active });
  },
};

export const qrService = {
  async generate(centerId: string, format: 'png' | 'base64' = 'png') {
    return apiClient.post('/qr/generate', { center_id: centerId, format });
  },

  async generateBulk(centerIds: string[], format: 'png' | 'base64' = 'base64') {
    return apiClient.post('/qr/generate-bulk', { center_ids: centerIds, format });
  },

  async downloadZip(centerIds: string[]) {
    return apiClient.postDownloadFile(
      '/qr/download-zip',
      { center_ids: centerIds },
      'seva-sanvad-qr-codes.zip'
    );
  },

  async resolve(qrData: string) {
    return apiClient.post('/qr/resolve', { qr_data: qrData });
  },

  async downloadForCenter(centerId: string) {
    return apiClient.get(`/qr/center/${centerId}`);
  },
};

export const adminService = {
  async getOverview() {
    return apiClient.get('/admin/overview');
  },

  async createDistrict(data: { name: string; name_mr?: string; code: string }) {
    return apiClient.post('/admin/districts', data);
  },

  async updateDistrict(id: string, data: Record<string, unknown>) {
    return apiClient.put(`/admin/districts/${id}`, data);
  },

  async deleteDistrict(id: string) {
    return apiClient.delete(`/admin/districts/${id}`);
  },

  async listDistricts(search?: string) {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return apiClient.get(`/admin/districts${qs}`);
  },

  async listTalukas(districtId?: string, search?: string) {
    const params = new URLSearchParams();
    if (districtId) params.set('district_id', districtId);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiClient.get(`/admin/talukas${qs}`);
  },

  async listVillages(talukaId?: string, search?: string) {
    const params = new URLSearchParams();
    if (talukaId) params.set('taluka_id', talukaId);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiClient.get(`/admin/villages${qs}`);
  },

  async listQuestions() {
    return apiClient.get('/admin/questions');
  },

  async createQuestion(data: Record<string, unknown>) {
    return apiClient.post('/admin/questions', data);
  },

  async updateQuestion(id: string, data: Record<string, unknown>) {
    return apiClient.put(`/admin/questions/${id}`, data);
  },

  async deleteQuestion(id: string) {
    return apiClient.delete(`/admin/questions/${id}`);
  },

  async listServices() {
    return apiClient.get('/admin/services');
  },

  async createTaluka(data: Record<string, unknown>) {
    return apiClient.post('/admin/talukas', data);
  },

  async updateTaluka(id: string, data: Record<string, unknown>) {
    return apiClient.put(`/admin/talukas/${id}`, data);
  },

  async deleteTaluka(id: string) {
    return apiClient.delete(`/admin/talukas/${id}`);
  },

  async createVillage(data: Record<string, unknown>) {
    return apiClient.post('/admin/villages', data);
  },

  async updateVillage(id: string, data: Record<string, unknown>) {
    return apiClient.put(`/admin/villages/${id}`, data);
  },

  async deleteVillage(id: string) {
    return apiClient.delete(`/admin/villages/${id}`);
  },

  async createVle(data: Record<string, unknown>) {
    return apiClient.post('/admin/vle', data);
  },

  async verifyFeedback(data: Record<string, unknown>) {
    return apiClient.post('/admin/verify-feedback', data);
  },

  async downloadBackup(): Promise<boolean> {
    const stamp = new Date().toISOString().replace(/:/g, '-').slice(0, 16);
    return apiClient.downloadFile('/admin/backup', `seva-sanvad-backup-${stamp}.sql`);
  },
};

export type ReportType = 'feedback' | 'sla' | 'performance';
export type ReportFormat = 'csv' | 'xlsx' | 'pdf';

export const reportService = {
  async getAnalytics(params?: Record<string, string>) {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return apiClient.get(`/reports/analytics${qs}`);
  },

  async getSlaCompliance(params?: Record<string, string>) {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return apiClient.get(`/reports/sla-compliance${qs}`);
  },

  async exportReport(type: ReportType, format: ReportFormat, params?: Record<string, string>): Promise<boolean> {
    const search = new URLSearchParams({ ...(params ?? {}), type, format });
    const filename = `${type}-report-${new Date().toISOString().slice(0, 10)}.${format}`;
    return apiClient.downloadFile(`/reports/export?${search.toString()}`, filename);
  },
};

export const escalationService = {
  async list(page = 1) {
    return apiClient.get(`/escalations?page=${page}`);
  },

  async getOverdue() {
    return apiClient.get('/escalations/overdue');
  },

  async create(data: Record<string, unknown>) {
    return apiClient.post('/escalations', data);
  },

  async remind(feedbackId: string) {
    return apiClient.post(`/escalations/remind/${feedbackId}`, {});
  },
};

export const userManagementService = {
  async listUsers(params?: Record<string, string>) {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return apiClient.get(`/users${qs}`);
  },

  async createUser(data: Record<string, unknown>) {
    return apiClient.post('/users', data);
  },

  async updateUser(id: string, data: Record<string, unknown>) {
    return apiClient.put(`/users/${id}`, data);
  },

  async bulkOperation(data: Record<string, unknown>) {
    return apiClient.post('/users/bulk-operation', data);
  },
};
