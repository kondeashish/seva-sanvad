import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware } from '../middleware/auth';
import { AuthService } from '../services/auth.service';
import { logger } from '../utils/logger';

const router = Router();

// Validation rules
const loginValidation = [
  body('username')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .isLength({ min: 1 })
    .withMessage('Password is required')
];

const passwordChangeValidation = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('New password must contain at least one lowercase letter, one uppercase letter, one number, and one special character')
];

const passwordResetValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address')
];

const resetPasswordValidation = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character')
];

// Helper function to handle validation errors
const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input data',
        details: errors.array()
      }
    });
  }
  next();
};

// Helper to get device info from request
const getDeviceInfo = (req: any) => ({
  userAgent: req.get('User-Agent') || 'Unknown',
  ipAddress: req.ip || req.connection?.remoteAddress || 'Unknown',
  deviceType: req.get('User-Agent')?.includes('Mobile') ? 'mobile' : 'desktop'
});

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *                 example: "raj.patil@example.com"
 *                 description: "Email address (must be valid email format)"
 *               password:
 *                 type: string
 *                 example: "SecurePass123!"
 *               rememberMe:
 *                 type: boolean
 *                 example: false
 */
router.post('/login', 
  loginValidation, 
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    const tokens = await authService.login({
      username: req.body.username,
      password: req.body.password,
      rememberMe: req.body.rememberMe || false,
      deviceInfo: getDeviceInfo(req)
    });

    // Set refresh token as httpOnly cookie
    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: req.body.rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000 // 30 days or 7 days
    });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        accessToken: tokens.accessToken,
        access_token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        refresh_token: tokens.refreshToken,
        expiresIn: tokens.expiresIn,
        expires_in: tokens.expiresIn,
        user: {
          id: tokens.user.id,
          name: tokens.user.name,
          email: tokens.user.email,
          mobile: tokens.user.mobile,
          role: tokens.user.role,
          status: tokens.user.status,
          is_email_verified: tokens.user.is_email_verified,
          is_mobile_verified: tokens.user.is_mobile_verified,
          district_id: tokens.user.district_id,
          taluka_id: tokens.user.taluka_id,
          assk_center_id: tokens.user.assk_center_id,
          department: tokens.user.department,
          designation: tokens.user.designation,
          language: tokens.user.language,
          profile_image: tokens.user.profile_image,
          last_login_at: tokens.user.last_login_at
        }
      }
    });

    logger.info('User login successful', { 
      userId: tokens.user.id, 
      email: tokens.user.email,
      ipAddress: req.ip
    });
  })
);

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Refresh token (optional if sent via cookie)
 */
router.post('/refresh', asyncHandler(async (req, res) => {
  const authService = new AuthService(req.app.locals.db);
  
  // Get refresh token from cookie or body
  const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
  
  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Refresh token is required'
      }
    });
  }

  const tokens = await authService.refreshToken(refreshToken, getDeviceInfo(req));

  // Set new refresh token as httpOnly cookie
  res.cookie('refreshToken', tokens.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.json({
    success: true,
    message: 'Token refreshed successfully',
    data: {
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
      user: {
        id: tokens.user.id,
        name: tokens.user.name,
        email: tokens.user.email,
        mobile: tokens.user.mobile,
        role: tokens.user.role,
        status: tokens.user.status,
        district_id: tokens.user.district_id,
        taluka_id: tokens.user.taluka_id,
        language: tokens.user.language
      }
    }
  });

  logger.info('Token refresh successful', { userId: tokens.user.id });
}));

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout user
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 */
router.post('/logout', 
  authMiddleware,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    // Get session token from authorization header
    const authHeader = req.get('Authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : '';
    
    if (token) {
      await authService.logout(token);
    }

    // Clear refresh token cookie
    res.clearCookie('refreshToken');

    res.json({
      success: true,
      message: 'Logout successful'
    });

    logger.info('User logout successful', { userId: (req as any).user?.id });
  })
);

/**
 * @swagger
 * /auth/logout-all:
 *   post:
 *     summary: Logout from all devices
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 */
router.post('/logout-all', 
  authMiddleware,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    await authService.logoutAllSessions((req as any).user.id);

    // Clear refresh token cookie
    res.clearCookie('refreshToken');

    res.json({
      success: true,
      message: 'Logged out from all devices successfully'
    });

    logger.info('User logout all successful', { userId: (req as any).user.id });
  })
);

/**
 * @swagger
 * /auth/change-password:
 *   post:
 *     summary: Change user password
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 */
router.post('/change-password', 
  authMiddleware,
  passwordChangeValidation,
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    await authService.changePassword(
      (req as any).user.id,
      req.body.currentPassword,
      req.body.newPassword
    );

    res.json({
      success: true,
      message: 'Password changed successfully'
    });

    logger.info('Password change successful', { userId: (req as any).user.id });
  })
);

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Request password reset
 *     tags: [Authentication]
 */
router.post('/forgot-password', 
  passwordResetValidation,
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    await authService.requestPasswordReset(req.body.email);

    res.json({
      success: true,
      message: 'If the email exists, a password reset link has been sent'
    });

    logger.info('Password reset requested', { email: req.body.email });
  })
);

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     summary: Reset password with token
 *     tags: [Authentication]
 */
router.post('/reset-password', 
  resetPasswordValidation,
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    await authService.resetPassword(req.body.token, req.body.password);

    res.json({
      success: true,
      message: 'Password reset successfully'
    });

    logger.info('Password reset successful');
  })
);

/**
 * @swagger
 * /auth/verify-email:
 *   post:
 *     summary: Verify email address
 *     tags: [Authentication]
 */
router.post('/verify-email/:token', asyncHandler(async (req, res) => {
  const authService = new AuthService(req.app.locals.db);
  
  await authService.verifyEmail(req.params.token);

  res.json({
    success: true,
    message: 'Email verified successfully'
  });

  logger.info('Email verification successful');
}));

/**
 * @swagger
 * /auth/verify-mobile:
 *   post:
 *     summary: Verify mobile number with OTP
 *     tags: [Authentication]
 */
router.post('/verify-mobile', 
  body('mobile').matches(/^[0-9]{10}$/).withMessage('Valid mobile number required'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('Valid 6-digit OTP required'),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    await authService.verifyMobile(req.body.mobile, req.body.otp);

    res.json({
      success: true,
      message: 'Mobile number verified successfully'
    });

    logger.info('Mobile verification successful', { mobile: req.body.mobile });
  })
);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get current user profile
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 */
router.get('/me', 
  authMiddleware,
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      message: 'User profile retrieved successfully',
      data: {
        user: (req as any).user
      }
    });
  })
);

// Backward-compatible alias for older frontend builds
router.get('/validate', 
  authMiddleware,
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      message: 'Token validated successfully',
      data: {
        user: (req as any).user
      }
    });
  })
);

/**
 * @swagger
 * /auth/sessions:
 *   get:
 *     summary: Get user active sessions
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 */
router.get('/sessions', 
  authMiddleware,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    const sessions = await authService.getUserSessions((req as any).user.id);

    res.json({
      success: true,
      message: 'Sessions retrieved successfully',
      data: {
        sessions: sessions.map(session => ({
          id: session.id,
          device_info: session.device_info,
          ip_address: session.ip_address,
          user_agent: session.user_agent,
          expires_at: session.expires_at,
          created_at: (session as any).created_at,
          last_used_at: (session as any).last_used_at
        }))
      }
    });
  })
);

/**
 * @swagger
 * /auth/sessions/{sessionId}:
 *   delete:
 *     summary: Revoke specific session
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 */
router.delete('/sessions/:sessionId', 
  authMiddleware,
  asyncHandler(async (req, res) => {
    const authService = new AuthService(req.app.locals.db);
    
    await authService.revokeSession((req as any).user.id, req.params.sessionId);

    res.json({
      success: true,
      message: 'Session revoked successfully'
    });

    logger.info('Session revoked', { 
      userId: (req as any).user.id, 
      sessionId: req.params.sessionId 
    });
  })
);

export default router;