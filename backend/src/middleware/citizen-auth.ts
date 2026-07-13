import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/config';

/**
 * A citizen "session" is NOT a user account. After a citizen verifies a one-time
 * OTP against their mobile, we mint a short-lived scoped JWT carrying only their
 * citizen_profile id and a distinct `type` claim. This middleware authorizes the
 * citizen feedback-history endpoint from that token WITHOUT ever touching the
 * `users` table or the staff auth machinery.
 */
export interface CitizenAuthenticatedRequest extends Request {
  citizenId?: string;
}

export const citizenSessionMiddleware = (
  req: CitizenAuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.get('Authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'MISSING_TOKEN', message: 'Citizen session token is required' },
      });
    }

    const decoded = jwt.verify(token, config.jwt.accessSecret) as any;

    // Reject staff/refresh tokens — only citizen OTP-session tokens are accepted here.
    if (decoded?.type !== 'citizen_otp_session' || !decoded?.citizenId) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid citizen session token' },
      });
    }

    req.citizenId = decoded.citizenId;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Invalid or expired citizen session token' },
    });
  }
};
