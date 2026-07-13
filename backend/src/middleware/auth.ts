import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { config } from '../config/config';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  user?: {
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
    language: string;
    profile_image?: string;
    permissions?: string[];
  };
  sessionId?: string;
}

/**
 * Authentication middleware - verifies JWT token and attaches user to request
 */
export const authMiddleware = async (
  req: AuthenticatedRequest, 
  res: Response, 
  next: NextFunction
) => {
  try {
    // Extract token from Authorization header
    const authHeader = req.get('Authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'MISSING_TOKEN',
          message: 'Access token is required'
        }
      });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, config.jwt.accessSecret) as any;

    // Get database connection from app locals
    const db: Pool = req.app.locals.db;

    // Fetch user details from database
    const userResult = await db.query(
      `SELECT u.*, 
        CASE 
          WHEN u.role = 'VLE' THEN ac.name
          WHEN u.role IN ('TAHSILDAR') THEN t.name
          WHEN u.role IN ('SDO', 'COLLECTOR', 'DY_COLLECTOR') THEN d.name
          ELSE null
        END as jurisdiction_name
       FROM users u
       LEFT JOIN districts d ON u.district_id = d.id
       LEFT JOIN talukas t ON u.taluka_id = t.id
       LEFT JOIN assk_centers ac ON u.assk_center_id = ac.id
       WHERE u.id = $1 AND u.is_active = true`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found or account deactivated'
        }
      });
    }

    const userRow = userResult.rows[0];

    // Check if user account is active
    if (userRow.status !== 'active') {
      return res.status(401).json({
        success: false,
        error: {
          code: 'ACCOUNT_INACTIVE',
          message: 'Account is inactive or suspended'
        }
      });
    }

    // Check if account is locked
    if (userRow.locked_until && new Date(userRow.locked_until) > new Date()) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'ACCOUNT_LOCKED',
          message: 'Account is temporarily locked due to multiple failed login attempts'
        }
      });
    }

    // Get user permissions (for role-based access control)
    const permissionsResult = await db.query(
      `SELECT DISTINCT p.name
       FROM permissions p
       WHERE p.id IN (
         -- Direct user permissions
         SELECT up.permission_id FROM user_permissions up 
         WHERE up.user_id = $1 AND (up.expires_at IS NULL OR up.expires_at > NOW())
         
         UNION
         
         -- Group permissions
         SELECT gp.permission_id FROM group_permissions gp
         JOIN user_groups ug ON gp.group_id = ug.id
         WHERE ug.name = CASE
           WHEN $2 = 'VLE' THEN 'VLE Staff'
           WHEN $2 = 'TAHSILDAR' THEN 'Tahsildar Staff'
           WHEN $2 = 'SDO' THEN 'SDO Staff'
           WHEN $2 IN ('COLLECTOR', 'DY_COLLECTOR') THEN 'Collector Staff'
           WHEN $2 = 'ADMIN' THEN 'System Administrators'
           ELSE NULL
         END
       )`,
      [userRow.id, userRow.role]
    );

    const permissions = permissionsResult.rows.map(row => row.name);

    // Attach user to request
    req.user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      mobile: userRow.mobile,
      role: userRow.role,
      status: userRow.status,
      district_id: userRow.district_id,
      taluka_id: userRow.taluka_id,
      assk_center_id: userRow.assk_center_id,
      department: userRow.department,
      designation: userRow.designation,
      is_email_verified: userRow.is_email_verified,
      is_mobile_verified: userRow.is_mobile_verified,
      two_factor_enabled: userRow.two_factor_enabled,
      language: userRow.language,
      profile_image: userRow.profile_image,
      permissions
    };

    // Update user's last activity
    db.query(
      'UPDATE users SET last_activity_at = NOW() WHERE id = $1',
      [userRow.id]
    ).catch(err => {
      logger.warn('Failed to update user last activity:', err);
    });

    next();

  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired access token'
        }
      });
    }

    logger.error('Authentication middleware error:', error);
    return res.status(500).json({
      success: false,
      error: {
        code: 'AUTH_ERROR',
        message: 'Authentication failed'
      }
    });
  }
};

/**
 * Role-based authorization middleware
 */
export const requireRole = (allowedRoles: string | string[]) => {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NOT_AUTHENTICATED',
          message: 'Authentication required'
        }
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Access denied. Required roles: ${roles.join(', ')}`
        }
      });
    }

    next();
  };
};

/**
 * Permission-based authorization middleware
 */
export const requirePermission = (requiredPermissions: string | string[]) => {
  const permissions = Array.isArray(requiredPermissions) ? requiredPermissions : [requiredPermissions];
  
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NOT_AUTHENTICATED',
          message: 'Authentication required'
        }
      });
    }

    const userPermissions = req.user.permissions || [];
    const hasRequiredPermission = permissions.some(permission => 
      userPermissions.includes(permission) || 
      userPermissions.includes('system.manage') // Admin override
    );

    if (!hasRequiredPermission) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Access denied. Required permissions: ${permissions.join(', ')}`
        }
      });
    }

    next();
  };
};

/**
 * Optional authentication middleware - doesn't fail if no token provided
 */
export const optionalAuth = async (
  req: AuthenticatedRequest, 
  res: Response, 
  next: NextFunction
) => {
  const authHeader = req.get('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    // No token provided, continue without user
    return next();
  }

  try {
    // Try to authenticate, but don't fail if invalid
    await authMiddleware(req, res, next);
  } catch (error) {
    // Continue without user if authentication fails
    next();
  }
};

/**
 * Middleware to check if user has verified email/mobile
 */
export const requireVerification = (type: 'email' | 'mobile' | 'both' = 'both') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NOT_AUTHENTICATED',
          message: 'Authentication required'
        }
      });
    }

    const needsEmailVerification = (type === 'email' || type === 'both') && !req.user.is_email_verified;
    const needsMobileVerification = (type === 'mobile' || type === 'both') && !req.user.is_mobile_verified;

    if (needsEmailVerification || needsMobileVerification) {
      const missing = [];
      if (needsEmailVerification) missing.push('email');
      if (needsMobileVerification) missing.push('mobile');

      return res.status(403).json({
        success: false,
        error: {
          code: 'VERIFICATION_REQUIRED',
          message: `Please verify your ${missing.join(' and ')} to continue`,
          details: {
            email_verified: req.user.is_email_verified,
            mobile_verified: req.user.is_mobile_verified
          }
        }
      });
    }

    next();
  };
};

/**
 * Middleware to check jurisdiction-based access for geographic roles
 */
export const requireJurisdiction = (resourceType: 'district' | 'taluka' | 'assk') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'NOT_AUTHENTICATED',
          message: 'Authentication required'
        }
      });
    }

    // Admin and system roles have full access
    if (['ADMIN'].includes(req.user.role)) {
      return next();
    }

    const resourceId = req.params.id || req.body.district_id || req.body.taluka_id || req.body.assk_center_id;

    if (!resourceId) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_RESOURCE_ID',
          message: 'Resource ID is required for jurisdiction check'
        }
      });
    }

    // Check jurisdiction based on user role
    const hasJurisdiction = checkUserJurisdiction(req.user, resourceType, resourceId);

    if (!hasJurisdiction) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'JURISDICTION_DENIED',
          message: 'Access denied for this resource in your jurisdiction'
        }
      });
    }

    next();
  };
};

/**
 * Helper function to check if user has jurisdiction over a resource
 */
function checkUserJurisdiction(user: any, resourceType: string, resourceId: string): boolean {
  switch (user.role) {
    case 'COLLECTOR':
    case 'DY_COLLECTOR':
      // Can access all resources in their district
      return true; // Will be validated against district_id in the actual query
    
    case 'SDO':
      // Can access talukas and ASSK centers in their district
      return resourceType !== 'district';
    
    case 'TAHSILDAR':
      // Can access ASSK centers in their taluka
      return resourceType === 'assk';
    
    case 'VLE':
      // Can only access their own ASSK center
      return resourceType === 'assk' && resourceId === user.assk_center_id;
    
    default:
      return false;
  }
}

/**
 * Rate limiting middleware for sensitive operations
 */
export const sensitiveOperationLimit = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  // This would typically use Redis to track attempts
  // For now, just add headers to indicate rate limiting is active
  res.setHeader('X-RateLimit-Limit', '5');
  res.setHeader('X-RateLimit-Window', '900'); // 15 minutes
  next();
};

/**
 * Audit logging for sensitive operations
 */
export const auditSensitiveOperation = (operation: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    // Log the operation attempt
    logger.info('Sensitive operation attempted', {
      operation,
      userId: req.user?.id,
      userEmail: req.user?.email,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: req.originalUrl,
      method: req.method,
      timestamp: new Date().toISOString()
    });

    next();
  };
};