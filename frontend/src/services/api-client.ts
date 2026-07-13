import axios, { AxiosInstance, AxiosProgressEvent, AxiosRequestConfig, AxiosResponse } from 'axios';
import { toast } from 'sonner';
import { getLocaleAwarePath, redirectToLocalePath } from '@/lib/locale-path';

// API Response types
interface ApiSuccessResponse<T = any> {
  success: true;
  data: T;
  message?: string;
  meta?: {
    timestamp: string;
    request_id: string;
    version: string;
  };
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
    field_errors?: Array<{
      field: string;
      code: string;
      message: string;
      value?: any;
    }>;
  };
  meta?: {
    timestamp: string;
    request_id: string;
    version: string;
  };
}

type ApiResponse<T = any> = ApiSuccessResponse<T> | ApiErrorResponse;

// API Client class
class ApiClient {
  private client: AxiosInstance;
  private refreshPromise: Promise<string> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL || '/api/v1',
      timeout: 30000,
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    });

    this.setupInterceptors();
  }

  /**
   * Setup request and response interceptors
   */
  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add auth token
        const token = this.getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // Add request ID for tracking
        const requestId = this.generateRequestId();
        config.headers['X-Request-ID'] = requestId;

        // Add user agent
        if (typeof window !== 'undefined') {
          config.headers['X-User-Agent'] = navigator.userAgent;
        }

        // Add language preference
        const language = localStorage.getItem('preferred-locale') || 'en';
        config.headers['Accept-Language'] = language;

        // Log request in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`, {
            headers: config.headers,
            data: config.data,
          });
        }

        return config;
      },
      (error) => {
        console.error('Request interceptor error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response: AxiosResponse<ApiResponse>) => {
        // Log response in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`API Response: ${response.config.method?.toUpperCase()} ${response.config.url}`, {
            status: response.status,
            data: response.data,
          });
        }

        return response;
      },
      async (error) => {
        const originalRequest = error.config;

        // Handle network errors
        if (!error.response) {
          console.error('Network error:', error);
          toast.error('Network error. Please check your internet connection.');
          return Promise.reject(error);
        }

        // Log error in development
        if (process.env.NODE_ENV === 'development') {
          console.error(`API Error: ${error.response.status}`, {
            url: error.config?.url,
            method: error.config?.method,
            response: error.response.data,
          });
        }

        // Handle 401 Unauthorized - token expired
        if (error.response.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            const newToken = await this.refreshToken();
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return this.client(originalRequest);
          } catch (refreshError) {
            // Refresh failed, redirect to login
            this.handleAuthFailure();
            return Promise.reject(refreshError);
          }
        }

        // Handle 403 Forbidden
        if (error.response.status === 403) {
          toast.error('Access denied. You do not have permission to perform this action.');
        }

        // Handle 429 Too Many Requests
        if (error.response.status === 429) {
          const retryAfter = error.response.headers['retry-after'];
          toast.error(`Too many requests. Please try again ${retryAfter ? `in ${retryAfter} seconds` : 'later'}.`);
        }

        // Handle 500+ Server Errors
        if (error.response.status >= 500) {
          toast.error('Server error. Please try again later or contact support.');
        }

        return Promise.reject(error);
      }
    );
  }

  /**
   * Get stored auth token
   */
  private getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('access_token');
  }

  /**
   * Get stored refresh token
   */
  private getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('refresh_token');
  }

  /**
   * Generate request ID for tracking
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  /**
   * Refresh access token
   */
  private async refreshToken(): Promise<string> {
    // Prevent multiple simultaneous refresh attempts
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = new Promise(async (resolve, reject) => {
      try {
        const refreshToken = this.getRefreshToken();
        const response = await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL || '/api/v1'}/auth/refresh`,
          refreshToken ? { refreshToken, refresh_token: refreshToken } : {},
          { 
            timeout: 10000,
            withCredentials: true,
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );

        if (response.data.success) {
          const tokenPayload = response.data.data ?? response.data;
          const newToken = tokenPayload.access_token ?? tokenPayload.accessToken;
          if (!newToken) {
            throw new Error('No access token in refresh response');
          }
          localStorage.setItem('access_token', newToken);
          resolve(newToken);
        } else {
          throw new Error(response.data.error?.message || 'Token refresh failed');
        }
      } catch (error) {
        console.error('Token refresh failed:', error);
        reject(error);
      } finally {
        this.refreshPromise = null;
      }
    });

    return this.refreshPromise;
  }

  /**
   * Handle authentication failure
   */
  private handleAuthFailure() {
    // Clear stored tokens
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');

    // Redirect to login page with locale awareness (skip during locale switch)
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const isAuthPage = path.includes('/auth/login') || path.includes('/auth/register');
      const isPublicFeedback = path.includes('/feedback/submit') || path.includes('/feedback/track');
      if (!isAuthPage && !isPublicFeedback) {
        redirectToLocalePath('/auth/login');
      }
    }
  }

  /**
   * GET request
   */
  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.get<ApiResponse<T>>(url, config);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        return error.response.data;
      }
      
      // Network or other errors
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: 'Network error occurred',
          details: error.message,
        },
      };
    }
  }

  /**
   * POST request
   */
  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.post<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        return error.response.data;
      }
      
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: 'Network error occurred',
          details: error.message,
        },
      };
    }
  }

  /**
   * PUT request
   */
  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.put<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        return error.response.data;
      }
      
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: 'Network error occurred',
          details: error.message,
        },
      };
    }
  }

  /**
   * PATCH request
   */
  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.patch<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        return error.response.data;
      }
      
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: 'Network error occurred',
          details: error.message,
        },
      };
    }
  }

  /**
   * DELETE request
   */
  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.delete<ApiResponse<T>>(url, config);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        return error.response.data;
      }
      
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: 'Network error occurred',
          details: error.message,
        },
      };
    }
  }

  /**
   * Upload file
   */
  async uploadFile<T = any>(
    url: string,
    fileOrFormData: File | FormData,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    try {
      const formData =
        fileOrFormData instanceof FormData
          ? fileOrFormData
          : (() => {
              const fd = new FormData();
              fd.append('file', fileOrFormData);
              return fd;
            })();

      const requestConfig: AxiosRequestConfig = {
        ...config,
        headers: {
          'Content-Type': 'multipart/form-data',
          ...config?.headers,
        },
      };

      const response = await this.client.post<ApiResponse<T>>(url, formData, requestConfig);

      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        return error.response.data;
      }
      
      return {
        success: false,
        error: {
          code: 'UPLOAD_ERROR',
          message: 'File upload failed',
          details: error.message,
        },
      };
    }
  }

  /**
   * Download file
   */
  async downloadFile(url: string, filename?: string): Promise<boolean> {
    try {
      const response = await this.client.get(url, {
        responseType: 'blob',
      });

      const blob = new Blob([response.data]);
      const downloadUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.URL.revokeObjectURL(downloadUrl);
      return true;
    } catch (error) {
      console.error('File download failed:', error);
      return false;
    }
  }

  /**
   * Download a file from a POST endpoint that returns a binary blob
   * (e.g. a server-built ZIP whose inputs are sent in the request body).
   */
  async postDownloadFile(url: string, data: any, filename?: string): Promise<boolean> {
    try {
      const response = await this.client.post(url, data, {
        responseType: 'blob',
      });

      const blob = new Blob([response.data]);
      const downloadUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.URL.revokeObjectURL(downloadUrl);
      return true;
    } catch (error) {
      console.error('File download failed:', error);
      return false;
    }
  }

  /**
   * Check if response is successful
   */
  isSuccess<T>(response: ApiResponse<T>): response is ApiSuccessResponse<T> {
    return response.success === true;
  }

  /**
   * Get error message from response
   */
  getErrorMessage(response: ApiResponse): string {
    if (this.isSuccess(response)) {
      return '';
    }
    
    return response.error.message || 'An error occurred';
  }

  /**
   * Get field errors from response
   */
  getFieldErrors(response: ApiResponse): Record<string, string> {
    if (this.isSuccess(response) || !response.error.field_errors) {
      return {};
    }
    
    return response.error.field_errors.reduce((acc, error) => {
      acc[error.field] = error.message;
      return acc;
    }, {} as Record<string, string>);
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

// Export types
export type { ApiResponse, ApiSuccessResponse, ApiErrorResponse };