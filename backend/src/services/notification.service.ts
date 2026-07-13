import { Pool } from 'pg';

export interface NotificationFilter {
  page?: number;
  limit?: number;
  is_read?: boolean;
  type?: string;
}

export class NotificationService {
  constructor(private db: Pool) {}

  async list(userId: string, filters: NotificationFilter = {}) {
    const page = filters.page || 1;
    const limit = Math.min(filters.limit || 20, 100);
    const offset = (page - 1) * limit;
    const conditions = ['user_id = $1'];
    const params: unknown[] = [userId];
    let idx = 2;

    if (filters.is_read !== undefined) {
      conditions.push(`is_read = $${idx}`);
      params.push(filters.is_read);
      idx++;
    }

    if (filters.type) {
      conditions.push(`type = $${idx}`);
      params.push(filters.type);
      idx++;
    }

    const where = conditions.join(' AND ');
    const [dataResult, countResult, unreadResult] = await Promise.all([
      this.db.query(
        `SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
        [...params, limit, offset]
      ),
      this.db.query(`SELECT COUNT(*) FROM notifications WHERE ${where}`, params),
      this.db.query(
        `SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = false`,
        [userId]
      ),
    ]);

    const total = parseInt(countResult.rows[0].count, 10);
    return {
      data: dataResult.rows,
      unread_count: parseInt(unreadResult.rows[0].count, 10),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  async markRead(userId: string, notificationId: string) {
    const result = await this.db.query(
      `UPDATE notifications SET is_read = true, read_at = NOW()
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [notificationId, userId]
    );
    return result.rows[0];
  }

  async markAllRead(userId: string) {
    await this.db.query(
      `UPDATE notifications SET is_read = true, read_at = NOW()
       WHERE user_id = $1 AND is_read = false`,
      [userId]
    );
    return { success: true };
  }

  async getPreferences(userId: string) {
    const result = await this.db.query(
      `SELECT * FROM notification_preferences WHERE user_id = $1`,
      [userId]
    );
    return result.rows[0] || {
      email_enabled: true,
      sms_enabled: true,
      push_enabled: true,
      in_app_enabled: true,
      feedback_notifications: true,
      escalation_notifications: true,
      system_notifications: true,
      report_notifications: true,
      reminder_notifications: true,
      assignment_notifications: true,
      quiet_hours_enabled: false,
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      sound_enabled: true,
    };
  }

  async updatePreferences(userId: string, prefs: Record<string, unknown>) {
    const result = await this.db.query(
      `INSERT INTO notification_preferences (
         user_id,
         email_enabled, sms_enabled, push_enabled, in_app_enabled,
         feedback_notifications, escalation_notifications,
         system_notifications, report_notifications,
         reminder_notifications, assignment_notifications,
         quiet_hours_enabled, quiet_hours_start, quiet_hours_end,
         sound_enabled
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT (user_id) DO UPDATE SET
         email_enabled              = EXCLUDED.email_enabled,
         sms_enabled                = EXCLUDED.sms_enabled,
         push_enabled               = EXCLUDED.push_enabled,
         in_app_enabled             = EXCLUDED.in_app_enabled,
         feedback_notifications     = EXCLUDED.feedback_notifications,
         escalation_notifications   = EXCLUDED.escalation_notifications,
         system_notifications       = EXCLUDED.system_notifications,
         report_notifications       = EXCLUDED.report_notifications,
         reminder_notifications     = EXCLUDED.reminder_notifications,
         assignment_notifications   = EXCLUDED.assignment_notifications,
         quiet_hours_enabled        = EXCLUDED.quiet_hours_enabled,
         quiet_hours_start          = EXCLUDED.quiet_hours_start,
         quiet_hours_end            = EXCLUDED.quiet_hours_end,
         sound_enabled              = EXCLUDED.sound_enabled,
         updated_at                 = NOW()
       RETURNING *`,
      [
        userId,
        prefs.email_enabled          ?? true,
        prefs.sms_enabled            ?? true,
        prefs.push_enabled           ?? true,
        prefs.in_app_enabled         ?? true,
        prefs.feedback_notifications ?? true,
        prefs.escalation_notifications ?? true,
        prefs.system_notifications   ?? true,
        prefs.report_notifications   ?? true,
        prefs.reminder_notifications ?? true,
        prefs.assignment_notifications ?? true,
        prefs.quiet_hours_enabled    ?? false,
        prefs.quiet_hours_start      ?? '22:00',
        prefs.quiet_hours_end        ?? '07:00',
        prefs.sound_enabled          ?? true,
      ]
    );
    return result.rows[0];
  }

  async create(data: {
    user_id: string;
    type: string;
    title: string;
    message: string;
    category?: string;
    channels?: string[];
    related_type?: string;
    related_id?: string;
    priority?: string;
  }) {
    const result = await this.db.query(
      `INSERT INTO notifications (
        user_id, type, title, message, category, channels, related_type, related_id, priority
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        data.user_id,
        data.type,
        data.title,
        data.message,
        data.category || 'feedback',
        data.channels || ['in_app'],
        data.related_type || null,
        data.related_id || null,
        data.priority || 'normal',
      ]
    );
    return result.rows[0];
  }
}
