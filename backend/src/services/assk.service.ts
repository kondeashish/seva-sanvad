import { Pool, PoolClient } from 'pg';
import { executeTransaction } from '../config/database';

export interface AsskCenterFilter {
  page?: number;
  limit?: number;
  search?: string;
  district_id?: string;
  taluka_id?: string;
  village_id?: string;
  status?: string;
  kiosk_id?: string;
  is_active?: boolean;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface AsskCenterInput {
  kiosk_id: string;
  village_id: string;
  name: string;
  name_mr?: string;
  address: string;
  address_mr?: string;
  vle_id?: string;
  vle_name: string;
  vle_name_mr?: string;
  vle_mobile: string;
  vle_email?: string;
  vle_address?: string;
  latitude?: number;
  longitude?: number;
  services_offered?: string[];
  operating_hours?: Record<string, unknown>;
  status?: string;
  created_by?: string;
}

export class AsskService {
  constructor(private db: Pool) {}

  async listCenters(filters: AsskCenterFilter, userRole?: string, userId?: string) {
    const page = filters.page || 1;
    const limit = Math.min(filters.limit || 20, 100);
    const offset = (page - 1) * limit;
    const conditions: string[] = ['ac.is_active = true'];
    const params: unknown[] = [];
    let idx = 1;

    if (filters.search) {
      conditions.push(`(
        ac.name ILIKE $${idx} OR ac.kiosk_id ILIKE $${idx} OR
        ac.vle_name ILIKE $${idx} OR v.name ILIKE $${idx}
      )`);
      params.push(`%${filters.search}%`);
      idx++;
    }

    if (filters.district_id) {
      conditions.push(`d.id = $${idx}`);
      params.push(filters.district_id);
      idx++;
    }

    if (filters.taluka_id) {
      conditions.push(`t.id = $${idx}`);
      params.push(filters.taluka_id);
      idx++;
    }

    if (filters.village_id) {
      conditions.push(`v.id = $${idx}`);
      params.push(filters.village_id);
      idx++;
    }

    if (filters.kiosk_id) {
      conditions.push(`ac.kiosk_id = $${idx}`);
      params.push(filters.kiosk_id);
      idx++;
    }

    if (filters.status) {
      conditions.push(`ac.status = $${idx}`);
      params.push(filters.status);
      idx++;
    }

    if (userRole === 'VLE' && userId) {
      conditions.push(`ac.id = (SELECT assk_center_id FROM users WHERE id = $${idx})`);
      params.push(userId);
      idx++;
    } else if (userRole === 'TAHSILDAR' && userId) {
      conditions.push(`t.id = (SELECT taluka_id FROM users WHERE id = $${idx})`);
      params.push(userId);
      idx++;
    } else if (['SDO', 'COLLECTOR', 'DY_COLLECTOR'].includes(userRole || '') && userId) {
      conditions.push(`d.id = (SELECT district_id FROM users WHERE id = $${idx})`);
      params.push(userId);
      idx++;
    }

    const sortBy = ['name', 'kiosk_id', 'created_at', 'vle_name'].includes(filters.sort_by || '')
      ? `ac.${filters.sort_by}`
      : 'ac.name';
    const sortOrder = filters.sort_order === 'asc' ? 'ASC' : 'DESC';

    const where = conditions.join(' AND ');
    const query = `
      SELECT ac.*, v.name as village_name, t.name as taluka_name, d.name as district_name, d.id as district_id, t.id as taluka_id
      FROM assk_centers ac
      JOIN villages v ON ac.village_id = v.id
      JOIN talukas t ON v.taluka_id = t.id
      JOIN districts d ON t.district_id = d.id
      WHERE ${where}
      ORDER BY ${sortBy} ${sortOrder}
      LIMIT $${idx} OFFSET $${idx + 1}
    `;
    params.push(limit, offset);

    const countResult = await this.db.query(
      `SELECT COUNT(*) FROM assk_centers ac
       JOIN villages v ON ac.village_id = v.id
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ${where}`,
      params.slice(0, -2)
    );

    const result = await this.db.query(query, params);
    const total = parseInt(countResult.rows[0].count, 10);

    return {
      data: result.rows,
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

  async getCenterById(id: string) {
    const result = await this.db.query(
      `SELECT ac.*, v.name as village_name, t.name as taluka_name, d.name as district_name,
              d.id as district_id, t.id as taluka_id
       FROM assk_centers ac
       JOIN villages v ON ac.village_id = v.id
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ac.id = $1`,
      [id]
    );
    return result.rows[0] || null;
  }

  async getCenterByKioskId(kioskId: string) {
    const result = await this.db.query(
      `SELECT ac.*, v.name as village_name, t.name as taluka_name, d.name as district_name
       FROM assk_centers ac
       JOIN villages v ON ac.village_id = v.id
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ac.kiosk_id = $1 AND ac.is_active = true AND ac.status = 'active'`,
      [kioskId]
    );
    return result.rows[0] || null;
  }

  async createCenter(data: AsskCenterInput) {
    return executeTransaction(async (client: PoolClient) => {
      const result = await client.query(
        `INSERT INTO assk_centers (
          kiosk_id, village_id, name, name_mr, address, address_mr,
          vle_id, vle_name, vle_name_mr, vle_mobile, vle_email, vle_address,
          latitude, longitude, services_offered, operating_hours, status, created_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
        RETURNING *`,
        [
          // name_mr is NOT NULL in the schema, but this flow collects English only;
          // fall back to the English name until an admin edits the Marathi name.
          data.kiosk_id, data.village_id, data.name, data.name_mr || data.name,
          data.address, data.address_mr || null, data.vle_id || null, data.vle_name, data.vle_name_mr || null,
          data.vle_mobile, data.vle_email || null, data.vle_address || null,
          data.latitude || null, data.longitude || null,
          // services_offered is a Postgres text[] column — pass the JS array so
          // node-pg emits a valid array literal ({}), NOT a JSON string ("[]").
          data.services_offered || [],
          JSON.stringify(data.operating_hours || {}),
          data.status || 'active', data.created_by || null,
        ]
      );
      return result.rows[0];
    });
  }

  async updateCenter(id: string, data: Partial<AsskCenterInput>) {
    const fields: string[] = [];
    const params: unknown[] = [id];
    let idx = 2;

    const allowed = [
      'kiosk_id', 'village_id', 'name', 'name_mr', 'address', 'address_mr',
      'vle_name', 'vle_name_mr', 'vle_mobile', 'vle_email', 'vle_address',
      'latitude', 'longitude', 'status',
    ] as const;

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = $${idx}`);
        params.push(data[key]);
        idx++;
      }
    }

    if (data.services_offered) {
      fields.push(`services_offered = $${idx}`);
      params.push(data.services_offered); // text[] column — pass the JS array, not a JSON string
      idx++;
    }

    if (fields.length === 0) return this.getCenterById(id);

    fields.push('updated_at = NOW()');
    const result = await this.db.query(
      `UPDATE assk_centers SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    return result.rows[0];
  }

  async activateCenter(id: string, active: boolean) {
    const result = await this.db.query(
      `UPDATE assk_centers SET is_active = $2, status = $3, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, active, active ? 'active' : 'inactive']
    );
    return result.rows[0];
  }

  async updateQrCode(id: string, qrCodeUrl: string) {
    const result = await this.db.query(
      `UPDATE assk_centers SET qr_code_url = $2, qr_code_generated_at = NOW(), updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id, qrCodeUrl]
    );
    return result.rows[0];
  }
}
