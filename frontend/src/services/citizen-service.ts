// Dedicated client for the public citizen mobile+OTP history flow.
//
// This deliberately does NOT use the shared `apiClient` singleton: that client
// attaches the staff `access_token` and, on a 401, redirects the browser to the
// staff login page. A citizen has no staff account, so we use plain fetch and a
// separate localStorage key for the short-lived citizen session token.

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const CITIZEN_TOKEN_KEY = 'citizen_session_token';

export interface CitizenFeedbackItem {
  id: string;
  feedback_id: string;
  citizen_name?: string;
  citizen_mobile?: string;
  citizen_email?: string;
  rating?: number;
  status?: string;
  priority?: string;
  submitted_at?: string;
  resolved_at?: string;
  comments?: string;
  service_name?: string;
  assk_center_name?: string;
  kiosk_id?: string;
  village_name?: string;
  taluka_name?: string;
  district_name?: string;
  assigned_to_name?: string;
  aging_days?: number;
  resolution_days?: number | null;
}

export interface CitizenHistoryResult {
  data: CitizenFeedbackItem[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

/** Raised when the citizen session token is missing/expired (HTTP 401). */
export class CitizenSessionExpiredError extends Error {
  constructor() {
    super('CITIZEN_SESSION_EXPIRED');
    this.name = 'CitizenSessionExpiredError';
  }
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(CITIZEN_TOKEN_KEY);
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

export const citizenService = {
  getToken,

  clearSession() {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(CITIZEN_TOKEN_KEY);
    }
  },

  hasSession(): boolean {
    return !!getToken();
  },

  async requestOtp(mobile: string): Promise<void> {
    const res = await fetch(`${API_BASE}/citizen/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile }),
    });
    const data = await parseJson(res);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Failed to send verification code');
    }
  },

  async verifyOtp(mobile: string, otp: string): Promise<void> {
    const res = await fetch(`${API_BASE}/citizen/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, otp }),
    });
    const data = await parseJson(res);
    if (!res.ok || !data?.data?.token) {
      throw new Error(data?.error?.message || 'Invalid or expired code');
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CITIZEN_TOKEN_KEY, data.data.token);
    }
  },

  async getFeedbackHistory(page = 1, limit = 20): Promise<CitizenHistoryResult> {
    const token = getToken();
    if (!token) throw new CitizenSessionExpiredError();

    const res = await fetch(
      `${API_BASE}/citizen/feedback-history?page=${page}&limit=${limit}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (res.status === 401) {
      this.clearSession();
      throw new CitizenSessionExpiredError();
    }

    const data = await parseJson(res);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Failed to load feedback history');
    }

    return { data: data.data || [], pagination: data.pagination };
  },
};
