import { Pool, PoolClient } from 'pg';
import { executeTransaction } from '../config/database';

export interface VleInput {
  name: string;
  name_mr?: string;
  mobile: string;
  email?: string;
  address?: string;
  aadhar_number?: string;
  created_by?: string;
}

/**
 * VLE (Village Level Entrepreneur) management.
 * A VLE is the source of truth for an operator; one VLE may run many ASSK
 * centers (each with a unique kiosk_id). The denormalized assk_centers.vle_*
 * columns are kept in sync here so existing read queries keep working.
 */
export class VleService {
  constructor(private db: Pool) {}

  /** Create a VLE, or return the existing one with the same mobile (idempotent by mobile). */
  async createOrGetVle(data: VleInput, client?: PoolClient): Promise<any> {
    const run = async (c: PoolClient) => {
      const existing = await c.query(`SELECT * FROM vles WHERE mobile = $1`, [data.mobile]);
      if (existing.rows.length > 0) return existing.rows[0];

      const result = await c.query(
        `INSERT INTO vles (name, name_mr, mobile, email, address, aadhar_number, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [
          data.name, data.name_mr || null, data.mobile, data.email || null,
          data.address || null, data.aadhar_number || null, data.created_by || null,
        ]
      );
      return result.rows[0];
    };
    return client ? run(client) : executeTransaction(run);
  }

  async listVles(search?: string): Promise<any[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;
    if (search) {
      conditions.push(`(v.name ILIKE $${idx} OR v.mobile ILIKE $${idx} OR v.email ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await this.db.query(
      `SELECT v.*, u.email as login_email, u.status as login_status,
              (SELECT COUNT(*) FROM assk_centers ac WHERE ac.vle_id = v.id) as center_count
       FROM vles v
       LEFT JOIN users u ON v.user_id = u.id
       ${where}
       ORDER BY v.name`,
      params
    );
    return result.rows;
  }

  async getVleById(id: string): Promise<any | null> {
    const vle = await this.db.query(`SELECT * FROM vles WHERE id = $1`, [id]);
    if (vle.rows.length === 0) return null;
    const centers = await this.db.query(
      `SELECT ac.id, ac.kiosk_id, ac.name, ac.status, ac.is_active,
              v.name as village_name, t.name as taluka_name, d.name as district_name
       FROM assk_centers ac
       JOIN villages v ON ac.village_id = v.id
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ac.vle_id = $1
       ORDER BY ac.kiosk_id`,
      [id]
    );
    return { ...vle.rows[0], centers: centers.rows };
  }

  async updateVle(id: string, data: Partial<VleInput>): Promise<any | null> {
    const allowed = ['name', 'name_mr', 'mobile', 'email', 'address', 'aadhar_number'] as const;
    const fields: string[] = [];
    const params: unknown[] = [id];
    let idx = 2;
    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = $${idx}`);
        params.push(data[key]);
        idx++;
      }
    }
    if (!fields.length) return this.getVleById(id);

    return executeTransaction(async (client) => {
      const result = await client.query(
        `UPDATE vles SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
        params
      );
      const vle = result.rows[0];
      // Keep denormalized center fields in sync
      await client.query(
        `UPDATE assk_centers SET vle_name = $2, vle_name_mr = $3, vle_mobile = $4, vle_email = $5, updated_at = NOW()
         WHERE vle_id = $1`,
        [id, vle.name, vle.name_mr, vle.mobile, vle.email]
      );
      return vle;
    });
  }

  /** Activate / deactivate a VLE and their linked login. */
  async setActive(id: string, active: boolean): Promise<any | null> {
    return executeTransaction(async (client) => {
      const result = await client.query(
        `UPDATE vles SET is_active = $2, terminated_at = $3, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [id, active, active ? null : new Date()]
      );
      const vle = result.rows[0];
      if (vle?.user_id) {
        await client.query(
          `UPDATE users SET status = $2, is_active = $3, updated_at = NOW() WHERE id = $1`,
          [vle.user_id, active ? 'active' : 'inactive', active]
        );
      }
      return vle;
    });
  }

  /** Link a VLE to one of their login accounts. */
  async linkUser(vleId: string, userId: string): Promise<any> {
    const result = await this.db.query(
      `UPDATE vles SET user_id = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [vleId, userId]
    );
    return result.rows[0];
  }

  /** Attach an existing center to a VLE, syncing denormalized fields. */
  async linkCenter(vleId: string, centerId: string, client?: PoolClient): Promise<void> {
    const run = async (c: PoolClient) => {
      const vle = (await c.query(`SELECT * FROM vles WHERE id = $1`, [vleId])).rows[0];
      if (!vle) throw new Error('VLE not found');
      await c.query(
        `UPDATE assk_centers
         SET vle_id = $2, vle_name = $3, vle_name_mr = $4, vle_mobile = $5, vle_email = $6, updated_at = NOW()
         WHERE id = $1`,
        [centerId, vleId, vle.name, vle.name_mr, vle.mobile, vle.email]
      );
    };
    return client ? run(client) : executeTransaction(run);
  }
}
