import crypto from 'crypto';
import { Pool, PoolClient } from 'pg';
import { logger } from '../utils/logger';

/**
 * CitizenProfileService
 *
 * Citizens have NO login/account. This service maintains a lightweight,
 * non-authenticating `citizen_profiles` row (keyed by unique mobile) so the
 * system can recognize a returning citizen across feedback submissions and let
 * them view their own history via a mobile+OTP flow (no password).
 */
export class CitizenProfileService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  /**
   * Upsert a citizen_profile by mobile and return its id. Called on every
   * feedback submission — pass the surrounding transaction client so the profile
   * link and the feedback row are written atomically.
   */
  async findOrCreateByMobile(
    mobile: string,
    name: string,
    email?: string | null,
    client?: PoolClient
  ): Promise<{ id: string }> {
    const db = client || this.db;
    const result = await db.query(
      `INSERT INTO citizen_profiles (mobile, name, email)
       VALUES ($1, $2, $3)
       ON CONFLICT (mobile) DO UPDATE
         SET name = EXCLUDED.name,
             email = COALESCE(EXCLUDED.email, citizen_profiles.email),
             updated_at = NOW()
       RETURNING id`,
      [mobile, name, email || null]
    );
    return { id: result.rows[0].id };
  }

  /**
   * Generate a 6-digit OTP for an EXISTING citizen profile (i.e. a mobile that
   * has submitted feedback before). If the mobile is unknown, this is a silent
   * no-op — the calling route always returns a generic success so we never leak
   * whether a mobile has any history.
   */
  async generateOtp(mobile: string): Promise<void> {
    const otp = crypto.randomInt(100000, 1000000).toString();

    const result = await this.db.query(
      `UPDATE citizen_profiles
       SET mobile_otp_token = $2,
           mobile_otp_expires = NOW() + INTERVAL '10 minutes',
           otp_attempt_count = 0,
           updated_at = NOW()
       WHERE mobile = $1
       RETURNING id`,
      [mobile, otp]
    );

    if (result.rows.length === 0) {
      // Unknown mobile — do not create a profile, do not send anything.
      logger.info('OTP requested for unknown citizen mobile (no-op)', { mobile });
      return;
    }

    // SMS delivery is stubbed (no provider wired in yet) — mirror auth.service's
    // sendVerificationSMS: log the OTP so it can be read from server logs in dev.
    logger.info('Citizen OTP SMS sent', { mobile, otp });
  }

  /**
   * Verify a citizen's OTP. On success clears the token and returns the
   * citizen_profile id. Enforces a 5-attempt cap to blunt brute-forcing.
   */
  async verifyOtp(mobile: string, otp: string): Promise<{ citizenId: string }> {
    const current = await this.db.query(
      `SELECT id, mobile_otp_token, mobile_otp_expires, otp_attempt_count
       FROM citizen_profiles
       WHERE mobile = $1`,
      [mobile]
    );

    if (current.rows.length === 0) {
      throw new Error('Invalid or expired OTP');
    }

    const row = current.rows[0];

    if (
      !row.mobile_otp_token ||
      !row.mobile_otp_expires ||
      new Date(row.mobile_otp_expires) < new Date()
    ) {
      throw new Error('Invalid or expired OTP');
    }

    if (row.otp_attempt_count >= 5) {
      await this.db.query(
        `UPDATE citizen_profiles
         SET mobile_otp_token = NULL, mobile_otp_expires = NULL
         WHERE id = $1`,
        [row.id]
      );
      throw new Error('Too many attempts. Please request a new OTP.');
    }

    if (row.mobile_otp_token !== otp) {
      await this.db.query(
        `UPDATE citizen_profiles
         SET otp_attempt_count = otp_attempt_count + 1
         WHERE id = $1`,
        [row.id]
      );
      throw new Error('Invalid or expired OTP');
    }

    // Success — clear the OTP so it can't be replayed.
    await this.db.query(
      `UPDATE citizen_profiles
       SET mobile_otp_token = NULL, mobile_otp_expires = NULL, otp_attempt_count = 0
       WHERE id = $1`,
      [row.id]
    );

    logger.info('Citizen OTP verified', { citizenId: row.id, mobile });
    return { citizenId: row.id };
  }

  /**
   * Paginated feedback history for a recognized citizen (by citizen_profile id).
   */
  async getFeedbackHistory(citizenId: string, page = 1, limit = 20): Promise<any> {
    const client = await this.db.connect();
    try {
      const safeLimit = Math.min(limit || 20, 100);
      const safePage = Math.max(page || 1, 1);
      const offset = (safePage - 1) * safeLimit;

      const query = `
        SELECT
          f.id, f.feedback_id, f.citizen_name, f.citizen_mobile, f.citizen_email,
          f.rating, f.status, f.priority, f.submitted_at, f.acknowledged_at,
          f.resolved_at, f.comments, f.service_name, f.has_availed_service,
          ac.name as assk_center_name, ac.kiosk_id,
          v.name as village_name, t.name as taluka_name, d.name as district_name,
          assigned_user.name as assigned_to_name,
          assigned_user.designation as assigned_to_designation,
          EXTRACT(DAY FROM NOW() - f.submitted_at)::int as aging_days,
          CASE WHEN f.resolved_at IS NOT NULL
            THEN EXTRACT(DAY FROM f.resolved_at - f.submitted_at)::int
            ELSE NULL END as resolution_days
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        JOIN districts d ON t.district_id = d.id
        LEFT JOIN users assigned_user ON f.assigned_to = assigned_user.id
        WHERE f.citizen_id = $1 AND f.is_active = true
        ORDER BY f.submitted_at DESC
        LIMIT $2 OFFSET $3
      `;

      const countQuery = `
        SELECT COUNT(*) as total
        FROM feedback f
        WHERE f.citizen_id = $1 AND f.is_active = true
      `;

      const [rowsResult, countResult] = await Promise.all([
        client.query(query, [citizenId, safeLimit, offset]),
        client.query(countQuery, [citizenId]),
      ]);

      const total = parseInt(countResult.rows[0].total, 10);
      const totalPages = Math.ceil(total / safeLimit);

      return {
        data: rowsResult.rows,
        pagination: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages,
          hasNext: safePage < totalPages,
          hasPrev: safePage > 1,
        },
      };
    } finally {
      client.release();
    }
  }
}
