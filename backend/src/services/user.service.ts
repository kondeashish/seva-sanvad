import { Pool, PoolClient } from 'pg';
import bcrypt from 'bcryptjs';
import { executeTransaction } from '../config/database';
import { logger } from '../utils/logger';

export interface UserFilter {
  status?: string[];
  role?: string[];
  department?: string[];
  district_id?: string[];
  taluka_id?: string[];
  search_query?: string;
  is_verified?: boolean;
  has_two_factor?: boolean;
  created_date_range?: { start: Date; end: Date };
  last_login_range?: { start: Date; end: Date };
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface UserCreate {
  name: string;
  email: string;
  mobile: string;
  password?: string;
  role: string;
  department?: string;
  designation?: string;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  status?: string;
  language?: string;
  created_by: string;
}

export interface UserUpdate {
  name?: string;
  email?: string;
  mobile?: string;
  role?: string;
  department?: string;
  designation?: string;
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  status?: string;
  language?: string;
  profile_image?: string;
  preferences?: any;
  updated_by: string;
}

export interface BulkOperation {
  type: 'activate' | 'deactivate' | 'delete' | 'update_role' | 'update_permissions';
  user_ids: string[];
  parameters?: any;
  created_by: string;
}

export interface UserAnalytics {
  total_users: number;
  active_users: number;
  new_users_this_month: number;
  users_by_role: { [key: string]: number };
  users_by_district: { [key: string]: number };
  users_by_status: { [key: string]: number };
  login_activity: Array<{ date: string; count: number }>;
  top_performers: any[];
  security_alerts: number;
  verification_stats: {
    email_verified: number;
    mobile_verified: number;
    two_factor_enabled: number;
  };
}

export interface UserPermission {
  id: string;
  name: string;
  description: string;
  module: string;
  action: string;
  resource?: string;
  granted_at: Date;
  granted_by: string;
  expires_at?: Date;
}

export interface UserGroup {
  id: string;
  name: string;
  description: string;
  is_system: boolean;
  member_count: number;
  permissions: UserPermission[];
}

export class UserService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  /**
   * Get users list with filters and pagination
   */
  async getUsers(filters: UserFilter, requestorRole?: string): Promise<any> {
    const client = await this.db.connect();
    
    try {
      const page = filters.page || 1;
      const limit = Math.min(filters.limit || 20, 100);
      const offset = (page - 1) * limit;

      let whereConditions = ['u.is_active = true'];
      let params: any[] = [];
      let paramIndex = 1;

      // Apply filters
      if (filters.status?.length) {
        whereConditions.push(`u.status = ANY($${paramIndex})`);
        params.push(filters.status);
        paramIndex++;
      }

      if (filters.role?.length) {
        whereConditions.push(`u.role = ANY($${paramIndex})`);
        params.push(filters.role);
        paramIndex++;
      }

      if (filters.department?.length) {
        whereConditions.push(`u.department = ANY($${paramIndex})`);
        params.push(filters.department);
        paramIndex++;
      }

      if (filters.district_id?.length) {
        whereConditions.push(`u.district_id = ANY($${paramIndex})`);
        params.push(filters.district_id);
        paramIndex++;
      }

      if (filters.search_query) {
        whereConditions.push(`(
          u.name ILIKE $${paramIndex} OR 
          u.email ILIKE $${paramIndex} OR 
          u.mobile ILIKE $${paramIndex} OR
          u.department ILIKE $${paramIndex} OR
          u.designation ILIKE $${paramIndex}
        )`);
        params.push(`%${filters.search_query}%`);
        paramIndex++;
      }

      if (filters.is_verified !== undefined) {
        if (filters.is_verified) {
          whereConditions.push('u.is_email_verified = true AND u.is_mobile_verified = true');
        } else {
          whereConditions.push('(u.is_email_verified = false OR u.is_mobile_verified = false)');
        }
      }

      if (filters.has_two_factor !== undefined) {
        whereConditions.push(`u.two_factor_enabled = $${paramIndex}`);
        params.push(filters.has_two_factor);
        paramIndex++;
      }

      if (filters.created_date_range) {
        whereConditions.push(`u.created_at BETWEEN $${paramIndex} AND $${paramIndex + 1}`);
        params.push(filters.created_date_range.start, filters.created_date_range.end);
        paramIndex += 2;
      }

      if (filters.last_login_range) {
        whereConditions.push(`u.last_login_at BETWEEN $${paramIndex} AND $${paramIndex + 1}`);
        params.push(filters.last_login_range.start, filters.last_login_range.end);
        paramIndex += 2;
      }

      // Build ORDER BY clause
      const sortBy = filters.sort_by || 'created_at';
      const sortOrder = filters.sort_order || 'desc';
      const orderBy = `ORDER BY u.${sortBy} ${sortOrder.toUpperCase()}`;

      // Main query
      const query = `
        SELECT 
          u.id, u.name, u.email, u.mobile, u.role, u.status,
          u.department, u.designation, u.profile_image,
          u.district_id, u.taluka_id, u.assk_center_id,
          u.is_email_verified, u.is_mobile_verified, u.two_factor_enabled,
          u.last_login_at, u.login_count, u.created_at, u.updated_at,
          u.failed_login_attempts, u.locked_until, u.last_activity_at,
          d.name as district_name,
          t.name as taluka_name,
          ac.name as assk_center_name,
          creator.name as created_by_name,
          (SELECT COUNT(*) FROM feedback f WHERE f.assigned_to = u.id) as feedback_count,
          (SELECT COUNT(*) FROM files f WHERE f.uploaded_by = u.id) as documents_uploaded,
          CASE 
            WHEN u.role = 'VLE' AND u.assk_center_id IS NOT NULL THEN 
              (SELECT AVG(rating)::numeric(3,2) FROM feedback WHERE assk_center_id = u.assk_center_id)
            WHEN u.role IN ('TAHSILDAR', 'SDO', 'COLLECTOR', 'DY_COLLECTOR') THEN
              (SELECT AVG(
                CASE WHEN f.resolved_at IS NOT NULL AND f.submitted_at IS NOT NULL 
                THEN EXTRACT(EPOCH FROM (f.resolved_at - f.submitted_at))/3600 
                END
              )::numeric(5,2) FROM feedback f WHERE f.assigned_to = u.id)
            ELSE NULL
          END as performance_rating
        FROM users u
        LEFT JOIN districts d ON u.district_id = d.id
        LEFT JOIN talukas t ON u.taluka_id = t.id
        LEFT JOIN assk_centers ac ON u.assk_center_id = ac.id
        LEFT JOIN users creator ON u.created_by = creator.id
        WHERE ${whereConditions.join(' AND ')}
        ${orderBy}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      params.push(limit, offset);

      // Count query for pagination
      const countQuery = `
        SELECT COUNT(*) as total
        FROM users u
        LEFT JOIN districts d ON u.district_id = d.id
        LEFT JOIN talukas t ON u.taluka_id = t.id
        LEFT JOIN assk_centers ac ON u.assk_center_id = ac.id
        WHERE ${whereConditions.join(' AND ')}
      `;

      const [usersResult, countResult] = await Promise.all([
        client.query(query, params),
        client.query(countQuery, params.slice(0, -2)) // Remove limit and offset for count
      ]);

      const total = parseInt(countResult.rows[0].total);
      const totalPages = Math.ceil(total / limit);

      return {
        data: usersResult.rows.map(user => ({
          ...user,
          // Don't expose sensitive fields
          password_hash: undefined,
          email_verification_token: undefined,
          mobile_verification_token: undefined
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      };

    } finally {
      client.release();
    }
  }

  /**
   * Get user by ID with full details
   */
  async getUserById(userId: string): Promise<any> {
    const client = await this.db.connect();
    
    try {
      const userResult = await client.query(
        `SELECT 
          u.*,
          d.name as district_name,
          t.name as taluka_name,
          ac.name as assk_center_name,
          creator.name as created_by_name,
          updater.name as updated_by_name
         FROM users u
         LEFT JOIN districts d ON u.district_id = d.id
         LEFT JOIN talukas t ON u.taluka_id = t.id
         LEFT JOIN assk_centers ac ON u.assk_center_id = ac.id
         LEFT JOIN users creator ON u.created_by = creator.id
         LEFT JOIN users updater ON u.updated_by = updater.id
         WHERE u.id = $1 AND u.is_active = true`,
        [userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      const user = userResult.rows[0];

      // Get user permissions
      const permissionsResult = await client.query(
        `SELECT DISTINCT p.*, up.granted_at, up.granted_by, up.expires_at,
           granter.name as granted_by_name
         FROM permissions p
         JOIN user_permissions up ON p.id = up.permission_id
         LEFT JOIN users granter ON up.granted_by = granter.id
         WHERE up.user_id = $1 AND (up.expires_at IS NULL OR up.expires_at > NOW())
         ORDER BY p.module, p.name`,
        [userId]
      );

      // Get user groups
      const groupsResult = await client.query(
        `SELECT ug.*, ugm.joined_at
         FROM user_groups ug
         JOIN user_group_members ugm ON ug.id = ugm.group_id
         WHERE ugm.user_id = $1 AND ug.is_active = true
         ORDER BY ug.name`,
        [userId]
      );

      // Get user notes
      const notesResult = await client.query(
        `SELECT un.*, creator.name as created_by_name
         FROM user_notes un
         LEFT JOIN users creator ON un.created_by = creator.id
         WHERE un.user_id = $1
         ORDER BY un.created_at DESC
         LIMIT 10`,
        [userId]
      );

      // Remove sensitive fields
      delete user.password_hash;
      delete user.email_verification_token;
      delete user.mobile_verification_token;
      delete user.two_factor_secret;

      return {
        ...user,
        permissions: permissionsResult.rows,
        groups: groupsResult.rows,
        notes: notesResult.rows
      };

    } finally {
      client.release();
    }
  }

  /**
   * Create new user
   */
  async createUser(userData: UserCreate): Promise<any> {
    return executeTransaction(async (client: PoolClient) => {
      // Check if user already exists
      const existingUser = await client.query(
        'SELECT id FROM users WHERE email = $1 OR mobile = $2',
        [userData.email, userData.mobile]
      );

      if (existingUser.rows.length > 0) {
        throw new Error('User with this email or mobile number already exists');
      }

      // Generate temporary password if not provided
      let password = userData.password;
      if (!password) {
        password = this.generateTemporaryPassword();
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 12);

      // Insert user
      const userResult = await client.query(
        `INSERT INTO users (
          name, email, mobile, password_hash, role, 
          department, designation, district_id, taluka_id, assk_center_id,
          status, language, created_by, must_change_password
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
        ) RETURNING *`,
        [
          userData.name,
          userData.email,
          userData.mobile.replace(/\D/g, ''), // Remove non-digits
          hashedPassword,
          userData.role,
          userData.department,
          userData.designation,
          userData.district_id,
          userData.taluka_id,
          userData.assk_center_id,
          userData.status || 'pending',
          userData.language || 'en',
          userData.created_by,
          !userData.password // Must change password if auto-generated
        ]
      );

      const user = userResult.rows[0];

      // Create notification preferences
      await client.query(
        'INSERT INTO notification_preferences (user_id) VALUES ($1)',
        [user.id]
      );

      // Assign default role-based permissions
      await this.assignDefaultPermissions(client, user.id, userData.role);

      // Add to appropriate user group
      await this.addToUserGroup(client, user.id, userData.role);

      // Create audit log entry
      await client.query(
        `INSERT INTO audit_logs (
          user_id, action, resource_type, resource_id,
          new_values, success, created_at
        ) VALUES ($1, 'user_created', 'user', $2, $3, true, NOW())`,
        [
          userData.created_by,
          user.id,
          JSON.stringify({
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status
          })
        ]
      );

      logger.info('User created successfully', {
        userId: user.id,
        email: user.email,
        role: user.role,
        createdBy: userData.created_by
      });

      // Remove sensitive fields
      delete user.password_hash;

      return {
        ...user,
        temporary_password: userData.password ? undefined : password
      };
    });
  }

  /**
   * Update user
   */
  async updateUser(userId: string, updates: UserUpdate): Promise<any> {
    return executeTransaction(async (client: PoolClient) => {
      // Get current user data
      const currentUserResult = await client.query(
        'SELECT * FROM users WHERE id = $1 AND is_active = true',
        [userId]
      );

      if (currentUserResult.rows.length === 0) {
        throw new Error('User not found');
      }

      const currentUser = currentUserResult.rows[0];

      // Check for email/mobile conflicts if being updated
      if (updates.email || updates.mobile) {
        const conflictQuery = `
          SELECT id FROM users 
          WHERE (email = $1 OR mobile = $2) AND id != $3 AND is_active = true
        `;
        
        const conflictResult = await client.query(conflictQuery, [
          updates.email || currentUser.email,
          updates.mobile || currentUser.mobile,
          userId
        ]);

        if (conflictResult.rows.length > 0) {
          throw new Error('Another user already exists with this email or mobile number');
        }
      }

      // Build update fields
      const updateFields = [];
      const params = [userId];
      let paramIndex = 2;

      const updatableFields = [
        'name', 'email', 'mobile', 'role', 'department', 'designation',
        'district_id', 'taluka_id', 'assk_center_id', 'status', 'language',
        'profile_image', 'preferences'
      ];

      for (const field of updatableFields) {
        if (updates[field as keyof UserUpdate] !== undefined) {
          updateFields.push(`${field} = $${paramIndex}`);
          let value = updates[field as keyof UserUpdate];
          
          // Special handling for mobile numbers
          if (field === 'mobile' && typeof value === 'string') {
            value = value.replace(/\D/g, ''); // Remove non-digits
          }
          
          params.push(value);
          paramIndex++;
        }
      }

      // Add updated_by and updated_at
      updateFields.push(`updated_by = $${paramIndex}`);
      params.push(updates.updated_by);
      paramIndex++;

      updateFields.push('updated_at = NOW()');

      if (updateFields.length === 0) {
        throw new Error('No valid update fields provided');
      }

      const query = `
        UPDATE users 
        SET ${updateFields.join(', ')}
        WHERE id = $1 AND is_active = true
        RETURNING *
      `;

      const result = await client.query(query, params);
      const updatedUser = result.rows[0];

      // Update role-based permissions if role changed
      if (updates.role && updates.role !== currentUser.role) {
        await this.updateRolePermissions(client, userId, updates.role, currentUser.role);
      }

      // Create audit log entry
      await client.query(
        `INSERT INTO audit_logs (
          user_id, action, resource_type, resource_id,
          old_values, new_values, success, created_at
        ) VALUES ($1, 'user_updated', 'user', $2, $3, $4, true, NOW())`,
        [
          updates.updated_by,
          userId,
          JSON.stringify({
            name: currentUser.name,
            email: currentUser.email,
            role: currentUser.role,
            status: currentUser.status
          }),
          JSON.stringify({
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            status: updatedUser.status
          })
        ]
      );

      logger.info('User updated successfully', {
        userId: updatedUser.id,
        email: updatedUser.email,
        updatedBy: updates.updated_by,
        changes: Object.keys(updates).filter(key => key !== 'updated_by')
      });

      // Remove sensitive fields
      delete updatedUser.password_hash;
      delete updatedUser.email_verification_token;
      delete updatedUser.mobile_verification_token;

      return updatedUser;
    });
  }

  /**
   * Bulk operations on users
   */
  async bulkOperation(operation: BulkOperation): Promise<any> {
    return executeTransaction(async (client: PoolClient) => {
      const results = [];
      let successCount = 0;
      let failureCount = 0;

      for (const userId of operation.user_ids) {
        try {
          let result;

          switch (operation.type) {
            case 'activate':
              result = await client.query(
                'UPDATE users SET status = $1, updated_by = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, email',
                ['active', operation.created_by, userId]
              );
              break;

            case 'deactivate':
              result = await client.query(
                'UPDATE users SET status = $1, updated_by = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, email',
                ['inactive', operation.created_by, userId]
              );
              break;

            case 'delete':
              result = await client.query(
                'UPDATE users SET is_active = false, updated_by = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, email',
                [operation.created_by, userId]
              );
              break;

            case 'update_role':
              if (!operation.parameters?.new_role) {
                throw new Error('New role is required for role update');
              }
              result = await client.query(
                'UPDATE users SET role = $1, updated_by = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, email, role',
                [operation.parameters.new_role, operation.created_by, userId]
              );
              break;

            default:
              throw new Error(`Unsupported bulk operation: ${operation.type}`);
          }

          if (result.rows.length > 0) {
            results.push({
              user_id: userId,
              success: true,
              data: result.rows[0]
            });
            successCount++;
          } else {
            results.push({
              user_id: userId,
              success: false,
              error: 'User not found or no changes made'
            });
            failureCount++;
          }

        } catch (error) {
          results.push({
            user_id: userId,
            success: false,
            error: error instanceof Error ? error.message : 'Operation failed'
          });
          failureCount++;
        }
      }

      // Create audit log for bulk operation
      await client.query(
        `INSERT INTO audit_logs (
          user_id, action, resource_type, 
          additional_data, success, created_at
        ) VALUES ($1, $2, 'bulk_user_operation', $3, true, NOW())`,
        [
          operation.created_by,
          `bulk_${operation.type}`,
          JSON.stringify({
            operation_type: operation.type,
            total_users: operation.user_ids.length,
            successful: successCount,
            failed: failureCount,
            parameters: operation.parameters
          })
        ]
      );

      logger.info('Bulk user operation completed', {
        operation: operation.type,
        total: operation.user_ids.length,
        successful: successCount,
        failed: failureCount,
        executedBy: operation.created_by
      });

      return {
        operation_type: operation.type,
        total_users: operation.user_ids.length,
        successful: successCount,
        failed: failureCount,
        results
      };
    });
  }

  /**
   * Get user analytics
   */
  async getUserAnalytics(filters?: any): Promise<UserAnalytics> {
    const client = await this.db.connect();
    
    try {
      // Basic statistics
      const statsQuery = `
        SELECT 
          COUNT(*) as total_users,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_users,
          COUNT(CASE WHEN created_at >= date_trunc('month', CURRENT_DATE) THEN 1 END) as new_users_this_month,
          COUNT(CASE WHEN is_email_verified = true THEN 1 END) as email_verified,
          COUNT(CASE WHEN is_mobile_verified = true THEN 1 END) as mobile_verified,
          COUNT(CASE WHEN two_factor_enabled = true THEN 1 END) as two_factor_enabled
        FROM users 
        WHERE is_active = true
      `;

      const statsResult = await client.query(statsQuery);
      const stats = statsResult.rows[0];

      // Users by role
      const roleStatsQuery = `
        SELECT role, COUNT(*) as count
        FROM users 
        WHERE is_active = true
        GROUP BY role
        ORDER BY count DESC
      `;

      const roleStatsResult = await client.query(roleStatsQuery);
      const usersByRole = roleStatsResult.rows.reduce((acc, row) => {
        acc[row.role] = parseInt(row.count);
        return acc;
      }, {});

      // Users by district
      const districtStatsQuery = `
        SELECT d.name, COUNT(u.*) as count
        FROM districts d
        LEFT JOIN users u ON d.id = u.district_id AND u.is_active = true
        GROUP BY d.id, d.name
        ORDER BY count DESC
        LIMIT 10
      `;

      const districtStatsResult = await client.query(districtStatsQuery);
      const usersByDistrict = districtStatsResult.rows.reduce((acc, row) => {
        acc[row.name] = parseInt(row.count);
        return acc;
      }, {});

      // Users by status
      const statusStatsQuery = `
        SELECT status, COUNT(*) as count
        FROM users 
        WHERE is_active = true
        GROUP BY status
      `;

      const statusStatsResult = await client.query(statusStatsQuery);
      const usersByStatus = statusStatsResult.rows.reduce((acc, row) => {
        acc[row.status] = parseInt(row.count);
        return acc;
      }, {});

      // Security alerts (users with failed login attempts, locked accounts, etc.)
      const securityAlertsQuery = `
        SELECT COUNT(*) as alerts
        FROM users 
        WHERE is_active = true 
          AND (
            failed_login_attempts >= 3 
            OR locked_until > NOW() 
            OR (two_factor_enabled = false AND role IN ('ADMIN', 'COLLECTOR', 'DY_COLLECTOR'))
          )
      `;

      const securityAlertsResult = await client.query(securityAlertsQuery);
      const securityAlerts = parseInt(securityAlertsResult.rows[0].alerts);

      // Top performers (based on feedback resolution and ratings)
      const topPerformersQuery = `
        SELECT 
          u.id, u.name, u.role, u.department, u.designation,
          COUNT(f.id) as feedback_handled,
          AVG(f.rating) as avg_rating,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_count
        FROM users u
        LEFT JOIN feedback f ON u.id = f.assigned_to
        WHERE u.is_active = true 
          AND u.role IN ('VLE', 'TAHSILDAR', 'SDO', 'COLLECTOR', 'DY_COLLECTOR')
          AND f.submitted_at >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY u.id, u.name, u.role, u.department, u.designation
        HAVING COUNT(f.id) > 0
        ORDER BY resolved_count DESC, avg_rating DESC
        LIMIT 5
      `;

      const topPerformersResult = await client.query(topPerformersQuery);

      return {
        total_users: parseInt(stats.total_users),
        active_users: parseInt(stats.active_users),
        new_users_this_month: parseInt(stats.new_users_this_month),
        users_by_role: usersByRole,
        users_by_district: usersByDistrict,
        users_by_status: usersByStatus,
        login_activity: [], // TODO: Implement login activity tracking
        top_performers: topPerformersResult.rows,
        security_alerts: securityAlerts,
        verification_stats: {
          email_verified: parseInt(stats.email_verified),
          mobile_verified: parseInt(stats.mobile_verified),
          two_factor_enabled: parseInt(stats.two_factor_enabled)
        }
      };

    } finally {
      client.release();
    }
  }

  /**
   * Export users to CSV/Excel
   */
  async exportUsers(filters: UserFilter, format: 'csv' | 'excel' = 'csv'): Promise<string> {
    // Get users data
    const result = await this.getUsers({ ...filters, limit: 10000 }); // Max export limit
    
    // TODO: Implement actual CSV/Excel generation
    // For now, return a mock file URL
    const fileName = `users_export_${Date.now()}.${format}`;
    
    logger.info('Users export requested', {
      format,
      recordCount: result.data.length,
      fileName
    });

    return `/exports/${fileName}`;
  }

  // ========================================
  // PRIVATE HELPER METHODS
  // ========================================

  private generateTemporaryPassword(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$%&*';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  }

  private async assignDefaultPermissions(client: PoolClient, userId: string, role: string): Promise<void> {
    // Get default permissions for role
    const permissionsQuery = `
      SELECT p.id FROM permissions p
      WHERE p.name = ANY($1) AND p.is_active = true
    `;

    let defaultPermissions: string[] = [];

    switch (role) {
      case 'VLE':
        defaultPermissions = ['feedback.read', 'feedback.update', 'assk.read'];
        break;
      case 'TAHSILDAR':
        defaultPermissions = ['feedback.read', 'feedback.update', 'feedback.assign', 'reports.view'];
        break;
      case 'SDO':
      case 'COLLECTOR':
      case 'DY_COLLECTOR':
        defaultPermissions = ['feedback.read', 'feedback.update', 'feedback.assign', 'reports.generate', 'analytics.view'];
        break;
      case 'ADMIN':
        defaultPermissions = ['system.manage', 'users.manage', 'feedback.manage', 'reports.generate', 'analytics.view'];
        break;
    }

    if (defaultPermissions.length > 0) {
      const permissionsResult = await client.query(permissionsQuery, [defaultPermissions]);
      
      for (const permission of permissionsResult.rows) {
        await client.query(
          'INSERT INTO user_permissions (user_id, permission_id, granted_by) VALUES ($1, $2, $3)',
          [userId, permission.id, userId] // Self-granted for new users
        );
      }
    }
  }

  private async addToUserGroup(client: PoolClient, userId: string, role: string): Promise<void> {
    const groupMapping = {
      'VLE': 'VLE Staff',
      'TAHSILDAR': 'Tahsildar Staff',
      'SDO': 'SDO Staff',
      'COLLECTOR': 'Collector Staff',
      'DY_COLLECTOR': 'Collector Staff',
      'ADMIN': 'System Administrators'
    };

    const groupName = groupMapping[role as keyof typeof groupMapping];
    if (groupName) {
      const groupResult = await client.query(
        'SELECT id FROM user_groups WHERE name = $1 AND is_active = true',
        [groupName]
      );

      if (groupResult.rows.length > 0) {
        await client.query(
          'INSERT INTO user_group_members (group_id, user_id) VALUES ($1, $2)',
          [groupResult.rows[0].id, userId]
        );
      }
    }
  }

  private async updateRolePermissions(
    client: PoolClient, 
    userId: string, 
    newRole: string, 
    oldRole: string
  ): Promise<void> {
    // Remove old role-based permissions
    await client.query(
      'DELETE FROM user_permissions WHERE user_id = $1',
      [userId]
    );

    // Add new role-based permissions
    await this.assignDefaultPermissions(client, userId, newRole);

    // Update user group membership
    await client.query(
      'DELETE FROM user_group_members WHERE user_id = $1',
      [userId]
    );

    await this.addToUserGroup(client, userId, newRole);
  }
}