import { apiClient } from './api-client';
import { LoginRequest, LoginResponse, RefreshTokenRequest, RefreshTokenResponse } from '@seva-sanvad/shared';

// Auth service class
class AuthService {
  private readonly baseUrl = '/auth';

  /**
   * Login user with username and password
   */
  async login(username: string, password: string) {
    const request: LoginRequest = {
      username,
      password,
      remember_me: false,
    };

    return await apiClient.post<LoginResponse>(`${this.baseUrl}/login`, request);
  }

  /**
   * Logout current user
   */
  async logout() {
    try {
      await apiClient.post(`${this.baseUrl}/logout`);
    } catch (error) {
      // Logout should work even if API call fails
      console.warn('Logout API call failed:', error);
    }
    
    return { success: true };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string) {
    const request: RefreshTokenRequest = {
      refresh_token: refreshToken,
    };

    return await apiClient.post<RefreshTokenResponse>(`${this.baseUrl}/refresh`, request);
  }

  /**
   * Validate current access token and get user info
   */
  async validateToken() {
    return await apiClient.get(`${this.baseUrl}/me`);
  }

  /**
   * Get current user profile
   */
  async getProfile() {
    return await apiClient.get(`${this.baseUrl}/me`);
  }

  /**
   * Update user profile
   */
  async updateProfile(data: any) {
    return await apiClient.put(`${this.baseUrl}/me`, data);
  }

  /**
   * Change password
   */
  async changePassword(currentPassword: string, newPassword: string) {
    return await apiClient.post(`${this.baseUrl}/change-password`, {
      current_password: currentPassword,
      new_password: newPassword,
    });
  }

  /**
   * Request password reset
   */
  async forgotPassword(username: string) {
    return await apiClient.post(`${this.baseUrl}/forgot-password`, {
      username,
    });
  }

  /**
   * Reset password with token
   */
  async resetPassword(token: string, newPassword: string) {
    return await apiClient.post(`${this.baseUrl}/reset-password`, {
      token,
      new_password: newPassword,
    });
  }

  /**
   * Verify email address
   */
  async verifyEmail(token: string) {
    return await apiClient.post(`${this.baseUrl}/verify-email`, {
      token,
    });
  }

  /**
   * Resend email verification
   */
  async resendEmailVerification() {
    return await apiClient.post(`${this.baseUrl}/resend-verification`);
  }

  /**
   * Setup two-factor authentication
   */
  async setupTwoFactor() {
    return await apiClient.post(`${this.baseUrl}/2fa/setup`);
  }

  /**
   * Verify two-factor authentication
   */
  async verifyTwoFactor(token: string) {
    return await apiClient.post(`${this.baseUrl}/2fa/verify`, {
      token,
    });
  }

  /**
   * Disable two-factor authentication
   */
  async disableTwoFactor(password: string) {
    return await apiClient.post(`${this.baseUrl}/2fa/disable`, {
      password,
    });
  }

  /**
   * Get user sessions
   */
  async getSessions() {
    return await apiClient.get(`${this.baseUrl}/sessions`);
  }

  /**
   * Revoke specific session
   */
  async revokeSession(sessionId: string) {
    return await apiClient.delete(`${this.baseUrl}/sessions/${sessionId}`);
  }

  /**
   * Revoke all other sessions
   */
  async revokeAllOtherSessions() {
    return await apiClient.post(`${this.baseUrl}/sessions/revoke-others`);
  }

  /**
   * Check if username is available
   */
  async checkUsernameAvailability(username: string) {
    return await apiClient.get(`${this.baseUrl}/check-username?username=${encodeURIComponent(username)}`);
  }

  /**
   * Check if email is available
   */
  async checkEmailAvailability(email: string) {
    return await apiClient.get(`${this.baseUrl}/check-email?email=${encodeURIComponent(email)}`);
  }

  /**
   * Get account security status
   */
  async getSecurityStatus() {
    return await apiClient.get(`${this.baseUrl}/security-status`);
  }

  /**
   * Update security settings
   */
  async updateSecuritySettings(settings: {
    enable_2fa?: boolean;
    enable_email_notifications?: boolean;
    enable_sms_notifications?: boolean;
    login_notification?: boolean;
  }) {
    return await apiClient.put(`${this.baseUrl}/security-settings`, settings);
  }

  /**
   * Get audit log for current user
   */
  async getAuditLog(page: number = 1, limit: number = 20) {
    return await apiClient.get(`${this.baseUrl}/audit-log?page=${page}&limit=${limit}`);
  }

  /**
   * Export user data (GDPR compliance)
   */
  async exportUserData() {
    return await apiClient.post(`${this.baseUrl}/export-data`);
  }

  /**
   * Delete user account
   */
  async deleteAccount(password: string, reason?: string) {
    return await apiClient.post(`${this.baseUrl}/delete-account`, {
      password,
      reason,
    });
  }
}

// Export singleton instance
export const authService = new AuthService();