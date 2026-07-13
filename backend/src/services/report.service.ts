import { Pool } from 'pg';
import { ReportDocument } from './report-exporters';

export interface ReportFilters {
  date_from?: string;
  date_to?: string;
  district_id?: string;
  taluka_id?: string;
}

export class ReportService {
  constructor(private db: Pool) {}

  /** Human-readable summary of the applied filters, for report headers. */
  private filterSummary(filters: ReportFilters): Array<{ label: string; value: string }> {
    const out: Array<{ label: string; value: string }> = [];
    if (filters.date_from || filters.date_to) {
      out.push({ label: 'Date range', value: `${filters.date_from ?? '…'} → ${filters.date_to ?? '…'}` });
    }
    return out;
  }

  private buildJurisdiction(userRole: string, userId: string, paramIndex: number): { clause: string; params: unknown[] } {
    switch (userRole) {
      case 'VLE':
        return { clause: `f.assk_center_id = (SELECT assk_center_id FROM users WHERE id = $${paramIndex})`, params: [userId] };
      case 'TAHSILDAR':
        return { clause: `t.id = (SELECT taluka_id FROM users WHERE id = $${paramIndex})`, params: [userId] };
      case 'SDO':
      case 'COLLECTOR':
      case 'DY_COLLECTOR':
        return { clause: `d.id = (SELECT district_id FROM users WHERE id = $${paramIndex})`, params: [userId] };
      default:
        return { clause: 'true', params: [] };
    }
  }

  async getFeedbackAnalytics(userRole: string, userId: string, filters: {
    date_from?: string;
    date_to?: string;
    district_id?: string;
    taluka_id?: string;
    rating?: number[];
    status?: string[];
  } = {}) {
    const conditions = ['f.is_active = true'];
    const params: unknown[] = [];
    let idx = 1;

    if (userRole !== 'ADMIN') {
      const j = this.buildJurisdiction(userRole, userId, idx);
      conditions.push(j.clause);
      params.push(...j.params);
      idx += j.params.length;
    }

    if (filters.date_from) {
      conditions.push(`f.submitted_at >= $${idx}`);
      params.push(filters.date_from);
      idx++;
    }
    if (filters.date_to) {
      conditions.push(`f.submitted_at <= $${idx}`);
      params.push(filters.date_to);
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
    if (filters.rating?.length) {
      conditions.push(`f.rating = ANY($${idx})`);
      params.push(filters.rating);
      idx++;
    }
    if (filters.status?.length) {
      conditions.push(`f.status = ANY($${idx})`);
      params.push(filters.status);
      idx++;
    }

    const where = conditions.join(' AND ');
    const baseJoin = `
      FROM feedback f
      JOIN assk_centers ac ON f.assk_center_id = ac.id
      JOIN villages v ON ac.village_id = v.id
      JOIN talukas t ON v.taluka_id = t.id
      JOIN districts d ON t.district_id = d.id
      WHERE ${where}
    `;

    const [summary, byTaluka, byRating, byStatus, monthly] = await Promise.all([
      this.db.query(`SELECT COUNT(*) as total, AVG(f.rating) as avg_rating,
        COUNT(CASE WHEN f.status IN ('submitted','acknowledged','in_progress') THEN 1 END) as pending,
        COUNT(CASE WHEN f.status IN ('resolved','closed') THEN 1 END) as resolved
        ${baseJoin}`, params),
      this.db.query(`SELECT t.name as taluka, COUNT(*) as count, AVG(f.rating) as avg_rating ${baseJoin}
        GROUP BY t.name ORDER BY count DESC`, params),
      this.db.query(`SELECT f.rating, COUNT(*) as count ${baseJoin} GROUP BY f.rating ORDER BY f.rating`, params),
      this.db.query(`SELECT f.status, COUNT(*) as count ${baseJoin} GROUP BY f.status`, params),
      this.db.query(`SELECT TO_CHAR(f.submitted_at, 'YYYY-MM') as month, COUNT(*) as count, AVG(f.rating) as avg_rating
        ${baseJoin} GROUP BY month ORDER BY month DESC LIMIT 12`, params),
    ]);

    return {
      summary: summary.rows[0],
      by_taluka: byTaluka.rows,
      by_rating: byRating.rows,
      by_status: byStatus.rows,
      monthly_trends: monthly.rows,
    };
  }

  async getSlaCompliance(userRole: string, userId: string, filters: ReportFilters = {}) {
    const conditions = ['f.is_active = true', 'f.rating <= 2'];
    const params: unknown[] = [];
    let idx = 1;

    if (userRole !== 'ADMIN') {
      const j = this.buildJurisdiction(userRole, userId, idx);
      conditions.push(j.clause);
      params.push(...j.params);
      idx += j.params.length;
    }
    if (filters.date_from) {
      conditions.push(`f.submitted_at >= $${idx}`);
      params.push(filters.date_from);
      idx++;
    }
    if (filters.date_to) {
      conditions.push(`f.submitted_at <= $${idx}`);
      params.push(filters.date_to);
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

    const result = await this.db.query(
      `SELECT
        COUNT(*) as total_low_rating,
        COUNT(CASE WHEN f.resolved_at IS NOT NULL AND f.resolved_at <= f.submitted_at + INTERVAL '48 hours' THEN 1 END) as within_sla,
        COUNT(CASE WHEN f.resolved_at IS NULL AND f.submitted_at < NOW() - INTERVAL '48 hours' THEN 1 END) as overdue,
        COUNT(CASE WHEN f.resolved_at IS NOT NULL AND f.resolved_at > f.submitted_at + INTERVAL '48 hours' THEN 1 END) as breached
       FROM feedback f
       JOIN assk_centers ac ON f.assk_center_id = ac.id
       JOIN villages v ON ac.village_id = v.id
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ${conditions.join(' AND ')}`,
      params
    );
    const row = result.rows[0];
    const total = parseInt(row.total_low_rating, 10) || 0;
    const within = parseInt(row.within_sla, 10) || 0;
    return {
      ...row,
      compliance_rate: total > 0 ? Math.round((within / total) * 100) : 100,
    };
  }

  // -------------------------------------------------------------------------
  // Report-document builders (consumed by report-exporters renderers)
  // -------------------------------------------------------------------------

  /** Full feedback rows within the user's jurisdiction and chosen filters. */
  async buildFeedbackExportDoc(userRole: string, userId: string, filters: ReportFilters = {}): Promise<ReportDocument> {
    const conditions = ['f.is_active = true'];
    const params: unknown[] = [];
    let idx = 1;

    if (userRole !== 'ADMIN') {
      const j = this.buildJurisdiction(userRole, userId, idx);
      conditions.push(j.clause);
      params.push(...j.params);
      idx += j.params.length;
    }
    if (filters.date_from) {
      conditions.push(`f.submitted_at >= $${idx}`);
      params.push(filters.date_from);
      idx++;
    }
    if (filters.date_to) {
      conditions.push(`f.submitted_at <= $${idx}`);
      params.push(filters.date_to);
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

    const result = await this.db.query(
      `SELECT f.feedback_id, f.citizen_name, f.citizen_mobile, f.rating, f.status,
              f.service_name, f.submitted_at, f.resolved_at,
              ac.kiosk_id, ac.vle_name, v.name as village, t.name as taluka
       FROM feedback f
       JOIN assk_centers ac ON f.assk_center_id = ac.id
       JOIN villages v ON ac.village_id = v.id
       JOIN talukas t ON v.taluka_id = t.id
       JOIN districts d ON t.district_id = d.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY f.submitted_at DESC`,
      params
    );

    const fmtDate = (v: unknown) => (v ? new Date(v as string).toLocaleString() : '');
    return {
      title: 'Feedback Data Export',
      generatedAt: new Date().toISOString(),
      filters: this.filterSummary(filters),
      sections: [
        {
          columns: [
            { key: 'feedback_id', label: 'Feedback ID' },
            { key: 'citizen_name', label: 'Citizen' },
            { key: 'citizen_mobile', label: 'Mobile' },
            { key: 'rating', label: 'Rating' },
            { key: 'status', label: 'Status' },
            { key: 'service_name', label: 'Service' },
            { key: 'submitted_at', label: 'Submitted' },
            { key: 'resolved_at', label: 'Resolved' },
            { key: 'kiosk_id', label: 'Kiosk' },
            { key: 'vle_name', label: 'VLE' },
            { key: 'village', label: 'Village' },
            { key: 'taluka', label: 'Taluka' },
          ],
          rows: result.rows.map((r) => ({
            ...r,
            submitted_at: fmtDate(r.submitted_at),
            resolved_at: fmtDate(r.resolved_at),
          })),
        },
      ],
    };
  }

  /** 48-hour SLA compliance on low-rated feedback. */
  async buildSlaComplianceDoc(userRole: string, userId: string, filters: ReportFilters = {}): Promise<ReportDocument> {
    const sla = await this.getSlaCompliance(userRole, userId, filters);
    return {
      title: 'SLA Compliance Report',
      generatedAt: new Date().toISOString(),
      filters: this.filterSummary(filters),
      sections: [
        {
          heading: 'Resolution within 48 hours (low-rated feedback, rating ≤ 2)',
          keyValues: [
            { label: 'Compliance rate (%)', value: Number(sla.compliance_rate) || 0 },
            { label: 'Within SLA', value: Number(sla.within_sla) || 0 },
            { label: 'Overdue (open > 48h)', value: Number(sla.overdue) || 0 },
            { label: 'Breached (resolved late)', value: Number(sla.breached) || 0 },
            { label: 'Total low-rated cases', value: Number(sla.total_low_rating) || 0 },
          ],
        },
      ],
    };
  }

  /** Operational performance summary: totals + taluka / rating / status breakdowns. */
  async buildPerformanceSummaryDoc(userRole: string, userId: string, filters: ReportFilters = {}): Promise<ReportDocument> {
    const a = await this.getFeedbackAnalytics(userRole, userId, filters);
    const s = (a.summary ?? {}) as Record<string, unknown>;
    const round2 = (v: unknown) => (v == null ? 0 : Number(Number(v).toFixed(2)));
    return {
      title: 'Performance Summary Report',
      generatedAt: new Date().toISOString(),
      filters: this.filterSummary(filters),
      sections: [
        {
          heading: 'Summary',
          keyValues: [
            { label: 'Total feedback', value: Number(s.total) || 0 },
            { label: 'Average rating', value: round2(s.avg_rating) },
            { label: 'Pending', value: Number(s.pending) || 0 },
            { label: 'Resolved', value: Number(s.resolved) || 0 },
          ],
        },
        {
          heading: 'By Taluka',
          columns: [
            { key: 'taluka', label: 'Taluka' },
            { key: 'count', label: 'Feedback' },
            { key: 'avg_rating', label: 'Avg rating' },
          ],
          rows: (a.by_taluka ?? []).map((r: Record<string, unknown>) => ({
            taluka: r.taluka,
            count: Number(r.count) || 0,
            avg_rating: round2(r.avg_rating),
          })),
        },
        {
          heading: 'By Rating',
          columns: [
            { key: 'rating', label: 'Rating' },
            { key: 'count', label: 'Count' },
          ],
          rows: (a.by_rating ?? []).map((r: Record<string, unknown>) => ({
            rating: r.rating,
            count: Number(r.count) || 0,
          })),
        },
        {
          heading: 'By Status',
          columns: [
            { key: 'status', label: 'Status' },
            { key: 'count', label: 'Count' },
          ],
          rows: (a.by_status ?? []).map((r: Record<string, unknown>) => ({
            status: r.status,
            count: Number(r.count) || 0,
          })),
        },
      ],
    };
  }
}
