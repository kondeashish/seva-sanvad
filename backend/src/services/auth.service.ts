import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { Pool, PoolClient } from 'pg';
import { config } from '../config/config';
import { logger } from '../utils/logger';

export interface User {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: string;
  status: string;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  department?: string;
  designation?: string;
  is_email_verified: boolean;
  is_mobile_verified: boolean;
  two_factor_enabled: boolean;
  last_login_at?: Date;
  login_count: number;
  preferences: any;
  language: string;
  profile_image?: string;
}

export interface LoginCredentials {
  username: string; // Can be email or username
  password: string;
  rememberMe?: boolean;
  deviceInfo?: {
    userAgent: string;
    ipAddress: string;
    deviceType: string;
    location?: any;
  };
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

export interface SessionData {
  id: string;
  user_id: string;
  session_token: string;
  refresh_token: string;
  expires_at: Date;
  device_info: any;
  ip_address: string;
  user_agent: string;
  status: string;
}

export class AuthService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  /**
   * Login user with username/email and password
   */
  async login(credentials: LoginCredentials): Promise<AuthTokens> {
    const client = await this.db.connect();
    
    try {
      // Since the database only has email field, we'll treat username as email
      // In the future, we could add a username field or implement username-to-email mapping
      const userResult = await client.query(
        `SELECT * FROM users 
         WHERE email = $1 AND status = 'active'`,
        [credentials.username]
      );

      if (userResult.rows.length === 0) {
        throw new Error('Invalid username/email or password');
      }

      const userRow = userResult.rows[0];
      
      // Check if account is locked
      if (userRow.locked_until && new Date(userRow.locked_until) > new Date()) {
        const unlockTime = new Date(userRow.locked_until).toLocaleString();
        throw new Error(`Account is locked until ${unlockTime}`);
      }

      // Check if account is suspended
      if (userRow.status === 'suspended') {
        throw new Error('Account is suspended. Please contact administrator.');
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(credentials.password, userRow.password_hash);
      
      if (!isValidPassword) {
        // Increment failed login attempts
        const failedAttempts = (userRow.failed_login_attempts || 0) + 1;
        const lockDuration = this.calculateLockDuration(failedAttempts);
        
        await client.query(
          `UPDATE users 
           SET failed_login_attempts = $1, 
               locked_until = CASE 
                 WHEN $1 >= 5 THEN NOW() + INTERVAL '${lockDuration} minutes'
                 ELSE NULL 
               END
           WHERE id = $2`,
          [failedAttempts, userRow.id]
        );

        logger.warn('Failed login attempt', { 
          username: credentials.username, 
          attempts: failedAttempts,
          ipAddress: credentials.deviceInfo?.ipAddress
        });

        throw new Error('Invalid username/email or password');
      }

      // Check if account needs activation
      if (userRow.status === 'pending') {
        throw new Error('Account is pending activation. Please contact administrator.');
      }

      const user = this.mapUserFromRow(userRow);

      // Reset failed login attempts and update login info
      await client.query(
        `UPDATE users 
         SET failed_login_attempts = 0, 
             locked_until = NULL, 
             last_login_at = NOW(), 
             login_count = login_count + 1,
             status = CASE WHEN status = 'pending' THEN 'active' ELSE status END
         WHERE id = $1`,
        [user.id]
      );

      // Generate tokens and session
      const tokens = await this.generateTokens(user, client, credentials.deviceInfo);

      logger.info('User logged in successfully', { 
        userId: user.id, 
        email: user.email,
        ipAddress: credentials.deviceInfo?.ipAddress
      });

      return tokens;

    } finally {
      client.release();
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string, deviceInfo?: any): Promise<AuthTokens> {
    const client = await this.db.connect();
    
    try {
      // Verify refresh token
      const sessionResult = await client.query(
        `SELECT s.*, u.* FROM user_sessions s
         JOIN users u ON s.user_id = u.id
         WHERE s.refresh_token = $1 AND s.is_active = true AND s.expires_at > NOW()`,
        [refreshToken]
      );

      if (sessionResult.rows.length === 0) {
        throw new Error('Invalid or expired refresh token');
      }

      const sessionRow = sessionResult.rows[0];
      const user = this.mapUserFromRow(sessionRow);

      // Check user status
      if (user.status !== 'active') {
        throw new Error('User account is not active');
      }

      // Update session last used
      await client.query(
        'UPDATE user_sessions SET last_used_at = NOW() WHERE id = $1',
        [sessionRow.id]
      );

      // Generate new tokens
      const tokens = await this.generateTokens(user, client, deviceInfo, sessionRow.id);

      logger.info('Token refreshed successfully', { userId: user.id });

      return tokens;

    } finally {
      client.release();
    }
  }

  /**
   * Logout user (invalidate session)
   */
  async logout(sessionToken: string): Promise<void> {
    const client = await this.db.connect();
    
    try {
      await client.query(
        'UPDATE user_sessions SET is_active = false WHERE session_token = $1',
        [sessionToken]
      );

      logger.info('User logged out successfully');

    } finally {
      client.release();
    }
  }

  /**
   * Logout all sessions for a user
   */
  async logoutAllSessions(userId: string): Promise<void> {
    const client = await this.db.connect();
    
    try {
      await client.query(
        'UPDATE user_sessions SET is_active = false WHERE user_id = $1',
        [userId]
      );

      logger.info('All sessions logged out', { userId });

    } finally {
      client.release();
    }
  }

  /**
   * Verify JWT token and get user
   */
  async verifyToken(token: string): Promise<User> {
    try {
      const decoded = jwt.verify(token, config.jwt.accessSecret) as any;
      
      const userResult = await this.db.query(
        'SELECT * FROM users WHERE id = $1 AND status = \'active\'',
        [decoded.userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      return this.mapUserFromRow(userResult.rows[0]);

    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid token');
      }
      throw error;
    }
  }

  /**
   * Change user password
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const client = await this.db.connect();
    
    try {
      // Get current user
      const userResult = await client.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      // Verify current password
      const isValidPassword = await bcrypt.compare(currentPassword, userResult.rows[0].password_hash);
      if (!isValidPassword) {
        throw new Error('Current password is incorrect');
      }

      // Hash new password
      const hashedPassword = await this.hashPassword(newPassword);

      // Update password
      await client.query(
        `UPDATE users 
         SET password_hash = $1, 
             last_password_change = NOW(),
             must_change_password = false
         WHERE id = $2`,
        [hashedPassword, userId]
      );

      logger.info('Password changed successfully', { userId });

    } finally {
      client.release();
    }
  }

  /**
   * Reset password request
   */
  async requestPasswordReset(email: string): Promise<void> {
    const client = await this.db.connect();
    
    try {
      // Check if user exists
      const userResult = await client.query(
        'SELECT id, name FROM users WHERE email = $1 AND status = \'active\'',
        [email]
      );

      if (userResult.rows.length === 0) {
        // Don't reveal if email exists
        return;
      }

      const user = userResult.rows[0];

      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString('hex');

      // Store reset token
      await client.query(
        `INSERT INTO password_resets (user_id, token, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
        [user.id, resetToken]
      );

      // Send reset email (in background)
      this.sendPasswordResetEmail(email, user.name, resetToken).catch(err => {
        logger.error('Failed to send password reset email:', err);
      });

      logger.info('Password reset requested', { userId: user.id, email });

    } finally {
      client.release();
    }
  }

  /**
   * Reset password with token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');

      // Verify reset token
      const tokenResult = await client.query(
        `SELECT pr.*, u.id as user_id FROM password_resets pr
         JOIN users u ON pr.user_id = u.id
         WHERE pr.token = $1 AND pr.expires_at > NOW() AND pr.used_at IS NULL`,
        [token]
      );

      if (tokenResult.rows.length === 0) {
        throw new Error('Invalid or expired reset token');
      }

      const resetRecord = tokenResult.rows[0];

      // Hash new password
      const hashedPassword = await this.hashPassword(newPassword);

      // Update user password
      await client.query(
        `UPDATE users 
         SET password_hash = $1, 
             last_password_change = NOW(),
             failed_login_attempts = 0,
             locked_until = NULL
         WHERE id = $2`,
        [hashedPassword, resetRecord.user_id]
      );

      // Mark token as used
      await client.query(
        'UPDATE password_resets SET used_at = NOW() WHERE id = $1',
        [resetRecord.id]
      );

      await client.query('COMMIT');

      logger.info('Password reset successfully', { userId: resetRecord.user_id });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Verify email address
   */
  async verifyEmail(token: string): Promise<void> {
    const client = await this.db.connect();
    
    try {
      const result = await client.query(
        `UPDATE users 
         SET is_email_verified = true, 
             email_verification_token = NULL,
             email_verification_expires = NULL
         WHERE email_verification_token = $1 
           AND email_verification_expires > NOW()
         RETURNING id, email`,
        [token]
      );

      if (result.rows.length === 0) {
        throw new Error('Invalid or expired verification token');
      }

      logger.info('Email verified successfully', { 
        userId: result.rows[0].id, 
        email: result.rows[0].email 
      });

    } finally {
      client.release();
    }
  }

  /**
   * Verify mobile number
   */
  async verifyMobile(mobile: string, otp: string): Promise<void> {
    const client = await this.db.connect();
    
    try {
      const result = await client.query(
        `UPDATE users 
         SET is_mobile_verified = true, 
             mobile_verification_token = NULL,
             mobile_verification_expires = NULL
         WHERE mobile = $1 
           AND mobile_verification_token = $2 
           AND mobile_verification_expires > NOW()
         RETURNING id, mobile`,
        [mobile, otp]
      );

      if (result.rows.length === 0) {
        throw new Error('Invalid or expired OTP');
      }

      logger.info('Mobile verified successfully', { 
        userId: result.rows[0].id, 
        mobile: result.rows[0].mobile 
      });

    } finally {
      client.release();
    }
  }

  /**
   * Get user sessions
   */
  async getUserSessions(userId: string): Promise<SessionData[]> {
    const result = await this.db.query(
      `SELECT * FROM user_sessions 
       WHERE user_id = $1 AND is_active = true 
       ORDER BY last_used_at DESC`,
      [userId]
    );

    return result.rows.map(row => ({
      id: row.id,
      user_id: row.user_id,
      session_token: row.session_token,
      refresh_token: row.refresh_token,
      expires_at: row.expires_at,
      device_info: row.device_info,
      ip_address: row.ip_address,
      user_agent: row.user_agent,
      is_active: row.is_active,
      status: row.is_active ? 'active' : 'inactive'
    }));
  }

  /**
   * Revoke specific session
   */
  async revokeSession(userId: string, sessionId: string): Promise<void> {
    await this.db.query(
      'UPDATE user_sessions SET is_active = false WHERE id = $1 AND user_id = $2',
      [sessionId, userId]
    );

    logger.info('Session revoked', { userId, sessionId });
  }

  // ========================================
  // PRIVATE HELPER METHODS
  // ========================================

  private async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
  }

  private async generateTokens(
    user: User, 
    client: PoolClient, 
    deviceInfo?: any,
    existingSessionId?: string
  ): Promise<AuthTokens> {
    const tokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role
    };

    const accessToken = jwt.sign(
      tokenPayload,
      config.jwt.accessSecret,
      { 
        expiresIn: config.jwt.accessExpiresIn,
        algorithm: 'HS256'
      } as jwt.SignOptions
    );

    const refreshToken = jwt.sign(
      { ...tokenPayload, type: 'refresh' },
      config.jwt.refreshSecret,
      { 
        expiresIn: config.jwt.refreshExpiresIn,
        algorithm: 'HS256'
      } as jwt.SignOptions
    );

    const sessionToken = uuidv4();

    // Create or update session
    if (existingSessionId) {
      await client.query(
        `UPDATE user_sessions 
         SET session_token = $1, refresh_token = $2, 
             expires_at = NOW() + INTERVAL '${config.jwt.refreshExpiresIn}',
             last_used_at = NOW()
         WHERE id = $3`,
        [sessionToken, refreshToken, existingSessionId]
      );
    } else {
      await client.query(
        `INSERT INTO user_sessions (
          user_id, session_token, refresh_token, 
          device_info, ip_address, user_agent,
          expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW() + INTERVAL '${config.jwt.refreshExpiresIn}')`,
        [
          user.id,
          sessionToken,
          refreshToken,
          deviceInfo || {},
          deviceInfo?.ipAddress,
          deviceInfo?.userAgent
        ]
      );
    }

    return {
      accessToken,
      refreshToken,
      expiresIn: this.parseTokenExpiry(config.jwt.accessExpiresIn),
      user
    };
  }

  private mapUserFromRow(row: any): User {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      mobile: row.mobile,
      role: row.role,
      status: row.status,
      district_id: row.district_id,
      taluka_id: row.taluka_id,
      assk_center_id: row.assk_center_id,
      department: row.department,
      designation: row.designation,
      is_email_verified: row.is_email_verified,
      is_mobile_verified: row.is_mobile_verified,
      two_factor_enabled: row.two_factor_enabled,
      last_login_at: row.last_login_at,
      login_count: row.login_count,
      preferences: row.preferences || {},
      language: row.language,
      profile_image: row.profile_image
    };
  }

  private calculateLockDuration(attempts: number): number {
    // Exponential backoff: 5 min, 15 min, 30 min, 60 min, 120 min
    const durations = [5, 15, 30, 60, 120];
    const index = Math.min(attempts - 5, durations.length - 1);
    return durations[index] || 120;
  }

  private parseTokenExpiry(expiry: string): number {
    // Convert expiry string like '15m', '1h', '7d' to seconds
    const unit = expiry.slice(-1);
    const value = parseInt(expiry.slice(0, -1));
    
    switch (unit) {
      case 'm': return value * 60;
      case 'h': return value * 3600;
      case 'd': return value * 86400;
      default: return 900; // 15 minutes default
    }
  }

  private async sendVerificationEmail(email: string, token: string): Promise<void> {
    // TODO: Implement email service integration
    logger.info('Verification email sent', { email, token });
  }

  private async sendVerificationSMS(mobile: string, otp: string): Promise<void> {
    // TODO: Implement SMS service integration
    logger.info('Verification SMS sent', { mobile, otp });
  }

  private async sendPasswordResetEmail(email: string, name: string, token: string): Promise<void> {
    // TODO: Implement email service integration
    logger.info('Password reset email sent', { email, name, token });
  }
}