import { Pool, PoolClient } from 'pg';
import { executeTransaction } from '../config/database';

export class EscalationService {
  constructor(private db: Pool) {}

  async list(filters: {
    page?: number;
    limit?: number;
    status?: string;
    userRole?: string;
    userId?: string;
  }) {
    const page = filters.page || 1;
    const limit = Math.min(filters.limit || 20, 100);
    const offset = (page - 1) * limit;
    const conditions = ['eh.resolved_at IS NULL'];
    const params: unknown[] = [];
    let idx = 1;

    if (filters.userRole === 'TAHSILDAR' && filters.userId) {
      conditions.push(`eh.escalated_to = $${idx}`);
      params.push(filters.userId);
      idx++;
    } else if (filters.userRole === 'SDO' && filters.userId) {
      conditions.push(`d.id = (SELECT district_id FROM users WHERE id = $${idx})`);
      params.push(filters.userId);
      idx++;
    }

    const where = conditions.join(' AND ');
    const query = `
      SELECT eh.*, f.feedback_id, f.rating, f.status as feedback_status, f.submitted_at,
             ac.name as center_name, ac.kiosk_id, ac.vle_name,
             EXTRACT(DAY FROM NOW() - f.submitted_at)::int as aging_days
      FROM escalation_history eh
      JOIN feedback f ON eh.feedback_id = f.id
      JOIN assk_centers ac ON f.assk_center_id = ac.id
      JOIN villages v ON ac.village_id = v.id
      JOIN talukas t ON v.taluka_id = t.id
      JOIN districts d ON t.district_id = d.id
      WHERE ${where}
      ORDER BY f.submitted_at ASC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;
    params.push(limit, offset);

    const result = await this.db.query(query, params);
    return { data: result.rows, pagination: { page, limit, total: result.rows.length } };
  }

  async createEscalation(data: {
    feedback_id: string;
    escalation_level: number;
    escalation_type: string;
    escalated_from?: string;
    escalated_to: string;
    escalated_by: string;
    reason: string;
    trigger_condition?: string;
  }) {
    return executeTransaction(async (client: PoolClient) => {
      const result = await client.query(
        `INSERT INTO escalation_history (
          feedback_id, escalation_level, escalation_type, escalated_from,
          escalated_to, escalated_by, reason, trigger_condition
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [
          data.feedback_id, data.escalation_level, data.escalation_type,
          data.escalated_from || null, data.escalated_to, data.escalated_by,
          data.reason, data.trigger_condition || 'manual',
        ]
      );

      await client.query(
        `UPDATE feedback SET status = 'escalated', updated_at = NOW() WHERE id = $1`,
        [data.feedback_id]
      );

      return result.rows[0];
    });
  }

  async resolveEscalation(escalationId: string, userId: string, resolutionNotes?: string) {
    const result = await this.db.query(
      `UPDATE escalation_history SET resolved_at = NOW(), resolution_notes = $3
       WHERE id = $1 AND escalated_to = $2 RETURNING *`,
      [escalationId, userId, resolutionNotes || null]
    );
    return result.rows[0];
  }

  async getOverdueCases(userRole: string, userId: string) {
    const slaHours = userRole === 'SDO' ? 72 : 48;
    const jurisdiction =
      userRole === 'TAHSILDAR'
        ? `t.id = (SELECT taluka_id FROM users WHERE id = $1)`
        : `d.id = (SELECT district_id FROM users WHERE id = $1)`;

    const result = await this.db.query(
      `SELECT f.*, ac.kiosk_id, ac.vle_name, v.name as village_name,
              EXTRACT(DAY FROM NOW() - f.submitted_at)::int as aging_days
       FROM feedback f
       JOIN assk_centers ac ON f.assk_center_id = ac.id
       JOIN villages v ON ac.village_id = v.id
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ${jurisdiction}
         AND f.rating <= 2
         AND f.status IN ('submitted', 'acknowledged', 'in_progress')
         AND f.submitted_at < NOW() - INTERVAL '${slaHours} hours'
       ORDER BY f.submitted_at ASC`,
      [userId]
    );
    return result.rows;
  }

  async remindTahsildar(feedbackId: string, sdoUserId: string) {
    const feedback = await this.db.query(
      `SELECT f.*, u.id as tahsildar_id, u.email, u.name as tahsildar_name
       FROM feedback f
       JOIN users u ON f.assigned_to = u.id
       WHERE f.id = $1`,
      [feedbackId]
    );
    if (!feedback.rows[0]) throw new Error('Feedback not found');

    const row = feedback.rows[0];
    const notifService = new (await import('./notification.service')).NotificationService(this.db);
    await notifService.create({
      user_id: row.tahsildar_id,
      type: 'escalation_reminder',
      title: 'Action Required on Feedback',
      message: `SDO has reminded you to take action on feedback ${row.feedback_id}`,
      category: 'escalation',
      channels: ['in_app', 'email'],
      related_type: 'feedback',
      related_id: feedbackId,
      priority: 'high',
    });

    return { reminded: true, tahsildar_id: row.tahsildar_id };
  }
}
