import { Pool } from 'pg';
import { executeTransaction } from '../config/database';

export class AdminService {
  constructor(private db: Pool) {}

  // District master
  async listDistricts(search?: string) {
    const conditions = ['is_active = true'];
    const params: unknown[] = [];
    if (search) {
      conditions.push(`(name ILIKE $1 OR name_mr ILIKE $1 OR code ILIKE $1)`);
      params.push(`%${search}%`);
    }
    const result = await this.db.query(
      `SELECT * FROM districts WHERE ${conditions.join(' AND ')} ORDER BY name`,
      params
    );
    return result.rows;
  }

  async createDistrict(data: { name: string; name_mr?: string; code: string }, createdBy?: string) {
    const result = await this.db.query(
      `INSERT INTO districts (name, name_mr, code, created_by)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [data.name, data.name_mr || null, data.code, createdBy || null]
    );
    return result.rows[0];
  }

  async updateDistrict(id: string, data: Partial<{ name: string; name_mr: string; code: string; is_active: boolean }>) {
    const fields: string[] = [];
    const params: unknown[] = [id];
    let idx = 2;
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        fields.push(`${key} = $${idx}`);
        params.push(val);
        idx++;
      }
    }
    if (!fields.length) return null;
    fields.push('updated_at = NOW()');
    const result = await this.db.query(
      `UPDATE districts SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    return result.rows[0];
  }

  async deleteDistrict(id: string) {
    const result = await this.db.query(
      `UPDATE districts SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  // Taluka master
  async listTalukas(districtId?: string, search?: string) {
    const conditions = ['t.is_active = true'];
    const params: unknown[] = [];
    let idx = 1;
    if (districtId) {
      conditions.push(`t.district_id = $${idx}`);
      params.push(districtId);
      idx++;
    }
    if (search) {
      conditions.push(`(t.name ILIKE $${idx} OR t.name_mr ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    const result = await this.db.query(
      `SELECT t.*, d.name as district_name FROM talukas t
       JOIN districts d ON t.district_id = d.id
       WHERE ${conditions.join(' AND ')} ORDER BY t.name`,
      params
    );
    return result.rows;
  }

  async createTaluka(data: { district_id: string; name: string; name_mr?: string; code: string; headquarters?: string }, createdBy?: string) {
    const result = await this.db.query(
      `INSERT INTO talukas (district_id, name, name_mr, code, headquarters, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [data.district_id, data.name, data.name_mr || null, data.code, data.headquarters || data.name, createdBy || null]
    );
    return result.rows[0];
  }

  async updateTaluka(id: string, data: Partial<{ district_id: string; name: string; name_mr: string; code: string; headquarters: string; is_active: boolean }>) {
    const fields: string[] = [];
    const params: unknown[] = [id];
    let idx = 2;
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        fields.push(`${key} = $${idx}`);
        params.push(val);
        idx++;
      }
    }
    if (!fields.length) return null;
    fields.push('updated_at = NOW()');
    const result = await this.db.query(
      `UPDATE talukas SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    return result.rows[0];
  }

  async deleteTaluka(id: string) {
    const result = await this.db.query(
      `UPDATE talukas SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  // Village master
  async listVillages(talukaId?: string, search?: string) {
    const conditions = ['v.is_active = true'];
    const params: unknown[] = [];
    let idx = 1;
    if (talukaId) {
      conditions.push(`v.taluka_id = $${idx}`);
      params.push(talukaId);
      idx++;
    }
    if (search) {
      conditions.push(`(v.name ILIKE $${idx} OR v.name_mr ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    const result = await this.db.query(
      `SELECT v.*, t.name as taluka_name, d.name as district_name
       FROM villages v
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ${conditions.join(' AND ')} ORDER BY v.name`,
      params
    );
    return result.rows;
  }

  async createVillage(data: {
    taluka_id: string;
    name: string;
    name_mr?: string;
    code: string;
    type?: string;
    pin_code?: string;
  }, createdBy?: string) {
    const result = await this.db.query(
      `INSERT INTO villages (taluka_id, name, name_mr, code, type, pin_code, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [data.taluka_id, data.name, data.name_mr || null, data.code, data.type || 'village', data.pin_code || null, createdBy || null]
    );
    return result.rows[0];
  }

  async updateVillage(id: string, data: Partial<{ taluka_id: string; name: string; name_mr: string; code: string; type: string; pin_code: string; is_active: boolean }>) {
    const fields: string[] = [];
    const params: unknown[] = [id];
    let idx = 2;
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        fields.push(`${key} = $${idx}`);
        params.push(val);
        idx++;
      }
    }
    if (!fields.length) return null;
    fields.push('updated_at = NOW()');
    const result = await this.db.query(
      `UPDATE villages SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    return result.rows[0];
  }

  async deleteVillage(id: string) {
    const result = await this.db.query(
      `UPDATE villages SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  // Questionnaire management
  async listQuestions() {
    const result = await this.db.query(
      `SELECT * FROM questionnaire_questions WHERE is_active = true ORDER BY question_order`
    );
    return result.rows;
  }

  async createQuestion(data: {
    question_en: string;
    question_mr: string;
    question_type: string;
    question_order?: number;
    options?: unknown[];
    is_required?: boolean;
  }, createdBy?: string) {
    const result = await this.db.query(
      `INSERT INTO questionnaire_questions (question_en, question_mr, question_type, question_order, options, is_required, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        data.question_en, data.question_mr, data.question_type,
        data.question_order || 99, JSON.stringify(data.options || []),
        data.is_required ?? true, createdBy || null,
      ]
    );
    return result.rows[0];
  }

  async updateQuestion(id: string, data: Partial<{
    question_en: string;
    question_mr: string;
    question_type: string;
    question_order: number;
    is_active: boolean;
    is_required: boolean;
  }>) {
    const fields: string[] = [];
    const params: unknown[] = [id];
    let idx = 2;
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        fields.push(`${key} = $${idx}`);
        params.push(val);
        idx++;
      }
    }
    if (!fields.length) return null;
    fields.push('updated_at = NOW()');
    const result = await this.db.query(
      `UPDATE questionnaire_questions SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    return result.rows[0];
  }

  async deleteQuestion(id: string) {
    const result = await this.db.query(
      `UPDATE questionnaire_questions SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    return result.rows[0];
  }

  // Services catalog
  async listServices() {
    const result = await this.db.query(`SELECT * FROM services WHERE is_active = true ORDER BY name_en`);
    return result.rows;
  }

  async getSystemOverview() {
    const result = await this.db.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE is_active = true) as total_users,
        (SELECT COUNT(*) FROM assk_centers WHERE is_active = true) as total_centers,
        (SELECT COUNT(*) FROM feedback WHERE is_active = true) as total_feedback,
        (SELECT COUNT(*) FROM feedback WHERE status IN ('submitted','acknowledged','in_progress') AND is_active = true) as pending_feedback,
        (SELECT ROUND(AVG(rating)::numeric, 2) FROM feedback WHERE is_active = true) as avg_rating
    `);
    return result.rows[0];
  }

  async verifyFeedback(feedbackId: string, verifiedBy: string, status: string, remarks?: string) {
    return executeTransaction(async (client) => {
      const result = await client.query(
        `INSERT INTO feedback_verifications (feedback_id, verified_by, verification_status, remarks)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [feedbackId, verifiedBy, status, remarks || null]
      );
      if (status === 'approved') {
        await client.query(
          `UPDATE feedback SET status = 'closed', closed_at = NOW() WHERE id = $1`,
          [feedbackId]
        );
      }
      return result.rows[0];
    });
  }
}
