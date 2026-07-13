import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { asyncHandler } from '../middleware/errorHandler';
import { citizenSessionMiddleware, CitizenAuthenticatedRequest } from '../middleware/citizen-auth';
import { CitizenProfileService } from '../services/citizen-profile.service';
import { config } from '../config/config';
import { logger } from '../utils/logger';

const router = Router();

const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input data',
        details: errors.array(),
      },
    });
  }
  next();
};

// OTP requests are public and unauthenticated — rate-limit hard to blunt SMS-spam /
// enumeration abuse. Skips in development to match the app's global limiter behavior.
const otpRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.environment === 'development',
  keyGenerator: (req) => `${req.ip || 'unknown'}:${req.body?.mobile || 'unknown'}`,
  handler: (req, res) => {
    logger.warn('Citizen OTP rate limit exceeded', { ip: req.ip });
    res.status(429).json({
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many OTP requests. Please try again later.',
      },
    });
  },
});

const mobileValidation = [
  body('mobile')
    .matches(/^[0-9]{10}$/)
    .withMessage('Please provide a valid 10-digit mobile number'),
];

const otpValidation = [
  ...mobileValidation,
  body('otp')
    .matches(/^[0-9]{6}$/)
    .withMessage('Please provide the 6-digit OTP'),
];

/**
 * POST /citizen/request-otp
 * Sends an OTP to a citizen mobile that has feedback on record. Always returns a
 * generic success (never leaks whether the mobile has any history).
 */
router.post(
  '/request-otp',
  otpRequestLimiter,
  mobileValidation,
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new CitizenProfileService(req.app.locals.db);
    await service.generateOtp(req.body.mobile.replace(/\D/g, ''));

    res.json({
      success: true,
      message: 'If this mobile number has feedback on record, a verification code has been sent.',
    });
  })
);

/**
 * POST /citizen/verify-otp
 * Verifies the OTP and, on success, issues a short-lived citizen session token.
 */
router.post(
  '/verify-otp',
  otpValidation,
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new CitizenProfileService(req.app.locals.db);

    try {
      const { citizenId } = await service.verifyOtp(
        req.body.mobile.replace(/\D/g, ''),
        req.body.otp
      );

      const token = jwt.sign(
        { citizenId, type: 'citizen_otp_session' },
        config.jwt.accessSecret,
        { expiresIn: '20m', algorithm: 'HS256' } as jwt.SignOptions
      );

      res.json({
        success: true,
        message: 'OTP verified successfully',
        data: { token, expiresIn: 20 * 60 },
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_OTP',
          message: err?.message || 'Invalid or expired OTP',
        },
      });
    }
  })
);

/**
 * GET /citizen/feedback-history
 * Returns the recognized citizen's feedback history (scoped by the session token).
 */
router.get(
  '/feedback-history',
  citizenSessionMiddleware,
  asyncHandler(async (req: CitizenAuthenticatedRequest, res) => {
    const service = new CitizenProfileService(req.app.locals.db);
    const page = parseInt(String(req.query.page || '1'), 10) || 1;
    const limit = parseInt(String(req.query.limit || '20'), 10) || 20;

    const result = await service.getFeedbackHistory(req.citizenId!, page, limit);

    res.json({
      success: true,
      message: 'Feedback history retrieved successfully',
      data: result.data,
      pagination: result.pagination,
    });
  })
);

export default router;
